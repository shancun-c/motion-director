"""Recheck two exports against one plan. Optionally protect picture ranges or audio."""
import argparse
from collections import defaultdict
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory

import compare
from md_notice import include_notice
from qc_input import movie_input
from qc_layout import require
from qc_media import runs, undeclared
import review


def fingerprint(data):
    return sha256(json.dumps(data, sort_keys=True, allow_nan=False).encode()).hexdigest()


def pictures(path, report):
    """One SHA-256 per decoded RGB24 picture, before any resizing or compositing."""
    return rgb_hashes(movie_input(path), report["width"], report["height"], report["frames"])


def rgb_hashes(inputs, width, height, count):
    """Use the identical decoder output format for a movie and its review stills."""
    rows = review.run("ffmpeg", "-v", "error", "-xerror", "-nostdin", *inputs,
                      "-map", "0:v:0", "-pix_fmt", "rgb24", "-c:v", "rawvideo",
                      "-threads:v", "1", "-fps_mode", "passthrough",
                      "-f", "framehash", "-hash", "sha256", "-").stdout
    size = width * height * 3
    result = []
    for row in rows.splitlines():
        if row.startswith("#") or not row.strip():
            continue
        cols = [item.strip() for item in row.split(",")]
        require(len(cols) == 6 and cols[0] == "0" and int(cols[4]) == size
                and re.fullmatch("[0-9a-f]{64}", cols[5]), "Incomplete RGB24 frame hash")
        result.append(cols[5])
    require(len(result) == count, "Not every picture was hashed")
    return result


def audio(path, report):
    """Separate decoded sample identity from the clock. Ignore packet boundaries."""
    if not report["audio_tracks"]:
        return None
    file = movie_input(path)
    result = review.run("ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries",
                        "stream=sample_rate,channels,channel_layout,time_base:"
                        "frame=best_effort_timestamp,nb_samples", "-of", "json", *file)
    data = json.loads(result.stdout)
    require(data.get("streams") and data.get("frames"), "Missing decoded audio timing")
    stream = data["streams"][0]
    tick = Fraction(stream["time_base"])
    rate = int(stream["sample_rate"])
    start = Fraction(str(report["video_start_seconds"]))
    segments, cursor = [], 0
    for row in data["frames"]:
        require(type(row.get("best_effort_timestamp")) is int and row.get("nb_samples", 0)>0,
                "Missing an audio sample timestamp")
        intercept = round((row["best_effort_timestamp"]*tick - start)*rate) - cursor
        if not segments or segments[-1][1] != intercept:
            segments.append((cursor, intercept))
        cursor += row["nb_samples"]
    payload = review.run("ffmpeg", "-v", "error", "-xerror", "-nostdin", *file,
                         "-map", "0:a:0", "-c:a", "pcm_f32le", "-f", "hash", "-hash", "sha256", "-")
    match = re.fullmatch("SHA256=([0-9a-f]{64})", payload.stdout.strip())
    require(match, "Could not hash the first audio stream")
    return dict(rate=rate, channels=stream["channels"], layout=stream.get("channel_layout"),
                samples=cursor, start=segments[0][1], clock_segments=len(segments),
                clock_sha256=fingerprint(segments), pcm_sha256=match[1])


def warning_ranges(before, after):
    """Partition by frame coverage. Changing a measurement's prose does not create a new issue."""
    edges = defaultdict(lambda: defaultdict(lambda: [0,0]))
    for index, rows in enumerate((before, after)):
        for row in rows:
            key = row["code"], row["severity"], row["shot"], tuple(sorted(row.get("subjects", [])))
            edges[key][row["frame"]][index] += 1
            edges[key][row["end_frame"]][index] -= 1
    result = []
    for (code, severity, shot, subjects), events in edges.items():
        runs_for_key, a, b = [], 0, 0
        points = sorted(events)
        for f, end in zip(points, points[1:]):
            a += events[f][0]
            b += events[f][1]
            if not a and not b:
                continue
            state = "both" if a and b else "before_only" if a else "after_only"
            if runs_for_key and runs_for_key[-1]["state"] == state and runs_for_key[-1]["end"] == f:
                runs_for_key[-1]["end"] = end
            else:
                runs_for_key.append(dict(code=code, severity=severity, shot=shot, subjects=list(subjects),
                                         start=f, end=end, state=state))
        result.extend(runs_for_key)
    return sorted(result, key=lambda x: (x["start"], x["end"], x["code"]))


def focus_points(data, limit=96):
    """Prioritize alerts. A huge number of changes must not truncate the machine evidence."""
    starts, handles = [], []
    groups = [[(w["start"],w["end"]) for w in data["alerts"] if w["state"]==state]
              for state in ("after_only","both","before_only")]
    groups.extend((data["outside"], data["changed"]))
    for group in groups:
        for a, b in group:
            starts.append(a)
            handles.extend([a-1, b-1, b, (a+b)//2])
    extra = [x["frame"] for x in data["cues"]]
    for row in data["shots"]:
        extra.extend([row["start"], (row["start"]+row["end"])//2, row["end"]-1])
    points = dict.fromkeys(k for k in starts+handles+extra if 0 <= k < data["frames"])
    return sorted(list(points)[:limit]), max(0, len(points)-limit)


def compare_scans(data, movies, reports, plan, edits, keep_audio):
    stamps = []
    for info, movie, report in zip(data["sources"], movies, reports):
        frames = pictures(str(movie.resolve()), report)
        stamps.append(frames)
        info.update(rgb_sha256=fingerprint(frames), sound=audio(str(movie.resolve()), report))
    a,b = data["sources"]
    changed = [list(r) for r in runs(x != y for x,y in zip(*stamps))]
    outside = [] if edits is None else [list(span) for lo,hi in changed for span in undeclared(lo,hi,edits)]
    if outside:
        data["violations"].append("picture")
    exact = a["sound"] == b["sound"]
    if keep_audio and (not exact or a["audio_tracks"] != 1 or b["audio_tracks"] != 1):
        data["violations"].append("audio")
    shots, start = [], 0
    for shot in plan["shots"]:
        shots.append(dict(id=shot["id"], start=start, end=start+shot["frames"]))
        start += shot["frames"]
    data.update(shots=shots, cues=plan.get("qc",{}).get("cues",[]), audio_equal=exact,
                alerts=warning_ranges(*[x["warnings"] for x in reports]),
                changed=changed, changed_frames=sum(hi-lo for lo,hi in changed),
                outside=outside, outside_frames=sum(hi-lo for lo,hi in outside))

def details(reports, points):
    """Put the same crop around suspect strokes on both sides of each selected pair."""
    zooms = defaultdict(list)
    for r in reports:
        for item in r["video_analysis"].get("strokes",{}).get("outliers", []):
            f = item["frame"]
            if f not in points:
                continue
            region = dict(id=item["id"], rect=item["rect"])
            if region not in zooms[f]:
                zooms[f].append(region)
    return zooms


def build(plan, before, after, output, *, layout=None, edits=None, keep_audio=False, edge=960, labels=None):
    """Use the same shot plan, QC exceptions and optional source reference for both masters."""
    review.fresh(output)
    rate, length, _ = review.timeline(plan)
    require(type(edge) is int and edge >= 0, "Use native 0 or a positive picture edge")
    require(labels is None or (isinstance(labels, (list, tuple)) and len(labels)==2
            and all(isinstance(s, str) and s.strip() for s in labels)), "Give each side a name")
    if edits is not None:
        require(all(type(a) is type(b) is int and 0 <= a < b <= length for a,b in edits),
                "An allowed picture range must fit inside the edit")
    movies = before, after
    for movie in movies:
        compare.demux(movie)
        require(movie.is_file(), f"Missing local movie {movie.name}")
    initial = [review.movie_state(movie) for movie in movies]
    out = dict(format="motion-director/recheck-1", title=plan.get("title",""),
               fps=str(rate), frames=length, labels=labels, plan_sha256=fingerprint(plan),
               layout_sha256=fingerprint(layout) if layout is not None else None,
               allowed_picture_edits=edits, keep_audio=keep_audio, sources=[], violations=[],
               editorial_review="pending")
    output.parent.mkdir(exist_ok=True,parents=True)
    with TemporaryDirectory(dir=output.parent,prefix=".recheck-") as scratch:
        folder=Path(scratch)/"result"
        folder.mkdir()
        reports=[]
        for name, movie in zip(("a","b"),movies):
            report=review.inspect(movie,plan,folder/name,evidence=True,layout=layout)
            reports.append(report)
            out["sources"].append(dict(file=movie.name, sha256=report["evidence"]["sha256"],
                                       audio_tracks=report["audio_tracks"], errors=report["errors"],
                                       audio_analysis=report["audio_analysis"], alerts=len(report["warnings"])))
        if all(r["technical_pass"] for r in reports):
            compare_scans(out, movies, reports, plan, edits, keep_audio)
            points, omitted=focus_points(out)
            book=compare.build(*movies,folder/"pictures",edge=edge,labels=labels or ("A","B"),
                               frames=points,delta=True)
            require(all(book[k]["sha256"]==src["sha256"] for k,src in zip(("a","b"),out["sources"])),
                    "A movie changed between review and picture sampling")
            out.update(pairs=points, omitted_pairs=omitted, details=details(reports, points),
                       native=[plan["width"],plan["height"]], preview=book["a"]["preview"],
                       images=[[row["a_image"],row["b_image"]] for row in book["pairs"]])
        else:
            out["violations"].append("technical")
        require(initial == [review.movie_state(movie) for movie in movies],
                "Movie changed during the recheck")
        payload=json.dumps(out,ensure_ascii=False,allow_nan=False,indent=2)
        (folder/"changes.json").write_text(payload+"\n",encoding="utf-8")
        template=Path(__file__).resolve().parents[1]/"assets"/"recheck.html"
        html=template.read_text(encoding="utf-8").replace("CHANGES_JSON", payload.replace("<","\\u003c"))
        (folder/"index.html").write_text(html,encoding="utf-8")
        include_notice(folder)
        review.fresh(output)
        folder.rename(output)
    return out


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ("plan","before","after"):
        parser.add_argument(name,type=Path)
    parser.add_argument("--layout",type=Path,help="One intended reference layout for BOTH pictures")
    parser.add_argument("--out",type=Path,required=True,help="New folder for both reviews and comparisons")
    parser.add_argument("--edge",type=int,default=960,help="Comparison image long edge. 0 for native")
    parser.add_argument("--labels",nargs=2,metavar=("BEFORE","AFTER"),help="Names for A and B")
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument("--keep-picture",action="store_true",help="Require RGB24 equality on every frame")
    mode.add_argument("--allow",action="append",type=int,nargs=2,metavar=("START","STOP"),
                      help="Only allow RGB24 changes within these ranges. Can be repeated")
    parser.add_argument("--keep-audio",action="store_true",help="Require unchanged single-track PCM and timing")
    args=parser.parse_args()
    try:
        result=build(compare.read(args.plan),args.before,args.after,args.out,
                     layout=compare.read(args.layout) if args.layout else None,
                     edits=[] if args.keep_picture else args.allow,keep_audio=args.keep_audio,edge=args.edge,labels=args.labels)
        print(args.out/"index.html")
        if "changed" in result:
            print(f"{result['changed_frames']}/{result['frames']} decoded RGB24 pictures differ.")
            print(f"{len(result['alerts'])} warning ranges. Inspect both pictures and listen separately.")
        if result["violations"]:
            print("Checks failed: "+", ".join(result["violations"]),file=sys.stderr)
            return 1
        print("Editorial review pending.")
        return 0
    except (ValueError, OSError, TypeError, KeyError, AttributeError, OverflowError, ZeroDivisionError) as exc:
        print(f"Recheck failed: {exc}",file=sys.stderr)
        return 2


if __name__=="__main__":
    sys.exit(main())
