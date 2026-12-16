"""Check the bundled faces. Optionally reproduce every modified edition from pinned originals.

For the maintainer's rebuild only: fontTools 4.62.1 and Brotli 1.2.1.
Sources come from an existing local directory prepared by typebook.py fetch.
No directories are scanned and no downloads occur.
"""
import argparse
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/"skills/motion-director/scripts"))
import font_assets
import typebook
from type_subset import subset_face


def wanted():
    """Level 1 and 2 GB2312 characters, title punctuation and the project's own copy."""
    gb = bytes(n for a in range(0xb0,0xf8) for b in range(0xa1,0xff) for n in (a,b))
    text = (typebook.ROOT/"specimen.txt").read_text(encoding="utf-8").replace("\n","")
    text += "".join(map(chr, range(32,127))) + gb.decode("gb2312","ignore")
    text += " ·—“”‘’：；，、。？！￥％＋－＝…°×÷±｜（）《》【】〈〉『』「」–—〜／＃＆．﹏﹑☆※‰㎡℃～→←↑↓∞•"
    return text


def reproduce(key, face, originals):
    from fontTools.ttLib import TTFont, woff2
    data = (originals / face.get("sourceFile",face["file"])).read_bytes()
    typebook.verified(data, face["originalSha256"],key)
    if not face["subset"]:
        return data
    with TTFont(BytesIO(data), recalcTimestamp=False) as font:
        cmap = font.getBestCmap()
    copy = "".join(c for c in wanted() if ord(c) in cmap)
    raw = subset_face(key,face,data,copy)
    output = BytesIO()
    woff2.compress(BytesIO(raw),output)
    return output.getvalue()


def check(key, face, originals=None):
    from fontTools.ttLib import TTFont
    data, notice = typebook.bundled(key)
    item,_ = typebook.origin(key)
    if "OFL" not in item["license"] or b"SIL OPEN FONT LICENSE" not in notice.upper():
        raise ValueError(f"Missing source or license for {key}")
    with TTFont(BytesIO(data)) as font:
        points = [cp for cp, glyph in font.getBestCmap().items() if font.getGlyphID(glyph)]
        rights = font["name"].getDebugName(0)
        if not rights or rights.strip().replace("\r\n","\n") not in notice.decode():
            raise ValueError(f"Missing copyright for {key}")
        if ("SIL Open Font License" not in font["name"].getDebugName(13) or
                font["name"].getBestFamilyName()!=face["family"] or
                font["OS/2"].fsType!=face["embedding_flags"] or
                font["OS/2"].usWeightClass!=face["weight"] or
                len(points)!=face["mapped"] or font_assets.ranges(points)!=face["ranges"]):
            raise ValueError(f"Metadata mismatch for {key}")
        if face["subset"]:
            if font.flavor!="woff2" or not face["family"].startswith("MD "):
                raise ValueError(f"Expected a renamed WOFF2 edition for {key}")
            if "CFF " in font and not font["CFF "].cff.fontNames[0].startswith("MD"):
                raise ValueError(f"Check the PostScript name for {key}")
        elif sha256(data).hexdigest()!=face["originalSha256"]:
            raise ValueError(f"Expected unchanged bytes for {key}")
    if originals and reproduce(key,face,originals)!=data:
        raise ValueError(f"Rebuild differs from {key}")


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--originals",type=Path,help="Also reproduce the reviewed editions here in memory")
    args=parser.parse_args()
    for key, face in typebook.read("faces").items():
        check(key,face,args.originals)
        print(key,face["mapped"],"reproduced" if args.originals else "verified",flush=True)


if __name__=="__main__":
    main()
