"""Package a committed Motion Director snapshot locally. Nothing is published."""
import argparse
from datetime import datetime, timezone
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import subprocess
import sys
from tempfile import TemporaryDirectory
import zipfile

if __package__:
    from . import downloads
else:
    import downloads

ROOT = Path(__file__).resolve().parents[1]
SKILL = "skills/motion-director/"
TOP = {".gitignore", ".gitattributes", "README.md", "README.en.md", "LICENSE", "CHANGELOG.md"}
FOLDERS = ("docs/", "examples/", "tests/", "tools/", SKILL)
EXTENSIONS = {".md", ".py", ".txt", ".json", ".html", ".js", ".cjs", ".css", ".yaml",
              ".mm", ".metal"}
TYPE_FILES = {
    "ink-brush.woff2", "jin-regular.woff2", "jin-bold.woff2", "tan-medium.woff2",
    "marker.woff2", "poster.woff2", "thorn.woff2", "wen-kai.woff2", "kode.ttf",
    "pretesto.ttf", "public-black.ttf", "public-regular.ttf", "space-bold.ttf",
    "space-regular.ttf", "tektur.ttf",
}
FIXTURES = {
    SKILL+"assets/series/station.csv", "docs/study.jpg", "docs/screening.jpg",
    "docs/premiere.jpg", "docs/premiere.webp", "docs/lettering.jpg", "docs/flag-match.jpg",
    "docs/type-pairs.jpg", "docs/spacing-check.jpg",
    "examples/night-post/night-post.ttf", "examples/homeward/type/pretesto.ttf",
    "examples/signal/type/kode.ttf", "examples/signal/type/space-bold.ttf",
    "examples/signal/type/space-regular.ttf", "examples/upwind/type/kode.ttf",
    "examples/upwind/type/public-black.ttf", "examples/upwind/type/thorn.woff2",
    *(SKILL+"assets/typebook/faces/"+filename for filename in TYPE_FILES),
}
REQUIRED = {"LICENSE", "SKILL.md", "agents/openai.yaml", "scripts/gallery.py", "scripts/studio.py",
            "scripts/review.py", "scripts/variants.py", "scripts/template_props.py",
            "assets/templates/brand-card/plan.json", "assets/templates/brand-card/scene.js",
            "assets/templates/brand-card/batch.json", "assets/toolchain/package-lock.json", "scripts/typebook.py",
            "assets/typebook/free-font-MIT.txt", "assets/typebook/catalog.json",
            "assets/typebook/faces.json", "assets/typebook/pairs.json",
            *("assets/typebook/faces/"+name for name in TYPE_FILES),
            *("assets/typebook/faces/"+Path(name).stem+".txt" for name in TYPE_FILES)}


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def validate_path(name):
    path = PurePosixPath(name)
    if (not path.parts or path.is_absolute() or path.as_posix() != name or "\\" in name or
            any(ord(c) < 32 or c in '<>:"|?*' for c in name) or
            any(p in {"..", "__pycache__", "node_modules", "renders", "work"} or
                p.startswith(".") and p != ".gitignore" and name != ".gitattributes" for p in path.parts)):
        raise ValueError(f"Unsafe or temporary member: {name}")


def source_path(name):
    validate_path(name)
    if name in TOP or name == SKILL+"LICENSE" or name in FIXTURES:
        return
    if not name.startswith(FOLDERS) or (Path(name).suffix not in EXTENSIONS and
                                        name != "examples/field-notes/.gitignore"):
        raise ValueError(f"Review this new source path before packaging: {name}")


def snapshot(commit):
    """Require a regular tracked file and byte-for-byte Git blob match for each source."""
    members = {}
    for row in git("ls-tree", "-rz", commit).split(b"\0"):
        if not row:
            continue
        spec, raw = row.split(b"\t", 1)
        mode, kind, oid = spec.decode().split()
        name = raw.decode()
        source_path(name)
        if kind != "blob" or mode != "100644":
            raise ValueError(f"Unexpected file type or mode: {name}")
        members[name] = oid
    data = {}
    with zipfile.ZipFile(io.BytesIO(git("archive", "--format=zip", commit))) as archive:
        for entry in archive.infolist():
            if entry.is_dir():
                continue
            name = entry.filename
            if name not in members or name in data:
                raise ValueError(f"Unexpected archive member: {name}")
            contents = archive.read(entry)
            oid = members[name]
            algorithm = "sha1" if len(oid)==40 else "sha256"
            actual = hashlib.new(algorithm, f"blob {len(contents)}\0".encode()+contents).hexdigest()
            if actual != oid:
                raise ValueError(f"Git archive modified {name}")
            data[name] = contents
    if data.keys() != members.keys() or not TOP.issubset(data):
        raise ValueError("Incomplete committed source tree")
    skill = {name[len(SKILL):]:item for name,item in data.items() if name.startswith(SKILL)}
    if not REQUIRED.issubset(skill):
        raise ValueError(f"Missing installed files: {sorted(REQUIRED - skill.keys())}")
    return data, skill


def digest_stream(src, dest=None):
    value = hashlib.sha256()
    while chunk := src.read(1024*1024):
        value.update(chunk)
        if dest is not None:
            dest.write(chunk)
    return value.hexdigest()


def digest(path):
    with path.open("rb") as src:
        return digest_stream(src)


def bundle(folder, prefix, files, stamp):
    """Stream bytes or paths into one rooted ZIP, then check every unpacked byte."""
    output = folder/(prefix+".zip")
    hashes = {}
    seen = set()
    with zipfile.ZipFile(output, "x") as archive:
        for relative, value in sorted(files.items()):
            validate_path(relative)
            name = f"{prefix}/{relative}"
            if name.casefold() in seen:
                raise ValueError(f"Duplicate member: {name}")
            seen.add(name.casefold())
            info = zipfile.ZipInfo(name, stamp)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            if not name.lower().endswith((".mp4", ".jpg", ".png", ".webp")):
                info.compress_type = zipfile.ZIP_DEFLATED
            info.file_size = len(value) if isinstance(value, bytes) else value.stat().st_size
            source = io.BytesIO(value) if isinstance(value, bytes) else value.open("rb")
            with source as src, archive.open(info, "w") as dst:
                hashes[name] = digest_stream(src, dst)
    with zipfile.ZipFile(output) as archive:
        if archive.namelist() != list(hashes):
            raise ValueError("Archive member set changed")
        for name, expected in hashes.items():
            with archive.open(name) as src:
                if digest_stream(src) != expected:
                    raise ValueError(f"Failed to reread {name}")
    return dict(name=output.name, files=len(hashes), bytes=output.stat().st_size, sha256=digest(output))


def screening(temp, skill_zip, collection, with_notes):
    """Run only the gallery from the just-built skill, with isolated imports."""
    with zipfile.ZipFile(skill_zip) as archive:
        archive.extractall(temp)
    root = temp/"viewing"
    script = temp/"motion-director/scripts/gallery.py"
    subprocess.run([sys.executable, "-B", "-s", "-E", script, "--out", root,
                    "--collection", collection.resolve(), "--portable",
                    *(["--with-notes"] if with_notes else [])], check=True)
    return {p.relative_to(root).as_posix():p for p in root.rglob("*") if p.is_file()}


def build(out, collection=None, with_notes=False):
    if out.exists() or out.is_symlink():
        raise ValueError("Choose a new output directory")
    if with_notes and not collection:
        raise ValueError("--with-notes needs --collection")
    commit = git("rev-parse", "--verify", "HEAD").decode().strip()
    timestamp = int(git("show", "-s", "--format=%ct", commit))
    stamp = datetime.fromtimestamp(timestamp,timezone.utc).timetuple()[:6]
    files, skill = snapshot(commit)
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".md-package-",dir=out.parent) as directory:
        temp = Path(directory)
        folder = temp/"bundles"
        folder.mkdir()
        packages = [bundle(folder,"motion-director",skill,stamp),
                    bundle(folder,"motion-director-source",files,stamp)]
        if collection:
            media = screening(temp,folder/packages[0]["name"],collection,with_notes)
            packages.append(bundle(folder,"motion-director-screening",media,stamp))
        report = {"commit":commit,"packages":packages}
        (folder/"build.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
        sums = "".join(f"{p['sha256']}  {p['name']}\n" for p in packages)
        (folder/"SHA256SUMS").write_text(sums,encoding="utf-8")
        if "tools/downloads.html" in files:
            template = files["tools/downloads.html"].decode("utf-8")
            for name, content in downloads.pages(report, template).items():
                (folder/name).write_text(content, encoding="utf-8")
        if out.exists() or out.is_symlink():
            raise ValueError("Output directory already in use")
        folder.rename(out)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out",required=True,type=Path,help="New directory for ZIPs and SHA256SUMS")
    parser.add_argument("--collection",type=Path,help="Also include a separate portable screening ZIP")
    parser.add_argument("--with-notes",action="store_true",help="Include public director's notes in the screening")
    args = parser.parse_args()
    try:
        if git("status","--porcelain"):
            print("Working tree changes are excluded. Packaging committed HEAD.",file=sys.stderr)
        print(json.dumps(build(args.out,args.collection,args.with_notes),indent=2))
    except (OSError,ValueError,subprocess.CalledProcessError,zipfile.BadZipFile) as exc:
        print(f"Packaging failed: {exc}",file=sys.stderr)
        return 2
    return 0


if __name__=="__main__":
    sys.exit(main())
