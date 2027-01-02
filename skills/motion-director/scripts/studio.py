"""Build, preview and review an editable Motion Director Canvas project."""
import argparse
from html import escape
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
from tempfile import TemporaryDirectory

import captions
import font_assets
from md_notice import include_notice
import media
import review
import sound
import typebook
import template_props

HERE = Path(__file__).resolve().parent
STUDIO = HERE.parent / "assets" / "studio"
LOOKS = STUDIO.parent / "looks"
TOOLCHAIN = STUDIO.parent / "toolchain"
RUNTIME = ("core.js", "styles.js", "audio.js", "charts.js", "effects.js", "moves.js",
           "shapes.js", "veiltail.js", "surface.js", "optics.js", "type.js", "ui.js")
BROWSER_ENV = "HYPERFRAMES_BROWSER_PATH"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(path, content):
    with path.open("x", encoding="utf-8") as dst:
        dst.write(content.rstrip() + "\n")


def dump(data):
    return json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False)


def tool(cmd, **options):
    print("+", *map(str, cmd), flush=True)
    subprocess.run(cmd, check=True, **options)


def browser():
    if os.environ.get(BROWSER_ENV):
        return Path(os.environ[BROWSER_ENV]).expanduser().resolve()
    for value in ("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                  "google-chrome", "chromium", "chromium-browser", "chrome"):
        found = shutil.which(value)
        if found:
            return Path(found)
    return None


def plan_for(source, portrait=False, short_side=None, silent=False):
    plan = read(source/"plan.json")
    template_props.resolve(plan)
    rate, count, _ = review.timeline(plan)
    if rate.denominator != 1 or type(plan["fps"]) is not int:
        raise ValueError("Canvas studio uses integer fps. review.py also accepts rational rates.")
    if not isinstance(plan.get("style"), str):
        raise ValueError("Set plan.style to a library style ID")
    if plan["style"] not in read(LOOKS/"index.json"):
        raise ValueError("Unknown studio style "+plan["style"])
    w, h = plan["width"], plan["height"]
    if "sequence" in plan or "sequence_sha256" in plan:
        recipe = source/"edit.json"
        if (plan.get("sequence") != "edit.json" or recipe.is_symlink() or not recipe.is_file()
                or plan.pop("sequence_sha256", None) != media.digest(recipe)):
            raise ValueError("Missing or changed edit.json. Rebuild with sequence.py in a fresh folder.")
    if "assets" in plan:
        if not isinstance(plan["assets"], list):
            raise ValueError("plan.assets must list local images or clips")
        plan["assets"] = [media.variants(item, w, h)[-1 if portrait else 0]
                          for item in plan["assets"]]
    qc = plan.get("qc", {})
    tall = plan.pop("portrait_qc", {})
    if not isinstance(tall, dict) or set(tall) - {"regions", "reads", "strokes", "safe", "min_text_px"}:
        raise ValueError("portrait_qc can replace regions, reads, strokes, safe and min_text_px")
    if tall:
        if w <= h:
            raise ValueError("Use qc directly on a portrait or square plan")
        review.timeline({**plan, "width": h, "height": w, "qc": {**qc, **tall}})
    if portrait and w > h:
        if qc.get("regions") and "regions" not in tall:
            raise ValueError("Recompose qc.regions in portrait_qc.regions or use a separate portrait plan")
        if tall:
            qc = plan["qc"] = {**qc, **tall}
        w, h = h, w
    if short_side is not None:
        if short_side < 2 or short_side % 2:
            raise ValueError("--short-side requires a positive even number")
        scale = short_side / min(w,h)
        old_w, old_h = w,h
        w, h = round(w*scale/2)*2, round(h*scale/2)*2
        if "min_text_px" in qc:
            qc["min_text_px"] *= scale
        for region in qc.get("regions", []):
            for pos, span, extent, old in (("x","w",w,old_w), ("y","h",h,old_h)):
                start = min(extent-2, round(region[pos]*extent/old))
                stop = round((region[pos]+region[span])*extent/old)
                region[pos], region[span] = start, max(2,stop-start)
    plan.update(width=w, height=h)
    if w % 2 or h % 2:
        raise ValueError("Use even video dimensions")
    if silent:
        plan["audio"] = "none"
        qc.pop("cues", None)
    review.timeline(plan)
    return plan, count


def page(plan, count, scripts, scored, render, caption_track=None):
    w, h, fps = plan["width"], plan["height"], plan["fps"]
    duration = f"{count/fps:.10f}".rstrip("0").rstrip(".")
    title = escape(str(plan.get("title", "Motion Director")))
    tags = "\n".join(f'<script src="{escape(src)}"></script>' for src in scripts)
    canvas = f'<canvas id="frame" width="{w}" height="{h}"></canvas>'
    track = (f'<audio id="score" src="score.wav" data-start="0" data-duration="{duration}" '
             'data-track-index="1"></audio>') if scored else ""
    head = f'<!doctype html>\n<html><head><meta charset="utf-8"><link rel="icon" href="data:,"><title>{title}</title>'
    if render:
        return f'''{head}
<style>body {{margin:0}} canvas {{display:block}}</style>
<script src="gsap.min.js"></script>
</head><body>
<main id="film" data-composition-id="film" data-fps="{fps}" data-start="0"
      data-duration="{duration}" data-width="{w}" data-height="{h}">
{canvas}
{track}
</main>
{tags}
<script>
let playhead = 0;
const clock = {{
  get position() {{ return playhead; }},
  set position(t) {{ playhead = t; motion.playAt(t); }}
}};
const timeline = gsap.timeline({{paused:true}});
timeline.to(clock, {{position:{duration}, duration:{duration}, ease:"none"}});
window.__timelines = window.__timelines || {{}};
window.__timelines.film = timeline;
</script>
</body></html>'''
    editor = '''<details id="property-editor" open>
  <summary>Template properties</summary>
  <form id="property-form"><div id="property-fields"></div>
  <div class="property-actions"><label>Variant ID <input id="variant-id" value="new-variant" required></label>
  <button id="reset-properties" type="button">Reset to source</button><button id="export-variant" type="submit">Download batch JSON</button></div>
  <output id="property-status" role="status" aria-live="polite"></output></form>
</details>''' if "parameters" in plan else ""
    # Inline only compiled caption data in the standalone monitor. Escape
    # HTML script delimiters even when captions contain literal angle brackets.
    caption_json = dump(caption_track).replace("<", r"\u003c") if caption_track else "null"
    return f'''{head}
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
* {{box-sizing:border-box}} body {{margin:0;background:#181818;color:#fff;font:14px system-ui}}
main {{display:grid;grid-template: minmax(0,1fr) auto auto / minmax(0,1fr);height:100dvh;max-width:1600px;margin:auto}}
canvas {{align-self:center;justify-self:center;max-width:100%;max-height:100%;min-width:0;min-height:0}}
nav {{display:flex;min-width:0;flex-wrap:wrap;gap:12px;padding:10px 16px;align-items:center}}
input {{flex:1;min-width:30px;accent-color:#fc642b}} output {{max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere;font:12px monospace}}
button,select {{font:inherit;color:inherit;background:#30353c;border:1px solid #505864;padding:8px 12px;border-radius:6px;cursor:pointer}}
button:disabled {{opacity:.4;cursor:default}} button:focus-visible,select:focus-visible,input:focus-visible {{outline:2px solid #ffb481;outline-offset:2px}}
#transport {{border-top:1px solid #424750}}
#play {{min-width:76px;background:#e85e2b;color:#151515;font-weight:700;border:0}}
#director {{padding:10px 16px 14px;background:#22262c;border-top:1px solid #424750;max-height:44dvh;overflow:auto;min-width:0}}
.director-heading {{display:flex;gap:12px;align-items:baseline;flex-wrap:wrap;margin:0 0 8px}}
.director-heading h1 {{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#f3ba96;margin:0}}
#shot-summary {{font:12px monospace;color:#c9d1da;overflow-wrap:anywhere}}
#shot-rail {{display:flex;position:relative;width:100%;height:38px;min-width:0;border:1px solid #4b535e;border-radius:4px;overflow:hidden}}
#shot-rail button {{flex-basis:0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0;border:0;box-shadow:inset -1px 0 #20242a;border-radius:0;background:#41516a}}
#shot-rail button:nth-of-type(even) {{background:#39465a}}
#shot-rail button[aria-current="true"] {{background:#e85e2b;color:#151515;font-weight:700}}
#shot-rail button:focus-visible {{outline-offset:-3px}}
#playhead {{position:absolute;inset:0 auto 0 0;width:2px;background:#fff;pointer-events:none;box-shadow:0 0 2px #000}}
.rail-labels {{display:flex;justify-content:space-between;font:11px monospace;color:#aeb8c5;margin:4px 0 9px}}
#shot-expect {{color:#e6eaf0;overflow-wrap:anywhere;margin:0 0 8px;max-height:4em;overflow:auto}}
.director-tools {{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0}}
.director-tools label {{color:#c9d1da;font-size:12px;display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap}}
.director-tools select {{max-width:min(100%,290px);min-width:0}}
#property-editor {{background:#22262c;border-left:1px solid #424750;padding:14px;min-width:0;overflow:auto}}
main:has(#property-editor) {{grid-template-columns:minmax(0,1fr) minmax(250px,320px)}}
#property-editor {{grid-column:2;grid-row:1 / 4}}
#property-editor summary {{color:#f3ba96;font-weight:700;cursor:pointer;letter-spacing:.04em}}
#property-fields {{display:grid;gap:14px;margin:16px 0}}
.property-field,.property-actions label {{display:grid;gap:5px;color:#d6dce4}}
.property-field input:not([type=checkbox]),.property-field select,#variant-id {{font:inherit;color:#fff;background:#171a20;border:1px solid #596371;border-radius:5px;padding:8px;min-width:0;width:100%}}
.property-field input[type=color] {{height:40px;padding:4px}}
.property-field input[type=checkbox] {{justify-self:start;width:20px;height:20px}}
.property-field input[aria-invalid=true] {{border-color:#ffad93}}
.property-hint {{color:#aeb8c5;font-size:11px}}
.property-actions {{display:grid;gap:8px}}
#export-variant {{background:#e85e2b;color:#151515;font-weight:700}}
#property-status {{display:block;color:#f3ba96;margin-top:12px}}
@media(max-width:760px){{main:has(#property-editor){{height:auto;min-height:100dvh;grid-template: minmax(200px,38dvh) auto auto auto / minmax(0,1fr)}} #property-editor{{grid-column:1;grid-row:4;border-left:0;border-top:1px solid #424750}}}}
#marker-label[hidden],#caption-inspector[hidden],#audio-review[hidden] {{display:none}}
#caption-inspector {{border-top:1px solid #424750;margin-top:10px;padding-top:8px;color:#e6eaf0;overflow-wrap:anywhere}}
#caption-now {{white-space:pre-wrap;margin:6px 0}}
#caption-inspector h2 {{font-size:12px;color:#f3ba96;margin:0 0 6px}}
#audio-review {{margin-bottom:10px}}
.audio-heading {{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:5px}}
.audio-heading h2 {{font-size:12px;color:#9ce6d3;margin:0}}
#audio-frame {{font:11px monospace;color:#c9d1da}}
#waveform {{position:relative;display:block;width:100%;height:64px;border:1px solid #475967;background:#121d26;padding:0;touch-action:manipulation;overflow:hidden}}
#waveform svg {{display:block;width:100%;height:100%;pointer-events:none}}
#wave-cues {{position:relative;height:14px;background:#28343f;border-radius:2px;margin-top:3px}}
#wave-cues span {{position:absolute;top:2px;bottom:2px;background:#4a8e99;border-right:1px solid #a7e4d7}}
#wave-cues span.active {{background:#f4bd8b}}
#wave-cursor {{position:absolute;inset:0 auto 0 0;width:2px;background:#fff;pointer-events:none}}
#waveform:focus-visible {{outline-offset:2px}}
#caption-info {{color:#c9d1da;font:12px monospace}}
#caption-edit-form {{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin-top:10px}}
#caption-edit-form label {{display:grid;gap:4px;flex:0 1 130px;min-width:96px}}
#caption-edit-form input {{width:100%;color:inherit;background:#15191e;border:1px solid #56616d;padding:8px;border-radius:4px}}
#caption-edit-status {{display:block;color:#9ce6d3;margin-top:6px}}
#caption-export {{background:#e85e2b;color:#151515;font-weight:700}}
.director-tools button {{font-size:12px}}
@media(max-width:440px){{nav{{gap:4px 8px;padding:8px}} output{{flex-basis:100%;font-size:11px}} #director{{padding:8px;max-height:48dvh}} .director-tools{{gap:6px}} .director-tools select{{max-width:100%}}}}
</style></head><body>
<main>{canvas}{track}
<nav id="transport"><button id="play" type="button">Play</button><input id="frame-slider" type="range" aria-label="Frame" min="0" step="1" value="0"><output id="frame-status"></output></nav>
<section id="director" aria-label="Director timeline">
  <div class="director-heading"><h1>Director timeline</h1><span id="shot-summary"></span></div>
  <div id="shot-rail" aria-label="Shot track"><span id="playhead" aria-hidden="true"></span></div>
  <div class="rail-labels" aria-hidden="true"><span>F0</span><span>F{count-1} · {count/fps:.2f} s total</span></div>
  <section id="audio-review" hidden aria-label="Audio review">
    <div class="audio-heading"><h2>Score waveform · mono-mix peak</h2><output id="audio-frame"></output></div>
    <button id="waveform" type="button" aria-label="Audio waveform, click to seek; enter to focus frame slider"><svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="1000" y1="50" y2="50" stroke="#4a6070"/><path id="wave-bars" fill="none" stroke="#8ddbc7" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg><span id="wave-cursor" aria-hidden="true"></span></button>
    <div id="wave-cues" aria-hidden="true" title="Caption timing coverage"></div>
  </section>
  <p id="shot-expect"></p>
  <div class="director-tools">
    <label>Shot <select id="shot-select"></select></label>
    <button id="prev-shot" type="button">Previous shot</button><button id="shot-start" type="button">First frame</button>
    <button id="shot-mid" type="button">Middle</button><button id="shot-end" type="button">Last frame</button>
    <button id="next-shot" type="button">Next shot</button>
    <label id="marker-label" hidden>Review markers <select id="marker-select"><option value="">Jump to marker…</option></select></label>
  </div>
  <section id="caption-inspector" hidden aria-label="Caption review">
    <h2>Caption review</h2><p id="caption-info"></p>
    <p id="caption-now"></p>
    <div class="director-tools">
      <label>Cue <select id="caption-select"></select></label>
      <button id="caption-first" type="button">First visible frame</button>
      <button id="caption-last" type="button">Last visible frame</button>
      <button id="caption-after" type="button">First frame after cue</button>
    </div>
    <form id="caption-edit-form" novalidate aria-label="Edit caption timing">
      <label>Start frame <input type="number" id="caption-start" min="0" step="1" required></label>
      <label>End frame (exclusive) <input type="number" id="caption-end" min="1" step="1" required></label>
      <button type="submit">Apply timing</button>
      <button id="caption-reset" type="button">Reset all timing</button>
      <button id="caption-export" type="button">Download caption draft</button>
    </form>
    <p id="caption-edit-status" role="status" aria-live="polite">Edits are local; audio and source files stay unchanged.</p>
  </section>
</section>
{editor}
</main>
{tags}
<script>globalThis.MD_REVIEW_CAPTIONS = {caption_json};</script>
<script src="motion/monitor.js"></script>
<script src="motion/properties.js"></script>
</body></html>'''


def publish_folder(source, target):
    """Atomically move a prepared folder; tolerate brief Windows sharing locks.

    Do not retry other errors or knowingly replace an output. A permanent
    denial remains a failure and callers retain their usual staged cleanup.
    """
    for attempt in range(4):
        if target.exists() or target.is_symlink():
            raise ValueError("The output path is in use")
        try:
            source.rename(target)
            return
        except PermissionError as exc:
            if (getattr(exc, "winerror", None) not in (5, 32)
                    or attempt == 3 or not source.is_dir()):
                raise
            time.sleep(0.05 * 2**attempt)


def build(source, root, tools, *, portrait=False, short_side=None, silent=False, render=False,
          announce=True):
    """Keep the user's source outside the generated directory. Never reuse an old build."""
    if root.exists() or root.is_symlink():
        raise ValueError("Use a fresh output folder")
    root.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".motion-", dir=root.parent) as temp:
        folder = Path(temp)/"prepared"
        plan = _prepare(source, folder, tools, portrait, short_side, silent, render)
        publish_folder(folder, root)
    if announce:
        print(root/"preview.html", flush=True)
    return plan


def _prepare(source, root, tools, portrait, short_side, silent, render):
    def local(name):
        path = (source/name).resolve()
        return path.is_relative_to(source.resolve()) and path.is_file()

    if not local("scene.js") or not local("plan.json"):
        raise ValueError("Expected local scene.js alongside plan.json")
    plan, count = plan_for(source, portrait, short_side, silent)
    modules = plan.get("modules", [])
    if not isinstance(modules, list) or not all(
            isinstance(m, str) and re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_-]*\.js", m)
            and m.lower() not in ("scene.js", "plan.js", "peaks.js", "cues.js", "media-info.js", "font-info.js")
            and local(m) for m in modules):
        raise ValueError("plan.modules must list local JS filenames such as product.js")
    if len(modules) != len({m.lower() for m in modules}):
        raise ValueError("Remove duplicate project modules")
    score = source/"score.json"
    scored = plan["audio"] != "none" and score.is_file()
    if scored and not local("score.json"):
        raise ValueError("Keep score.json inside your project")
    if not scored and plan["audio"] == "required":
        raise ValueError("Expected score.json. For a silent proof only, pass --silent.")
    gsap = tools/"node_modules/gsap/dist/gsap.min.js"
    if render and not gsap.is_file():
        raise ValueError("Missing local GSAP. Run doctor and set --tools to its workspace.")
    root.mkdir(parents=True, exist_ok=False)
    write(root/"plan.json", dump(plan))
    write(root/"plan.js", "globalThis.MD_PLAN = " + dump(plan) + ";")
    libraries = list(RUNTIME)
    tracks = []
    faces=font_assets.prepare(plan,source,root)
    if faces:
        libraries.append("fonts.js")
        tracks.append("font-info.js")
        for face in faces:
            if not face["credit"].strip():
                print(f'Font {face["id"]} has no credit. Check embedding and handoff rights.',file=sys.stderr)
    text = captions.prepare(plan,source,root)
    if text:
        for warning in text["warnings"]:
            print(f'F{warning["frame"]} {warning["code"]} — {warning["message"]}', file=sys.stderr)
        if text["mode"] != "sidecar":
            write(root/"cues.js", "globalThis.MD_CAPTIONS = " + dump(text) + ";")
            tracks.append("cues.js")
            libraries.append("captions.js")
    pictures = media.prepare(plan,source,root)
    if pictures:
        for warning in pictures["warnings"]:
            print(f"Media — {warning}", file=sys.stderr)
        write(root/"media-info.js", "globalThis.MD_MEDIA = " + dump(pictures) + ";")
        tracks.append("media-info.js")
        libraries.append("media.js")
    include_notice(root)
    (root/"motion").mkdir()
    for filename in [*libraries, "monitor.js", "player.js", "properties.js"]:
        shutil.copyfile(STUDIO/filename, root/"motion"/filename)
    for filename in [*modules, "scene.js"]:
        shutil.copyfile(source/filename, root/filename)
    if scored:
        recipe = read(score)
        mix, report = sound.compose(plan, recipe, source)
        sound.save_wav(root/"score.wav", sound.master(mix, recipe, report))
        sound.save_json(root/"mix.json", report)
        peaks = report["framePeaks"]
        if len(peaks) != count:
            raise ValueError("Score envelope does not cover the whole timeline")
        write(root/"peaks.js", "globalThis.MD_PEAKS = " + json.dumps(peaks, allow_nan=False) + ";")
    scripts = ["plan.js", *tracks, *("motion/"+name for name in libraries), *modules, "scene.js", "motion/player.js"]
    if scored:
        scripts.insert(1, "peaks.js")
    write(root/"preview.html", page(plan, count, scripts, scored, False, text))
    if render:
        shutil.copyfile(gsap, root/"gsap.min.js")
        write(root/"index.html", page(plan, count, scripts, scored, True))
    return plan


def setup(workspace, offline=False):
    """Install only in our own disposable staging directory. npm ci cleans its target."""
    if workspace.exists() or workspace.is_symlink():
        raise ValueError("Choose a new tools folder. Use doctor to check existing tools.")
    npm = shutil.which("npm")
    if not npm:
        raise ValueError("Install Node.js with npm, then retry setup")
    workspace.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(prefix=".motion-setup-",dir=workspace.parent) as temp:
        root = Path(temp)/"renderer"
        root.mkdir()
        for name in ("package.json","package-lock.json"):
            shutil.copyfile(TOOLCHAIN/name,root/name)
        args = [npm,"ci","--ignore-scripts","--no-audit","--no-fund","--engine-strict"]
        if offline:
            args.append("--offline")
        tool(args,cwd=root)
        if workspace.exists() or workspace.is_symlink():
            raise ValueError("The requested tools folder is busy")
        root.rename(workspace)
    print(f"Renderer packages installed in {workspace}. Run doctor before the first render.")


def doctor(workspace):
    """Report the capabilities separately. A plan-only user does not need a renderer."""
    print(f"Python {sys.version.split()[0]} · plan validation")
    ready = sys.version_info >= (3,10)
    if not ready:
        print("Use Python 3.10 or newer")
    for name in ("ffmpeg", "ffprobe", "node"):
        binary = shutil.which(name)
        if binary:
            flag = "--version" if name == "node" else "-version"
            result = subprocess.run([binary, flag], capture_output=True, text=True)
            print(name, result.stdout.splitlines()[0] if result.stdout else "version unavailable")
            ready &= result.returncode == 0
            if name == "node":
                match = re.match(r"v(\d+)\.(\d+)", result.stdout)
                if not match or tuple(map(int,match.groups())) < (22,19):
                    print("Use Node.js 22.19 or newer for the tested HyperFrames CLI")
                    ready = False
        else:
            print(f"Missing {name} on PATH")
            ready = False
    entries = {"hyperframes":"bin/hyperframes.mjs","gsap":"dist/gsap.min.js"}
    for name,tested in read(TOOLCHAIN/"package.json")["dependencies"].items():
        entry = entries.get(name)
        manifest = workspace/"node_modules"/name/"package.json"
        if manifest.is_file() and (not entry or (manifest.parent/entry).is_file()):
            version = read(manifest).get("version")
            print(name, str(version) + ("" if version == tested else f" (tested with {tested})"))
        else:
            print(f"Missing {name} in {workspace}/node_modules")
            ready = False
    chrome = browser()
    if chrome and chrome.is_file() and os.access(chrome,os.X_OK):
        print("Chromium executable found")
    else:
        print(f"Set {BROWSER_ENV} to a Chrome or Chromium executable")
        ready = False
    print("Run a small render to verify the full workflow." if ready else
          "Canvas render prerequisites incomplete. Planning and silent preview remain independent.")
    return 0 if ready else 1


def render_files(folder):
    """Only the prepared film files. Leave the renderer's own caches out."""
    return {file.relative_to(folder).as_posix(): media.digest(file)
            for file in sorted(folder.rglob("*"))
            if file.is_file() and not any(p.startswith(".") for p in file.relative_to(folder).parts)}


def render_project(args):
    tools = args.tools.resolve()
    chrome = browser()
    if not chrome or not chrome.is_file() or not os.access(chrome,os.X_OK):
        raise ValueError(f"Set {BROWSER_ENV} to your Chrome or Chromium executable")
    cli = tools/"node_modules/hyperframes/bin/hyperframes.mjs"
    if not cli.is_file() or not (tools/"node_modules/puppeteer-core/package.json").is_file():
        raise ValueError("Missing local HyperFrames CLI or puppeteer-core. Check --tools with doctor.")
    out = args.out.absolute()
    if out.exists() or out.is_symlink():
        raise ValueError("Use a fresh output folder for each render")
    folder = out/"composition"
    plan = build(args.source, folder, tools, portrait=args.portrait,
                 short_side=args.short_side, silent=args.silent, render=True)
    inputs = render_files(folder)
    local = dict(os.environ, HYPERFRAMES_NO_TELEMETRY="1", HYPERFRAMES_BROWSER_PATH=str(chrome))
    tool(["node", cli, "lint", folder], env=local)
    tool(["node", HERE/"layout.cjs", folder/"index.html", out/"layout.json", tools, chrome], env=local)
    tool([sys.executable, HERE/"review.py", folder/"plan.json", "--layout", out/"layout.json"])
    movie = out/"master.mp4"
    tool(["node", cli, "render", folder, "--strict", "--no-best-effort",
          "--workers", str(args.workers), "--quality", "delivery", "-o", movie], env=local)
    tool([sys.executable, HERE/"review.py", folder/"plan.json", movie, "--out", out/"review",
          "--layout", out/"layout.json", "--step", str(max(1,plan["fps"]//2)),
          "--evidence", "--handles", "4"])
    if inputs != render_files(folder):
        raise ValueError("Composition changed during the export. Rebuild before handing it off.")
    report = out/"review"/"report.json"
    result = read(report)
    stills = {sample["file"]: media.digest(report.parent/sample["file"]) for sample in result["samples"]}
    receipt = {"format":"motion-director-render/1", "composition":inputs,
               "layout":media.digest(out/"layout.json"), "report":media.digest(report),
               "page":media.digest(report.parent/"index.html"),
               "master":result["evidence"]["sha256"], "stills":stills}
    write(out/"receipt.json", dump(receipt))
    print(movie)


def new_project(args, *, announce=True, proof=None):
    """Copy the actual animated style into the project so it can be edited in place."""
    look = read(LOOKS/"index.json")[args.style]
    title = args.title if args.title is not None else look["title"]
    subtitle = args.subtitle if args.subtitle is not None else (
        look["subtitle"] if args.title is None else "")
    if not title.strip() or len(title.strip().splitlines()) > 2:
        raise ValueError("Give --title one or two nonempty lines")
    if len(subtitle.strip().splitlines()) > 1:
        raise ValueError("Give --subtitle one line")
    cues = [{"id":e["id"], "frame":e["at"], "tolerance":3}
            for e in look["score"]["events"] if e.get("id")]
    plan = {
        "title": title.strip(), "subtitle": subtitle.strip(), "style": args.style,
        "width":1080 if args.portrait else 1920, "height":1920 if args.portrait else 1080,
        "fps":30, "audio":"required",
        "shots":[{"id":"mark", "frames":120, "expect":look["expect"]}],
        "qc":{"min_text_px":28, "cues":cues},
    }
    if look.get("holds"):
        plan["qc"]["holds"] = look["holds"]
    spacing = {role: value for role, value in (("display",getattr(args,"title_tracking",None)),
                                               ("sans",getattr(args,"subtitle_tracking",None)))
               if value is not None}
    files, warnings = typebook.attach(plan, getattr(args, "type_pair", "auto"), getattr(args, "font_dir", None),
                                      display=getattr(args, "title_font", None),
                                      sans=getattr(args, "subtitle_font", None), spacing=spacing, proof=proof)
    for warning in warnings:
        print(warning, file=sys.stderr)
    review.timeline(plan)
    scene = (LOOKS/(args.style+".js")).read_text(encoding="utf-8")
    scene += f'\nglobalThis.drawFrame=MD.looks.get("{args.style}");\n'
    args.source.mkdir(parents=True, exist_ok=False)
    typebook.write_files(args.source, files)
    write(args.source/"plan.json", dump(plan))
    write(args.source/"score.json", dump(look["score"]))
    write(args.source/"scene.js", scene)
    include_notice(args.source)
    if announce:
        print(args.source)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    install = commands.add_parser("setup", help="Install pinned npm packages in a new project-local folder")
    install.add_argument("--tools",type=Path,required=True,help="New directory for renderer tools")
    install.add_argument("--offline",action="store_true",help="Use only previously cached npm packages")
    new = commands.add_parser("new", help="Create one editable four-second title")
    new.add_argument("source", type=Path)
    new.add_argument("--title", help="Custom name. Without a title the built-in example is used.")
    new.add_argument("--subtitle", help="Optional second line")
    new.add_argument("--style", default="alloy",
                     choices=list(read(LOOKS/"index.json")))
    new.add_argument("--type-pair", choices=["auto", "system", *typebook.read("pairs")],
                     default="auto", help="Match this style, use system type or request a specific pairing")
    new.add_argument("--title-font", choices=list(typebook.read("faces")), help="Override the display typeface")
    new.add_argument("--subtitle-font", choices=list(typebook.read("faces")), help="Override the smaller typeface")
    for field in ("title","subtitle"):
        new.add_argument("--"+field+"-tracking", type=float, metavar="EM",
                         help=f"Override {field} letter spacing (-0.08 to 0.30 em)")
    new.add_argument("--font-dir", type=Path, help="Original faces retrieved with typebook.py fetch")
    new.add_argument("--portrait", action="store_true")
    for command, description in (("doctor","Check local renderer prerequisites"),
                                 ("preview","Build a standalone player without Node.js"),
                                 ("build","Build a HyperFrames project with a standalone player"),
                                 ("render","Build, lint, probe, render and review a local film")):
        sub = commands.add_parser(command, help=description)
        sub.add_argument("--tools", type=Path, default=Path.cwd(),
                         help="Workspace containing node_modules (default: current directory)")
        if command != "doctor":
            sub.add_argument("source", type=Path)
            sub.add_argument("--out", type=Path, required=True, help="New folder")
            sub.add_argument("--portrait", action="store_true", help="Run the scene's portrait layout")
            sub.add_argument("--short-side", type=int, help="Even pixel count for a proof")
            sub.add_argument("--silent", action="store_true", help="Make a silent proof and remove audio cues")
        if command == "render":
            sub.add_argument("--workers", type=int, default=2)
    args = parser.parse_args()
    try:
        if args.command == "doctor":
            return doctor(args.tools)
        if args.command == "setup":
            setup(args.tools,args.offline)
        elif args.command == "new":
            new_project(args)
        elif args.command == "render":
            if args.workers < 1:
                raise ValueError("Use a positive number of workers")
            render_project(args)
        else:
            build(args.source, args.out, args.tools, portrait=args.portrait, short_side=args.short_side,
                  silent=args.silent, render=args.command == "build")
    except (OSError, ValueError, TypeError, ZeroDivisionError, OverflowError, KeyError, subprocess.CalledProcessError) as exc:
        print(f"Studio failed: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
