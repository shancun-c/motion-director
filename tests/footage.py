"""A small independent frame identity check for studio.py, run with the pinned renderer."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

STUDIO = Path(__file__).resolve().parents[1]/"skills/motion-director/scripts/studio.py"
WIDTH, HEIGHT, RATE = 480, 270, 30


def project(source):
    source.mkdir(parents=True)
    # Eight 16x16 cells encode the source frame and an always-on sync bit.
    pixels = bytearray()
    for i in range(108):
        bits = b"".join((b"\xeb\xeb\xeb" if (128+i) & 1<<bit else b"\x14\x14\x14")*16
                        for bit in range(8))
        pixels.extend((bits+b"\x21\x48\x40"*32)*16)
        pixels.extend(bytes([50+i,100,80])*160*74)
    subprocess.run(["ffmpeg","-v","error","-f","rawvideo","-s","160x90","-r","30",
                    "-pix_fmt","rgb24","-i","pipe:0","-c:v","libx264","-pix_fmt","yuv420p",
                    str(source/"bits.mp4")],input=pixels,check=True)
    art = b"".join(bytes((240,102,50,255 if x>=y else 0)) for y in range(24) for x in range(24))
    subprocess.run(["ffmpeg","-v","error","-f","rawvideo","-s","24x24","-pix_fmt","rgba",
                    "-i","pipe:0","-frames:v","1",str(source/"mark.png")],input=art,check=True)
    plan = {"title":"Frame ID","width":WIDTH,"height":HEIGHT,"fps":RATE,"audio":"none","style":"alloy",
            "shots":[{"id":"read","frames":105,"expect":"Binary count with alpha badge and timed cues"}],
            "assets":[{"id":"plate","file":"bits.mp4","kind":"video","start":6,"from":7,
                       "frames":94,"format":"jpeg","credit":"Generated frame counter"},
                      {"id":"flag","file":"mark.png","kind":"image","credit":"Generated triangle"}],
            "captions":{"file":"words.srt","mode":"both","size":64}}
    (source/"plan.json").write_text(json.dumps(plan,indent=2),encoding="utf-8")
    (source/"words.srt").write_text("1\n00:00:00,200 --> 00:00:01,500\n逐帧定位\n\n"
                                   "2\n00:00:01,500 --> 00:00:03,000\nFrame address\n",encoding="utf-8")
    (source/"scene.js").write_text("""globalThis.drawFrame = s => {
  s.fill("#163027");
  s.image("plate");
  s.image("flag",{x:1600,y:378,w:192,h:192,fit:"contain"});
  s.text(String(s.frame).padStart(3,"0"),168,615,{size:216,color:"#fff",id:"address"});
  s.c.beginPath();
  s.c.rect(0,0,1,1);
  s.c.clip();  // Subtitle pass must still draw onto an unclipped context.
};
""",encoding="utf-8")


def verify(out):
    raw = subprocess.check_output(["ffmpeg","-v","error","-i",str(out/"master.mp4"),
                                   "-pix_fmt","rgb24","-f","rawvideo","pipe:1"])
    step = WIDTH*HEIGHT*3
    if len(raw)!=105*step:
        raise ValueError("Unexpected decoded frame count")
    for f in range(105):
        def red(x,y):
            return raw[f*step+3*(y*WIDTH+x)]
        found = sum((1<<bit) for bit in range(8) if red(24+bit*48,24)>155)
        wanted = 128+f-6+7 if 6<=f<100 else 0
        if found!=wanted:
            raise ValueError(f"Frame {f} expected marker {wanted}, decoded {found}")
        if red(435,104)<205 or red(408,131)>180:
            raise ValueError(f"Frame {f} alpha test failed")
        white = max(red(x,y) for y in range(223,255) for x in range(148,331))
        if (white>192) != (6<=f<90):
            raise ValueError(f"Frame {f} subtitle mismatch")
    print("105 frames: clip in/out, 94 source IDs, PNG transparency and both subtitle boundaries matched")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--tools", type=Path, required=True)
    args = parser.parse_args()
    project(args.out/"source")
    out = args.out/"output"
    subprocess.run([sys.executable,STUDIO,"render",args.out/"source","--out",out,
                    "--tools",args.tools,"--workers","2"], check=True)
    verify(out)


if __name__=="__main__":
    main()
