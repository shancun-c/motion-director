"""Build local stereo scores, audition original sounds or estimate a music grid."""

import argparse
from array import array
from collections import deque
from fractions import Fraction
import json
from math import cos, isfinite, log10, pi, sin, sqrt
from pathlib import Path
import re
import subprocess
import sys
import wave

from qc_input import movie_input
from review import timeline
from sound_bank import BANK, RATE, synth


def check(condition, message):
    if not condition:
        raise ValueError(message)


def fields(obj, allowed, label):
    check(isinstance(obj, dict), f"{label} must be an object")
    extra = obj.keys() - set(allowed.split())
    check(not extra, f"Unknown {label} keys: {', '.join(sorted(extra))}")


def number(value, low, high, name, integer=False):
    types = (int,) if integer else (int, float)
    kind = "an integer" if integer else "a number"
    if type(value) not in types or not low <= value <= high:
        raise ValueError(f"{name} must be {kind} in [{low}, {high}], got {value!r}")
    return value


def frequency(pitch):
    if isinstance(pitch, str):
        note = re.fullmatch(r"([A-G])([b#]?)([0-8])", pitch)
        check(note, f"Use pitch in Hz or a note like Bb3, got {pitch!r}")
        key, accidental, octave = note.groups()
        semitone = {"C": -9, "D": -7, "E": -5, "F": -4, "G": -2, "A": 0, "B": 2}[key]
        semitone += {"b": -1, "#": 1, "": 0}[accidental] + 12 * (int(octave) - 4)
        pitch = 440 * 2 ** (semitone / 12)
    return number(pitch, 20, 3200, "pitch (Hz)")


def gain(source):
    return 10 ** (number(source.get("gainDb", 0), -96, 24, "gainDb") / 20)


def to_db(peak):
    return round(20 * log10(peak), 3) if peak else None


def frame_peaks(stereo, fps, full_scale=1):
    """Absolute mono peaks in video-frame bins, relative to decoded audio start."""
    length = len(stereo) // 2
    peaks = []
    start = 0
    while start < length:
        stop = min(length, round((len(peaks) + 1) * RATE / fps))
        peak = max(abs(stereo[i] + stereo[i+1]) for i in range(start * 2, stop * 2, 2))
        peaks.append(min(1., round(peak / (2 * full_scale), 6)))
        start = stop
    return peaks


def ffmpeg(*args, data=None):
    command = ["ffmpeg", "-hide_banner", "-nostats", "-nostdin", "-xerror", *args]
    result = subprocess.run(command, input=data, capture_output=True)
    err = result.stderr.decode("utf-8", "replace")
    check(result.returncode == 0, f"ffmpeg failed: {err[-500:]}")
    return result.stdout, err


def decode(path, rate, channels, seconds, offset=0):
    # Trim on the audio clock. Study adds the audio/video start difference separately.
    check(path.is_file(), f"Missing local audio file: {path.name}")
    raw, _ = ffmpeg("-v", "error", "-protocol_whitelist", "file", "-i", str(path.resolve()),
                    "-map", "0:a:0", "-af", "asetpts=PTS-STARTPTS",
                    "-ss", str(float(offset)), "-t", str(float(seconds)),
                    "-ac", str(channels), "-ar", str(rate), "-f", "f32le", "pipe:1")
    return float_samples(raw, path)


def float_samples(raw, path):
    samples = array("f", raw)
    if sys.byteorder != "little":
        samples.byteswap()
    check(samples and all(map(isfinite, samples)), f"No valid audio at this offset: {path.name}")
    return samples


def measure(samples, encoding):
    """Read only loudnorm's input measurements. The filter output is discarded."""
    _, log = ffmpeg("-f", encoding, "-ar", str(RATE), "-ac", "2", "-i", "pipe:0",
                    "-af", "loudnorm=print_format=json", "-f", "null", "-", data=samples.tobytes())
    item = re.search(r'\{\s*"input_i"[^}]*\}', log)
    check(item, "FFmpeg did not return loudness measurements")
    stats = json.loads(item.group())
    loudness, peak = float(stats["input_i"]), float(stats["input_tp"])
    check(isfinite(loudness) and isfinite(peak),
          "Cannot measure this short or quiet mix. Omit targetLufs or provide a longer signal.")
    return loudness, peak


def ambience(mix, send):
    """A shared, damped four-line feedback network with two different pickups."""
    a, b, c, d = (deque([0.] * n, maxlen=n) for n in (1249, 1553, 1861, 2129))
    left = right = u = v = low = 0.
    for i, source in enumerate(send):
        low += .017 * (source - low)
        x = source - low
        left += .55 * (a[0] - left)
        right += .55 * (b[0] - right)
        u += .55 * (c[0] - u)
        v += .55 * (d[0] - v)
        shared = (left + right + u + v) * .5
        a.append(x + .82 * (shared - left))
        b.append(.83 * x + .82 * (shared - right))
        c.append(-.71 * x + .82 * (shared - u))
        d.append(.91 * x + .82 * (shared - v))
        mix[i * 2] += .23 * (left - u + .34 * v)
        mix[i * 2 + 1] += .23 * (right + v - .34 * u)


def pan_voice(mix, send, start, mono, level, pan, end_pan, room):
    # A centred, single voice at gainDb=0 peaks near -12 dBFS per channel.
    angle = (pan + 1) * pi / 4
    step = (end_pan - pan) * pi / 4 / (len(mono) - 1)
    left, right = cos(angle), sin(angle)
    for i, sample in enumerate(mono):
        if step:
            left, right = cos(angle + i * step), sin(angle + i * step)
        j = start + i
        value = sample * level * .355
        send[j] += value * room
        mix[j * 2] += value * left
        mix[j * 2 + 1] += value * right


def fades(data, settings, rate, head=0, tail=240):
    n = len(data) // 2
    for key, edge in (("fadeIn", head), ("fadeOut", tail)):
        frames = number(settings.get(key, 0), 0, n, key, integer=True)
        length = round(frames * RATE / rate)
        check(length <= n + 1, f"{key} is longer than the available audio")
        length = min(n, max(length, edge))
        for i in range(length):
            j = 2 * (i if key == "fadeIn" else n - i - 1)
            factor = .5 - .5 * cos(pi * i / length)
            data[j] *= factor
            data[j + 1] *= factor


def picture_offset(path):
    """Audio start minus picture start, matching the first streams used by the decoders."""
    check(path.is_file(), f"Missing local movie: {path.name}")
    keys = "stream=codec_type,start_pts,time_base:stream_disposition=attached_pic"
    probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", keys, "-of", "json",
                            *movie_input(path)], capture_output=True)
    check(not probe.returncode, f"Picture clock needs a readable standalone movie: {path.name}")
    streams = json.loads(probe.stdout).get("streams", [])

    def start(kind):
        stream = next((s for s in streams if s.get("codec_type") == kind), None)
        check(stream and not stream.get("disposition", {}).get("attached_pic"),
              f"Picture clock requires a usable first {kind} stream: {path.name}")
        pts = stream.get("start_pts")
        try:
            tick = Fraction(stream.get("time_base"))
        except (ValueError, TypeError, ZeroDivisionError):
            tick = 0
        check(type(pts) is int and tick > 0, f"Cannot determine {kind} start time: {path.name}")
        return pts * tick

    return start("audio") - start("video")


def picture_track(path, offset, rate, count):
    """Align one continuous audio stream to first picture, then take the requested slice."""
    delta = picture_offset(path)
    position = round((offset / rate - delta) * RATE)
    skip = max(0, position)
    pad = min(count, max(0, -position))
    info = dict(clock="picture", audioOffsetSeconds=round(float(delta), 9),
                audioOffsetSamples=round(delta * RATE), paddedSamples=pad, trimmedSamples=skip)
    data = array("f", [0]) * (2 * pad)
    if pad < count:
        # Trim in output samples after resampling. Count initial silence inside the clip.
        filters = (f"aresample={RATE},atrim=start_sample={skip}:end_sample={skip+count-pad},"
                   "asetpts=PTS-STARTPTS")
        raw, _ = ffmpeg("-v", "error", *movie_input(path), "-map", "0:a:0", "-af", filters,
                        "-ac", "2", "-ar", str(RATE), "-f", "f32le", "pipe:1")
        decoded = float_samples(raw, path)
        if not pad:
            return decoded, info
        fades(decoded, {}, rate, head=96, tail=0)
        data.extend(decoded)
    return data, info


def source_groups(tracks, events):
    """Validate routing, retaining the original source order inside each role."""
    files = {"music": [], "voice": [], "effect": []}
    notes = {"music": [], "effect": []}
    for track in tracks:
        fields(track, "file at from frames gainDb fadeIn fadeOut credit role clock", "track")
        check(track.get("clock", "audio") in ("audio", "picture"), "Use track.clock audio or picture")
        role = track.get("role", "music")
        check(role in ("music", "voice", "effect"), "Use track role music, voice or effect")
        files[role].append(track)
    for event in events:
        fields(event, "id at sound pitch frames pan toPan gainDb room seed reverse role", "event")
        sound = event.get("sound")
        check(isinstance(sound, str) and sound in BANK, f"Unknown sound {sound!r}")
        group = BANK[sound].group
        role = event.get("role", "music" if group in ("instrument", "rhythm") else "effect")
        check(role in ("music", "effect"), "Use event role music or effect")
        notes[role].append(event)
    return files, notes


def add_tracks(mix, tracks, directory, rate, total, report):
    for track in tracks:
        name = track.get("file")
        check(isinstance(name, str) and name and not Path(name).is_absolute(),
              "track.file must be relative to the score")
        path = (directory / name).resolve()
        check(path.is_relative_to(directory.resolve()), "Track is outside the score directory")
        at = number(track.get("at", 0), 0, total - 1, "track.at", True)
        offset = number(track.get("from", 0), 0, 2**31 - 1, "track.from", True)
        span = number(track.get("frames", total - at), 1, total - at, "track.frames", True)
        start = round(at * RATE / rate)
        count = round((at + span) * RATE / rate) - start
        timing = {}
        if track.get("clock") == "picture":
            raw, timing = picture_track(path, offset, rate, count)
        else:
            raw = decode(path, RATE, 2, count / RATE, offset / rate)[:count * 2]
        check("frames" not in track or len(raw) // 2 >= count - 1,
              f"Track {path.name} is shorter than the requested frames")
        fades(raw, track, rate, head=96, tail=96)
        level = gain(track)
        for i, value in enumerate(raw):
            mix[2 * start + i] += level * value
        mark = dict(file=path.name, frame=at, sample=start, samples=len(raw) // 2, **timing)
        if "role" in track:
            mark["role"] = track["role"]
        report.append(mark)


def add_events(mix, events, rate, total, seed, room, report):
    if not events:
        return
    length = len(mix) // 2
    send = array("f", [0]) * length
    for event in events:
        if "id" in event:
            check(isinstance(event["id"], str) and event["id"].strip(), "Provide a nonempty cue ID")
        reverse = event.get("reverse", False)
        check(type(reverse) is bool, "reverse must be a boolean")
        sound = event["sound"]
        voice = BANK[sound]
        pan = number(event.get("pan", 0), -1, 1, "pan")
        end_pan = number(event.get("toPan", pan), -1, 1, "toPan")
        wet = number(event.get("room", room), 0, 1, "room")
        variant = number(event.get("seed", seed), 0, 2**32 - 1, "seed", True)
        pitch = event.get("pitch", voice.hz)
        tones = [frequency(x) for x in (pitch if isinstance(pitch, list) else [pitch])]
        check(1 <= len(tones) <= 8, "Use one to eight pitches")
        level = gain(event) / sqrt(len(tones))
        at = event.get("at")
        starts = at if isinstance(at, list) else [at]
        check(starts, "Provide at least one onset")
        for frame in starts:
            number(frame, 0, total - 1, "at", True)
            start = round(frame * RATE / rate)
            count = round(voice.seconds * RATE)
            if "frames" in event:
                span = number(event["frames"], 1, total - frame, "frames", True)
                count = round((frame + span) * RATE / rate) - start
            for hz in tones:
                mono = synth(sound, hz, count, variant)
                if reverse:
                    mono.reverse()
                if start + count > length:
                    del mono[length - start:]
                pan_voice(mix, send, start, mono, level, pan, end_pan, wet)
            mark = dict(sound=sound, frame=frame, sample=start, samples=min(count, length - start),
                        truncated=start + count > length)
            if "id" in event:
                mark["id"] = event["id"]
            if "role" in event:
                mark["role"] = event["role"]
            report.append(mark)
    if any(send):
        ambience(mix, send)


def duck_music(mix, voice, rate, settings, *, include_voice=True):
    """Look ahead on an offline narration bus. Both music channels share one curve."""
    fields(settings, "depthDb thresholdDb attack hold release", "ducking")
    depth = number(settings.get("depthDb", 10), 0, 96, "ducking.depthDb")
    threshold = number(settings.get("thresholdDb", -36), -96, 0, "ducking.thresholdDb")
    times = {key: number(settings.get(key, default), 0, round(300 * rate), f"ducking.{key}", True)
             for key, default in (("attack", 2), ("hold", 6), ("release", 12))}
    attack, hold, release = (round(frames * RATE / rate) for frames in times.values())
    length = len(mix) // 2
    floor, gate = 10 ** (-depth / 20), 10 ** (threshold / 10)

    # Ten-millisecond stereo energy windows avoid cancellation in the detector.
    regions = []
    hop = RATE // 100
    for start in range(0, length, hop):
        block = voice[2 * start:2 * (start + hop)]
        if sum(x * x for x in block) < gate * len(block):
            continue
        end = min(length, start + hop + hold)
        if regions and start <= regions[-1][1]:
            regions[-1][1] = end
        else:
            regions.append([start, end])
    check(regions, "No voice above ducking.thresholdDb. Check the voice track, gain and threshold.")
    if not include_voice:
        # The isolated music keeps the gain curve, without adding dry narration.
        voice = bytes(len(mix))

    # In a short pause, use the stronger of the release and the next attack.
    cursor, last = 0, -release
    for i in range(length):
        if cursor < len(regions) and i >= regions[cursor][1]:
            last = regions[cursor][1]
            cursor += 1
        ahead = regions[cursor][0] - i if cursor < len(regions) else attack
        if ahead <= 0 and cursor < len(regions):
            level = floor
        elif ahead < attack or i - last < release:
            u = min(ahead / attack if attack else 1, (i - last) / release if release else 1)
            level = floor + (1 - floor) * (.5 - .5 * cos(pi * u))
        else:
            level = 1
        j = i * 2
        mix[j] = mix[j] * level + voice[j]
        mix[j + 1] = mix[j + 1] * level + voice[j + 1]
    return dict(times, depthDb=depth, thresholdDb=threshold, windowMs=10,
                fullReductionSeconds=[[start / RATE, end / RATE] for start, end in regions])


def compose(plan, score, directory, *, solo=None):
    rate, total, _ = timeline(plan)
    check(plan["audio"] != "none", "Plan audio policy is none")
    check(total / rate <= 300, "Mix short pieces of up to five minutes at a time")
    fields(score, "version title notes events tracks fadeIn fadeOut targetLufs ceilingDb room seed ducking", "score")
    number(score.get("version"), 1, 1, "version", True)
    events, tracks = score.get("events", []), score.get("tracks", [])
    check(isinstance(events, list) and isinstance(tracks, list) and (events or tracks),
          "Provide one or more events or tracks")
    seed = number(score.get("seed", 0), 0, 2**32 - 1, "seed", True)
    room = number(score.get("room", .18), 0, 1, "room")
    length = round(total * RATE / rate)
    mix = array("f", [0]) * (2 * length)
    report = dict(sampleRate=RATE, channels=2, samples=length, fps=str(rate), frames=total,
                  events=[], tracks=[])

    def layer(files, notes):
        add_tracks(mix, files, directory, rate, total, report["tracks"])
        add_events(mix, notes, rate, total, seed, room, report["events"])

    files, notes = source_groups(tracks, events)
    if solo is not None and (solo != "music" or "ducking" not in score):
        check(solo in files, "Use solo music, voice or effect")
        layer(files[solo], notes.get(solo, []))
    elif "ducking" not in score:
        layer(tracks, events)
    else:
        check(files["voice"], "Ducking needs a local track with role voice")
        check(files["music"] or notes["music"], "Ducking needs a music track or event")
        layer(files["music"], notes["music"])
        voice = array("f", [0]) * (2 * length)
        add_tracks(voice, files["voice"], directory, rate, total, report["tracks"])
        report["ducking"] = duck_music(mix, voice, rate, score["ducking"], include_voice=solo is None)
        del voice
        # Add effects, including their room tails, after the music gain change.
        if solo is None:
            layer(files["effect"], notes["effect"])
    fades(mix, score, rate)
    return mix, report


def master(mix, score, report):
    return _master(mix, score, report)[0]


def _master(mix, score, report):
    """Return the usual PCM and the exact multiplier in normalized WAV units."""
    peak = max(map(abs, mix))
    check(isfinite(peak) and peak > 0, "Empty or non-finite mix")
    ceiling = number(score.get("ceilingDb", -2), -30, -.1, "ceilingDb")
    limit = ceiling - 20 * log10(peak)
    wanted = 0
    if "targetLufs" in score:
        target = number(score["targetLufs"], -48, -7, "targetLufs")
        lufs, true_peak = measure(mix, "f32le" if sys.byteorder == "little" else "f32be")
        wanted, limit = target - lufs, min(limit, ceiling - true_peak - .05)
        report["targetLufs"] = target
    trim = min(wanted, limit)
    factor = 32767 * 10 ** (trim / 20)
    pcm = array("h", (round(x * factor) for x in mix))
    sample_peak = max(map(abs, pcm))
    check(sample_peak, "Mix is silent after quantization")
    report.update(peakDbfs=to_db(sample_peak / 32768), gainDb=round(trim, 3),
                  ceilingDb=ceiling, peakLimited=trim < wanted,
                  framePeaks=frame_peaks(pcm, Fraction(report["fps"]), 32768))
    if sys.byteorder != "little":
        pcm.byteswap()
    if "targetLufs" in score:
        report["integratedLufs"], report["truePeakDbtp"] = measure(pcm, "s16le")
    return pcm, factor / 32768


def save_wav(path, pcm):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as stream, wave.open(stream, "wb") as out:
        out.setparams((2, 2, RATE, 0, "NONE", "NONE"))
        out.writeframes(pcm.tobytes())


def save_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf-8") as out:
        json.dump(value, out, indent=2, ensure_ascii=False, allow_nan=False)
        out.write("\n")


def save_float_wav(path, samples):
    """IEEE float WAV (format 3). Preserve levels above full scale for remixing."""
    from struct import pack
    size = len(samples) * 4
    with path.open("xb") as stream:
        stream.write(pack("<4sI4s", b"RIFF", size + 50, b"WAVE"))
        stream.write(pack("<4sIHHIIHHH", b"fmt ", 18, 3, 2, RATE, RATE * 8, 8, 32, 0))
        stream.write(pack("<4sII4sI", b"fact", 4, len(samples) // 2, b"data", size))
        if sys.byteorder != "little":
            samples = samples[:]
            samples.byteswap()
        samples.tofile(stream)


def stems(plan, score, directory, out):
    """Keep the original summation order for the master. Solo roles only on request."""
    from tempfile import TemporaryDirectory

    mix, report = compose(plan, score, directory)
    pcm, scale = _master(mix, score, report)
    files, notes = source_groups(score.get("tracks", []), score.get("events", []))
    roles = [role for role in files if files[role] or notes.get(role)]
    if len(roles) > 1:
        mix = None
    buses, entries = {}, {}
    for role in roles:
        bus = mix if mix is not None else compose(plan, score, directory, solo=role)[0]
        for i, value in enumerate(bus):
            bus[i] = value * scale
        check(all(map(isfinite, bus)), f"Non-finite {role} stem")
        peak = max(map(abs, bus))
        if peak:
            buses[role] = bus
            entries[role] = dict(file=f"{role}.wav", peakDbfs=to_db(peak), aboveFullScale=peak > 1)
    check(buses, "All stems are silent")

    # Compare the stored float32 values to the signed 16-bit reference, per channel.
    if sys.byteorder != "little":
        pcm.byteswap()
    error = max(abs(sum(row) * 32768 - sample) for row, sample in zip(zip(*buses.values()), pcm))
    if sys.byteorder != "little":
        pcm.byteswap()
    report["stems"] = dict(master="master.wav", format="pcm_f32le", files=entries, maxErrorLsb=error)
    # Publish the set together. An interrupted write must not look like a complete mix.
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".stems-", dir=out.parent) as temporary:
        folder = Path(temporary)
        save_wav(folder / "master.wav", pcm)
        for role, bus in buses.items():
            save_float_wav(folder / entries[role]["file"], bus)
        save_json(folder / "mix.json", report)
        check(not out.exists() and not out.is_symlink(), "Choose a fresh output path")
        folder.rename(out)
    return report


def library(directory):
    directory.mkdir(parents=True)
    sounds = []
    for key, voice in BANK.items():
        # Preview the same event contract used in films with a little room for decay.
        trim = {"room": -9, "pad": -4, "bow": -5, "reed": -5, "brush": -3}.get(key, 0)
        plan = dict(fps=100, width=1, height=1, audio="required",
                    shots=[dict(id=key, frames=round(voice.seconds * 100) + 45, expect=voice.name)])
        score = dict(version=1, fadeOut=12, events=[dict(sound=key, at=0, gainDb=trim)])
        mix, report = compose(plan, score, directory)
        pcm = master(mix, score, report)
        name = key + ".wav"
        save_wav(directory / name, pcm)
        sounds.append({**voice._asdict(), "id": key, "file": name, "gainDb": trim, "bodySeconds": voice.seconds,
                       "seconds": len(pcm) / (2 * RATE), "peakDbfs": report["peakDbfs"]})
    save_json(directory / "index.json", dict(version=1, sampleRate=RATE, sounds=sounds))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    render = commands.add_parser("render", help="Mix a frame-based score to a new stereo WAV")
    split = commands.add_parser("stems", help="Write the master and aligned float WAVs to a new directory")
    for command in (render, split):
        command.add_argument("plan", type=Path)
        command.add_argument("score", type=Path)
    render.add_argument("--report", type=Path, help="Write the cue sheet and level measurements")
    previews = commands.add_parser("library", help="Export audition WAVs and index.json to a fresh directory")
    analyze = commands.add_parser("analyze", help="Estimate onsets and a constant tempo from local audio")
    analyze.add_argument("source", type=Path)
    analyze.add_argument("--fps", default="30", help="Output grid fps, e.g. 30000/1001")
    analyze.add_argument("--peaks", action="store_true", help="Include a mono amplitude envelope per frame")
    for command in (render, split, previews, analyze):
        command.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    try:
        check(not args.out.exists() and not args.out.is_symlink(), "Choose a fresh output path")
        if args.command == "library":
            library(args.out)
        elif args.command == "analyze":
            from sound_tempo import RATE as ANALYSIS_RATE, analyze_audio
            rate = Fraction(args.fps)
            check(1 <= rate <= 240, "fps outside 1–240")
            mono = decode(args.source, ANALYSIS_RATE, 1, 301)
            check(len(mono) <= 300 * ANALYSIS_RATE, "Analyze up to five minutes at a time")
            result = analyze_audio(mono, rate)
            if args.peaks:
                result["framePeaks"] = frame_peaks(decode(args.source, RATE, 2, 300), rate)
            save_json(args.out, result)
        else:
            if args.command == "render":
                check(args.out.suffix.lower() == ".wav", "Output must be a WAV file")
                if args.report:
                    check(not args.report.exists() and not args.report.is_symlink()
                          and args.report.resolve() != args.out.resolve(), "Choose a fresh, distinct report path")
            plan = json.loads(args.plan.read_text(encoding="utf-8"))
            score = json.loads(args.score.read_text(encoding="utf-8"))
            if args.command == "stems":
                report = stems(plan, score, args.score.parent, args.out)
                details = report["stems"]
                print(f'Maximum stem sum error is {details["maxErrorLsb"]:.4f} 16-bit LSB')
                if details["maxErrorLsb"] > 1:
                    print("Sum differs by over one quantization step. Check cancellation and source changes.")
                above = [role for role, item in details["files"].items() if item["aboveFullScale"]]
                if above:
                    print(f'Peaks exceed 0 dBFS in {", ".join(above)}. Keep levels in floating point until summed.')
            else:
                mix, report = compose(plan, score, args.score.parent)
                save_wav(args.out, master(mix, score, report))
                if args.report:
                    save_json(args.report, report)
            print(f'{report["samples"]} stereo samples/channel at {RATE} Hz, peak {report["peakDbfs"]} dBFS')
            if report["peakLimited"] and "targetLufs" in score:
                print(f'Peak ceiling took priority. Measured {report["integratedLufs"]} LUFS.')
        print(args.out)
        return 0
    except (ValueError, TypeError, OSError, ZeroDivisionError, OverflowError, wave.Error) as exc:
        print(f"Sound failed: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
