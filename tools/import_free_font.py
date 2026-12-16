"""Project a pinned local free-font catalogue onto the fields used for discovery."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
from urllib.parse import urlsplit


def index(payload, revision):
    if not re.fullmatch(r"[0-9a-f]{40}", revision):
        raise ValueError("Use the full free-font commit hash")
    rows = json.loads(payload)
    if not isinstance(rows, list) or not rows:
        raise ValueError("Expected a nonempty scripts/data.json")
    entries = []
    paths = set()
    for n, raw in enumerate(rows):
        if not isinstance(raw, dict):
            raise ValueError(f"Expected an object at {n}")
        row = {k: raw.get(k) or "" for k in ("name", "path", "type", "license", "familyName", "home")}
        if any(not isinstance(v, str) or any(ord(ch) < 32 for ch in v) for v in row.values()):
            raise ValueError(f"Invalid field at {n}")
        name, path = row["name"], row["path"]
        p = PurePosixPath(path)
        if (not name.strip() or not path.startswith("fonts/") or "\\" in path or
                path != p.as_posix() or any(part.startswith(".") for part in p.parts) or
                p.suffix.lower() not in (".ttf", ".ttc", ".otf") or path.casefold() in paths):
            raise ValueError(f"Check font path or name at {n}")
        paths.add(path.casefold())
        size = raw.get("byte")
        if type(size) is not int or size <= 0:
            raise ValueError(f"Check font length at {n}")
        url = urlsplit(row["home"])
        if row["home"] and (url.scheme not in ("http", "https") or not url.hostname or url.username):
            raise ValueError(f"Check font homepage at {n}")
        entries.append({**row, "byte": size})
    return {"source": "https://github.com/jaywcjlove/free-font", "commit": revision,
            "file": "scripts/data.json", "sha256": hashlib.sha256(payload).hexdigest(),
            "entries": entries}


def git_id(payload):
    return hashlib.sha1(f"blob {len(payload)}\0".encode()+payload).hexdigest()


def pin(data, blobs):
    """Verify the 1:1 map before writing any catalogue entry used for on-demand proofing."""
    names = set()
    for row in data["entries"]:
        sha, size = blobs.get("docs/"+row["path"], ("", None))
        if not re.fullmatch(r"[0-9a-f]{40}", sha) or size != row["byte"] or row["name"] in names:
            raise ValueError(f"Check the version, filename, length or duplicate name of {row['name']}")
        names.add(row["name"])
        row["gitBlob"] = sha


def tree(folder, commit):
    raw = subprocess.check_output(["git","ls-tree","-rlz",commit,"--",
                                   "scripts/data.json","LICENSE","docs/fonts"],cwd=folder)
    blobs = {}
    for line in raw.split(b"\0"):
        if not line:
            continue
        spec, path = line.split(b"\t", 1)
        mode, kind, sha, size = spec.decode().split()
        if kind == "blob" and mode in ("100644","100755"):
            blobs[path.decode()] = sha, int(size)
    return blobs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Local checkout of jaywcjlove/free-font")
    parser.add_argument("--commit", required=True)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    payload = (args.source / "scripts/data.json").read_bytes()
    data = index(payload, args.commit)
    license_text = (args.source / "LICENSE").read_bytes()
    blobs = tree(args.source, args.commit)
    for name, raw in (("scripts/data.json",payload), ("LICENSE",license_text)):
        if blobs.get(name) != (git_id(raw),len(raw)):
            raise ValueError(f"{name} differs from the requested commit")
    pin(data, blobs)
    args.out.mkdir(parents=True, exist_ok=False)
    entries = data.pop("entries")
    lines = (json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in entries)
    header = json.dumps(data, indent=2, ensure_ascii=False).rstrip("\n}")
    (args.out / "catalog.json").write_text(header + ',\n  "entries": [\n    ' +
                                            ",\n    ".join(lines) + "\n  ]\n}\n", encoding="utf-8")
    (args.out / "free-font-MIT.txt").write_bytes(license_text)
    print(len(entries), data["sha256"])


if __name__ == "__main__":
    main()
