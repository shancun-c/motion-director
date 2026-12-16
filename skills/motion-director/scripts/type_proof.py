"""Try one pinned free-font record in a real Studio project. No system install."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace

import typebook


def command(sub):
    parser = sub.add_parser("proof", help="Try one exact catalogue entry locally with fontTools")
    parser.add_argument("name", help="Exact free-font name shown by list")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--file", type=Path, help="Local copy of this exact original")
    source.add_argument("--checkout", type=Path, help="Local free-font checkout")
    source.add_argument("--download", action="store_true", help="Fetch this one file over HTTPS")
    parser.add_argument("--index", type=int, help="Extract and rename this TTC member, zero-based")
    parser.add_argument("--notice", type=Path, help="Original UTF-8 license and attribution for your copy")
    parser.add_argument("--role", choices=["display","sans"], default="display")
    parser.add_argument("--style", choices=list(typebook.read("pairs")), default="current")
    parser.add_argument("--title", required=True)
    parser.add_argument("--subtitle", default="")
    parser.add_argument("--portrait", action="store_true")
    parser.add_argument("--out", type=Path, required=True, help="Fresh folder for the project and preview")


def find(name):
    entry = next((v for v in typebook.read("catalog")["entries"] if v["name"]==name), None)
    if not entry:
        raise ValueError("Use the exact record name from typebook.py list")
    return entry


def parser_types():
    try:
        from fontTools.ttLib import TTFont, TTLibError
    except ImportError as exc:
        raise ValueError("Catalogue proofs need scripts/font-requirements.txt") from exc
    return TTFont, TTLibError


def unpack(data, index):
    """Return one local OpenType file and the embedded legal records."""
    TTFont, TTLibError = parser_types()
    collection = data.startswith(b"ttcf")
    if collection:
        count = int.from_bytes(data[8:12],"big")
        if index is None or not 0 <= index < count:
            raise ValueError(f"Collection of {count} faces. Use --index 0 to {count-1} only if extraction is allowed.")
    elif index is not None:
        raise ValueError("Only TTC collections accept --index")
    try:
        with TTFont(BytesIO(data), fontNumber=index if collection else -1,
                    recalcTimestamp=False) as font:
            names = font["name"]
            info = {k: names.getDebugName(n) or "" for k,n in
                    [("copyright",0),("license",13),("licenseURL",14)]}
            info.update(family=names.getBestFamilyName(), subfamily=names.getBestSubFamilyName())
            if collection:
                from type_subset import rename_font
                family = f"MD Proof {sha256(data).hexdigest()[:10]} {index}"
                rename_font(font, family)
                buf = BytesIO()
                font.save(buf)
                data = buf.getvalue()
    except (TTLibError, KeyError, IndexError, OSError, AssertionError) as exc:
        raise ValueError("Cannot read this OpenType edition") from exc
    return data, info


def make(args):
    import studio
    import font_assets

    entry = find(args.name)
    if args.out.exists() or args.out.is_symlink():
        raise ValueError("Choose a fresh proof directory")
    if not args.title.strip() or (args.role=="sans" and not args.subtitle.strip()):
        raise ValueError("Supply text for the selected role")
    notice = args.notice.read_text(encoding="utf-8") if args.notice else ""
    print(f"{entry['name']} · upstream label: {entry['license'] or 'unspecified'}. "
          "Check original terms before embedding, modifying or distributing this file.", file=sys.stderr)
    if entry["path"].lower().endswith(".ttc") and (args.index is None or args.index<0):
        raise ValueError("TTC collection. Supply --index 0 or another member if extraction is permitted.")
    parser_types()
    payload = typebook.original(entry, file=args.file, checkout=args.checkout, download=args.download)
    data, embedded = unpack(payload, args.index)
    digest = sha256(data).hexdigest()
    source = typebook.read("catalog")
    credit = f"{entry['name']} · {entry['home'] or typebook.url_for(entry)}"
    if args.index is not None:
        credit += f" · renamed TTC member {args.index}"
    lines = [credit, typebook.url_for(entry), "Git blob " + entry["gitBlob"],
             "", embedded["copyright"], embedded["license"], embedded["licenseURL"], "", notice]
    if not (notice.strip() or embedded["license"].strip()):
        print("No license text supplied. Check the original and add its notice before sharing.", file=sys.stderr)

    def selected(text, role):
        key = "proof-" + digest[:12]
        suffix = ".otf" if data.startswith(b"OTTO") else ".ttf"
        face = dict(id=key, file="type/"+key+suffix, notice="type/"+key+".txt", required=text,
                    roles=[role], strict=True, credit=credit, sha256=digest)
        metadata, _ = font_assets.examine(face, data)
        face.update(weight=metadata["weight"], style=metadata["style"])
        return face, data, ("\n".join(lines).rstrip()+"\n").encode("utf-8")

    args.out.parent.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory(dir=args.out.parent) as tmp:
        folder = Path(tmp)/"proof"
        project = folder/"source"
        config = SimpleNamespace(source=project, title=args.title, subtitle=args.subtitle,
                                 style=args.style, portrait=args.portrait)
        studio.new_project(config, announce=False, proof={args.role:selected})
        studio.build(project,folder/"preview",folder,announce=False)
        record = dict(catalog=source["source"], commit=source["commit"], entry=entry, embedded=embedded,
                      sourceSha256=sha256(payload).hexdigest(), index=args.index, fileSha256=digest)
        studio.write(folder/"origin.json",studio.dump(record))
        if args.out.exists() or args.out.is_symlink():
            raise ValueError("The output path is already in use")
        folder.rename(args.out)
    return args.out/"preview"/"preview.html"
