"""Browse free-font offline. Use only the separate, reviewed selection for production."""
import argparse
from bisect import bisect_right
from functools import lru_cache
from hashlib import sha1, sha256
import json
import os
from pathlib import Path
import ssl
import sys
from tempfile import TemporaryDirectory
from urllib.parse import quote
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent.parent / "assets" / "typebook"


@lru_cache(maxsize=3)
def read(name):
    return json.loads((ROOT / (name + ".json")).read_text(encoding="utf-8"))


def search(query="", category=None, license_label=None):
    words = query.casefold().split()
    for item in read("catalog")["entries"]:
        if category is not None and item["type"] != category:
            continue
        if license_label is not None and item["license"] != license_label:
            continue
        text = " ".join(item[k] for k in ("name", "familyName", "path", "type", "license")).casefold()
        if all(word in text for word in words):
            yield item


def origin(key):
    row = read("faces")[key]
    info = read("catalog")
    item = next(rec for rec in info["entries"] if rec["name"] == row["source"])
    return item, url_for(item)


def url_for(item):
    return ("https://raw.githubusercontent.com/jaywcjlove/free-font/" +
            read("catalog")["commit"] + "/docs/" + quote(item["path"]))


def verified(data, digest, name):
    if sha256(data).hexdigest() != digest:
        raise ValueError(f"File changed for {name}")
    return data


def bundled(key):
    face = read("faces")[key]
    root = ROOT / "faces"
    return (verified((root / face["file"]).read_bytes(), face["sha256"], key),
            verified((root / face["notice"]).read_bytes(), face["noticeSha256"], face["notice"]))


def tls_context():
    """Some macOS Python builds ship without a configured CA bundle. Keep verification on."""
    if sys.platform == "darwin" and not (os.getenv("SSL_CERT_FILE") or os.getenv("SSL_CERT_DIR")):
        defaults = ssl.get_default_verify_paths()
        system = Path("/etc/ssl/cert.pem")
        if not (defaults.cafile or defaults.capath) and system.is_file():
            return ssl.create_default_context(cafile=str(system))
    return ssl.create_default_context()


def original(item, *, checkout=None, file=None, download=False):
    """Read only the catalogued bytes. Never search the machine for installed fonts."""
    if sum([checkout is not None, file is not None, bool(download)]) != 1:
        raise ValueError("Use --file, --checkout or --download")
    size = item["byte"]
    if checkout is not None:
        root = (checkout / "docs").resolve()
        file = (root / item["path"]).resolve()
        if not file.is_relative_to(root):
            raise ValueError("Keep fonts under the checkout's docs folder")
    if download:
        print(f"Downloading {item['name']} ({size} bytes)", file=sys.stderr)
        reader = urlopen(url_for(item), timeout=120, context=tls_context())
    else:
        if not file.is_file():
            raise ValueError(f"Choose a local font file for {item['name']}")
        reader = file.open("rb")
    with reader as source:
        data = source.read(size+1)
    blob = sha1(f"blob {size}\0".encode()+data).hexdigest()
    if len(data) != size or blob != item["gitBlob"]:
        raise ValueError(f"File changed for {item['name']}. Use free-font at {read('catalog')['commit']}.")
    return data


def fetch(keys, dest, checkout=None):
    """Fetch the reviewed files with their notices into a fresh directory."""
    if dest.exists() or dest.is_symlink():
        raise ValueError("Choose a fresh font directory")
    dest.parent.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory(dir=dest.parent) as temp:
        folder = Path(temp) / "sources"
        folder.mkdir()
        for key in dict.fromkeys(keys):
            record = read("faces")[key]
            item, _ = origin(key)
            data = original(item, checkout=checkout, download=checkout is None)
            verified(data, record["originalSha256"], key)
            _, notice = bundled(key)
            (folder / record.get("sourceFile", record["file"])).write_bytes(data)
            (folder / record["notice"]).write_bytes(notice)
        folder.rename(dest)


def covers(record, text):
    spans = record["ranges"]
    for cp in {ord(c) for c in text if c not in "\t\n\r"}:
        i = bisect_right(spans, [cp, 0x10ffff])
        if not i or spans[i-1][1] < cp:
            return False
    return True


def material(key, text, directory=None):
    """Return the exact bundled instance, or a newly named edition for extra characters."""
    row = read("faces")[key]
    data, notice = bundled(key)
    if not covers(row, text):
        full = directory / row.get("sourceFile", row["file"]) if directory else None
        if not row["subset"] or full is None or not full.is_file():
            return None
        from type_subset import subset_face
        extra = text + " " + "0123456789"
        data = subset_face(key, row, full.read_bytes(), extra)
    return data, notice


def face_entry(key, data, text, roles):
    row = read("faces")[key]
    item, _ = origin(key)
    credit = f"{row['source']} · SIL OFL 1.1 · {item['home']}"
    if row["subset"]:
        credit += " · renamed subset"
    filename = row["file"] if data.startswith(b"wOF2") else row.get("sourceFile", row["file"])
    return dict(id=key, file="type/"+filename, notice="type/"+row["notice"],
                weight=row["weight"], style=row["style"], roles=roles, strict=True,
                required=text, credit=credit, sha256=sha256(data).hexdigest())


def attach(plan, pair="auto", directory=None, *, display=None, sans=None, spacing=None, proof=None):
    """Resolve the title and smaller line independently. Return new project files and warnings."""
    overrides = {"display": display, "sans": sans}
    spacing = spacing or {}
    for role, value in spacing.items():
        if role not in overrides or type(value) not in (float,int) or not -.08 <= value <= .3:
            raise ValueError("Choose title or subtitle tracking between -0.08 and 0.30 em")
    if (sans or "sans" in spacing) and not plan.get("subtitle"):
        raise ValueError("Provide a subtitle before changing its font or spacing")
    if pair == "system":
        if display or sans or spacing or proof:
            raise ValueError("Use --type-pair auto or a style name with a specific font or spacing")
        return {}, []
    name = plan["style"] if pair == "auto" else pair
    spec = read("pairs")[name]
    slots, typography, warnings = {}, {"pair": name}, []
    files, entries = {}, []
    for role, field in (("display", "title"), ("sans", "subtitle")):
        text = plan.get(field, "")
        if not text:
            continue
        config = spec[role]
        han = any(ord(c) >= 0x2e80 for c in text)
        key = overrides[role] or config["han" if han else "latin"]
        # The offset plates in Press also use capitals and an inter-word gap.
        if role == "display" and plan["style"] == "press":
            text += " " + text.upper()
        tracking = spacing.get(role, config["tracking"][0 if han else 1])
        if proof and role in proof:
            entry, payload, notice = proof[role](text, role)
            files[entry["file"]] = payload
            files[entry["notice"]] = notice
            entries.append(entry)
            typography[role] = {"weight": entry["weight"], "tracking": tracking}
            continue
        row = read("faces")[key]
        if not covers(row, text) and not (row["subset"] and directory and (directory / row.get("sourceFile", row["file"])).is_file()):
            action = (f"Use typebook.py fetch {key} --out FONTS and --font-dir FONTS"
                      if row["subset"] else "Choose a face with the required characters")
            message = f"{key} lacks glyphs for {role}. {action}."
            if pair != "auto" or overrides[role] or role in spacing:
                raise ValueError(message)
            warnings.append("Using system type. " + message)
            continue
        slot = slots.setdefault(key, {"roles": [], "texts": []})
        slot["roles"].append(role)
        slot["texts"].append(text)
        typography[role] = {"weight": row["weight"], "tracking": tracking}
    for key, slot in slots.items():
        text = "\n".join(slot["texts"])
        data, notice = material(key, text, directory)
        entry = face_entry(key, data, text, slot["roles"])
        files[entry["file"]] = data
        files[entry["notice"]] = notice
        entries.append(entry)
    if entries:
        plan.update(fonts=entries, lettering=typography)
    return files, warnings


def write_files(dest, files):
    for name, data in files.items():
        file = dest / name
        file.parent.mkdir(parents=True, exist_ok=True)
        with file.open("xb") as f:
            f.write(data)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    find = sub.add_parser("list", help="Search the pinned free-font index without downloading")
    find.add_argument("query", nargs="?", default="")
    find.add_argument("--category")
    find.add_argument("--license", help="Filter by the upstream label only")
    find.add_argument("--limit", type=int, default=24)
    find.add_argument("--json", action="store_true")
    sub.add_parser("pairs", help="Show installed pairings and face IDs")
    download = sub.add_parser("fetch", help="Retrieve verified original editions into a new local folder")
    download.add_argument("ids", nargs="+", choices=sorted(read("faces")))
    download.add_argument("--out", type=Path, required=True)
    download.add_argument("--checkout", type=Path, help="Read from a matching free-font checkout instead")
    custom = sub.add_parser("prepare", help="Prepare one local typeface and plan fragment for an existing film")
    custom.add_argument("id", choices=sorted(read("faces")))
    custom.add_argument("--text", required=True)
    custom.add_argument("--role", choices=["display", "sans", "mono"])
    custom.add_argument("--out", required=True, type=Path)
    custom.add_argument("--font-dir", type=Path)
    import type_proof
    type_proof.command(sub)
    args = parser.parse_args(argv)
    if args.action == "proof":
        print(type_proof.make(args))
    elif args.action == "list":
        rows = list(search(args.query, args.category, args.license))
        if args.limit < 1:
            parser.error("Use a positive limit")
        if args.json:
            print(json.dumps({"count": len(rows), "entries": rows[:args.limit]}, ensure_ascii=False))
        else:
            print(f"{len(rows)} records · free-font labels only, check the original terms")
            for rec in rows[:args.limit]:
                print(" · ".join([rec["name"], rec["type"] or "—", rec["license"] or "—",
                                  rec["home"] or rec["path"]]))
    elif args.action == "pairs":
        for name, pair in read("pairs").items():
            print(name, pair["zh"])
            for role in ("display", "sans"):
                print(" ", role, pair[role]["han"], "/", pair[role]["latin"])
        for key, face in read("faces").items():
            print(key, face["source"], face["weight"], "subset" if face["subset"] else "full")
    elif args.action == "fetch":
        fetch(args.ids, args.out, args.checkout)
        print(args.out)
    else:
        result = material(args.id, args.text, args.font_dir)
        if not result:
            parser.error("Missing characters. Fetch the corresponding original or choose another face.")
        data, notice = result
        entry = face_entry(args.id, data, args.text, [args.role] if args.role else [])
        args.out.mkdir(parents=True, exist_ok=False)
        write_files(args.out, {entry["file"]: data, entry["notice"]: notice})
        content = json.dumps({"fonts": [entry]}, ensure_ascii=False, indent=2)
        (args.out/"font-plan.json").write_text(content+"\n", encoding="utf-8")
        print(content)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as exc:
        raise SystemExit(str(exc)) from None
