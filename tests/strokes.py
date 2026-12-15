"""Offline Canvas Studio control. Change one digit only in the encoded H.264 picture."""
import argparse
import json
from math import ceil, floor
from pathlib import Path
import subprocess
import sys

SCRIPTS = Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import studio

SCENE = """globalThis.drawFrame = s => {
  s.fill("#fff");
  s.text("888888888888",s.w/2,560,{id:"code",size:88,color:"#111",weight:700,align:"center"});
  s.circle(s.w*(.25+.5*s.frame/29),718,22,s.theme.accent);
};"""


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def verify(root, tools):
    chrome = studio.browser()
    if not chrome:
        raise ValueError("Set HYPERFRAMES_BROWSER_PATH to a Chrome or Chromium executable")
    root.mkdir(parents=True)
    source = root/"source"
    source.mkdir()
    (source/"scene.js").write_text(SCENE, encoding="utf-8")
    rule = dict(id="code", text="888888888888", start=2, end=27)
    plan = dict(style="alloy", width=960, height=540, fps=30, audio="none",
                shots=[dict(id="code", frames=30, expect="Keep all twelve digits visible")])
    frames = root/"indices.json"
    frames.write_text(json.dumps(list(range(30))), encoding="utf-8")

    for mode in ("all", True):
        folder = root/("all" if mode == "all" else "sampled")
        plan["qc"] = dict(reads=[rule], strokes=mode)
        (source/"plan.json").write_text(json.dumps(plan), encoding="utf-8")
        studio.build(source, folder, tools)
        probe = ["node", SCRIPTS/"layout.cjs", folder/"preview.html"]
        layout = folder/"layout.json"
        subprocess.run([*probe, layout, tools, chrome], check=True)
        rows = read(layout)["frames"]
        captured = [r["frame"] for r in rows if "pairs" in r["boxes"][0].get("ink", {})]
        expected = list(range(2, 27)) if mode == "all" else [2, 3, 12, 14, 15, 26]
        if captured != expected:
            raise ValueError(f"Unexpected sampled frames {captured}")

        if mode == "all":
            # Capture unchanged source PNGs through the board path, without encoded-picture probes.
            board = folder/"board.json"
            subprocess.run([*probe, board, tools, chrome, frames], check=True)
            if any("pairs" in r["boxes"][0].get("ink", {}) for r in read(board)["frames"]):
                raise ValueError("Board acquired unnecessary master samples")
            box = rows[9]["boxes"][0]
            x, y = floor(box["x"])-1, floor(box["y"])-1
            w, h = ceil(box["w"]/12)+2, ceil(box["h"])+2
            fault = f"drawbox=x={x}:y={y}:w={w}:h={h}:t=fill:color=white"
            filters = [fault+":enable='eq(n,9)'", fault+"@0.8:enable='between(n,13,19)'"]
            for name in ("master", "altered"):
                pattern = str(folder.resolve()).replace("%", "%%") + "/frame-%d.png"
                command = ["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-framerate", "30", "-i", pattern]
                if name == "altered":
                    command.extend(["-vf", ",".join(filters)])
                subprocess.run([*command, "-c:v", "libx264", "-crf", "22", "-pix_fmt", "yuv420p",
                                root/(name+".mp4")], check=True)

        for name in ("master", "altered"):
            output = folder/name
            subprocess.run([sys.executable, SCRIPTS/"review.py", folder/"plan.json", root/(name+".mp4"),
                            "--layout", layout, "--out", output, "--evidence"], check=True)
            report = read(output/"report.json")
            grid = report["video_analysis"]["reference"]
            readings = report["video_analysis"]["strokes"]
            if not {2, 14, 26} <= {s["frame"] for s in report["samples"]}:
                raise ValueError("Missing first, middle or last reading-window still")
            if (report["reads"][0]["status"] != "matched" or readings["frames"] != len(expected)
                    or readings["windows"][0]["unchecked"] or grid["outliers"] or grid["box_outliers"]):
                raise ValueError("Source, coverage or grid control failed")
            got = [(w["code"], w["frame"], w["end_frame"]) for w in report["warnings"]]
            want = []
            if name == "altered":
                want = [("stroke_loss", 9, 10), ("stroke_loss", 13, 20)] if mode == "all" else [
                    ("stroke_loss", 14, 16)]
            if got != want:
                raise ValueError(f"{folder.name}/{name} expected {want}, got {got}")
            print(folder.name, name, len(expected), "frames checked", got, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--tools", type=Path, required=True)
    args = parser.parse_args()
    verify(args.out, args.tools)
