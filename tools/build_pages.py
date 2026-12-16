"""Build the public screening from the verified, portable v0.2.0 programme."""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import hashlib
from html import escape
from io import BytesIO
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT/"skills/motion-director/scripts"
REPO = "https://github.com/shancun-c/motion-director"
VERSION = "v0.2.0"
SCREENING_SHA256 = "08651559345250367a4e5940cf20fa16a2a428e97e41d4ba47ddc66cd5bd46d1"
PREFIX = "motion-director-screening/"


def extract_media(archive, root):
    """Read only the public programme, a known set of numbered movies and stills."""
    digest = hashlib.sha256()
    with archive.open("rb") as src:
        while chunk := src.read(1024*1024):
            digest.update(chunk)
        if digest.hexdigest() != SCREENING_SHA256:
            raise ValueError(f"Expected motion-director-screening.zip from {VERSION}")
        src.seek(0)
        with zipfile.ZipFile(src) as z:
            (root/"clips").mkdir()
            for member in z.namelist():
                if not member.startswith(PREFIX):
                    continue
                path = member.removeprefix(PREFIX)
                if path != "collection.json" and not re.fullmatch(r"clips/[0-9]{4}\.(jpg|mp4)", path):
                    continue
                with z.open(member) as data, (root/path).open("xb") as out:
                    shutil.copyfileobj(data, out)
    return json.loads((root/"collection.json").read_text(encoding="utf-8"))


def probe(path):
    result = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries",
        "stream=codec_type,codec_name,width,height,avg_frame_rate,nb_frames,sample_rate,channels,pix_fmt",
        "-of", "json", path])
    return json.loads(result)["streams"]


def encode(src, dst, name, *, lite=False):
    # Grain, cloth folds and moving highlights need more headroom than flat artwork.
    rate = {"homeward": 6200, "upwind": 4200, "signal": 3900, "night-post": 4300}.get(name, 3000)
    expected = probe(src)
    filters = []
    if lite:
        video = expected[0]
        width, height = video["width"], video["height"]
        if sorted((width, height)) != [1080, 1920]:
            raise ValueError(f"Unexpected HD dimensions for {src.name}")
        video.update(width=width//2, height=height//2)
        filters = ["-vf", "scale=iw/2:ih/2:flags=lanczos"]
    subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-n", "-i", src,
        "-map", "0:v:0", "-map", "0:a:0?", "-map_metadata", "-1", "-map_chapters", "-1",
        *filters, "-c:v", "libx264", "-preset", "slow", "-crf", "22" if lite else "21", "-threads", "4",
        "-pix_fmt", "yuv420p", "-g", "60", "-maxrate", "1100k" if lite else f"{rate}k",
        "-bufsize", "1200k" if lite else f"{rate*2}k",
        "-c:a", "copy", "-movflags", "+faststart", dst], check=True)
    streams = probe(dst)
    if streams != expected or streams[0]["codec_name"] != "h264":
        raise ValueError(f"Movie stream layout or timing changed for {src.name}")
    with dst.open("rb") as video:
        header = video.read(1024*1024)
    if not 0 <= header.find(b"moov") < header.find(b"mdat"):
        raise ValueError(f"Missing fast-start index in {dst.name}")
    print(f"{dst.name}  {dst.stat().st_size/1e6:.2f} MB  {name}", flush=True)


def add_lite_versions(programme, source, dest):
    """Keep a second stream only for films that exceed the slow-connection budget."""
    def render(view):
        path = Path(view["movie"])
        bits_per_second = (dest/path).stat().st_size*8*view["fps"]/view["frames"]
        if bits_per_second <= 1_600_000 or min(view["width"], view["height"]) != 1080:
            return
        alt = path.with_name(path.stem+"-lite.mp4")
        encode(source/path, dest/alt, path.stem+" lite", lite=True)
        view["lite"] = {"movie": alt.as_posix(), "width": view["width"]//2, "height": view["height"]//2}

    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(render, (v for f in programme["films"] for v in f["versions"])))


def movies(programme, source, dest):
    names = {view["movie"]:film["id"] for film in programme["films"] for view in film["versions"]}
    names.update({movie:style for style, views in programme["looks"].items() for movie in views.values()})
    if set(names) != {"clips/"+p.name for p in (source/"clips").glob("*.mp4")} or len(names) != 38:
        raise ValueError("Unexpected screening movie list")
    (dest/"clips").mkdir()

    def render(item):
        path, name = item
        encode(source/path, dest/path, name)

    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(render, names.items()))


def images(programme, source, root):
    from PIL import Image

    def convert(item, key, extent, quality):
        path = item[key]
        item[key] = str(Path(path).with_suffix(".webp"))
        with Image.open(source/path) as original:
            original.thumbnail((extent, extent), Image.Resampling.LANCZOS)
            original.save(root/item[key], quality=quality, method=5)

    for film in programme["films"]:
        for view in film["versions"]:
            for entry in view["notes"]:
                convert(entry, "image", 880, 84)
            if view is film["versions"][0]:
                film["thumbnail"] = f"clips/{film['id']}.webp"
                with Image.open(source/view["poster"]) as original:
                    original.thumbnail((400, 400), Image.Resampling.LANCZOS)
                    original.save(root/film["thumbnail"], quality=81, method=5)
            convert(view, "poster", 1600, 87)


def titles(media, root):
    """Keep the original faces for editing, serve small renamed subsets for film names."""
    from fontTools import subset
    from fontTools.ttLib import TTFont
    import typebook
    from type_subset import rename_font

    letters = defaultdict(set)
    for film in media["films"]:
        for lang, key in film.get("titleFonts", {}).items():
            letters[key].update(film["zh" if lang == "zh" else "name"])
    rules = []

    def register(family, filename, weight):
        rules.append(f'@font-face{{font-family:"MD_{family}";font-weight:{weight};'
                     f'font-display:swap;src:url("type/{filename}")}}')

    for key, face in typebook.read("faces").items():
        register("local_"+key, face["file"], face["weight"])
        if key not in letters:
            continue
        name = "title-"+key+".woff2"
        points = {ord(c) for c in letters[key]}
        data, _ = typebook.bundled(key)
        with TTFont(BytesIO(data), recalcTimestamp=False) as font:
            if not points <= set(font.getBestCmap()):
                raise ValueError(f"Missing title glyph in {key}")
            options = subset.Options()
            options.name_IDs = ["*"]
            options.name_languages = ["*"]
            options.name_legacy = True
            options.layout_features = ["*"]
            job = subset.Subsetter(options=options)
            job.populate(unicodes=points)
            job.subset(font)
            rename_font(font, "MD Screen " + key.replace("-", " ").title())
            font.flavor = "woff2"
            font.save(root/"type"/name)
        register("title_"+key, name, face["weight"])
        with (root/"type"/face["notice"]).open("a", encoding="utf-8") as notice:
            notice.write(f"\n{name} is a renamed, title-only subset distributed under the same OFL.\n")
    return "\n".join(rules)


def web_files(programme, source, root):
    """Reuse the gallery and its drawing code. Do not publish the local workbench."""
    if str(SCRIPTS) not in sys.path:
        sys.path.insert(0, str(SCRIPTS))
    import gallery

    images(programme, source, root)
    manifest = root/"collection.json"
    manifest.write_text(json.dumps(programme, ensure_ascii=False), encoding="utf-8")
    media = gallery.prepare_media(manifest, root)
    media["online"] = {"repo": REPO, "release": f"{REPO}/releases/tag/{VERSION}"}
    gallery.write_site(root, media, css_fonts=True)
    with (root/"gallery.css").open("a", encoding="utf-8") as css:
        css.write("\n"+titles(media, root)+"\n")
    page = root/"index.html"
    html = page.read_text(encoding="utf-8")
    title = "Motion Director · 在线放映室"
    intro = "看《逐风》《洄游》《声迹》，逐镜查看导演手记，试排你的片名。Watch 14 projects and explore the motion library."
    cover = media["films"][0]["versions"][0]["poster"]
    head = f"""<title>{title}</title>
  <meta name="description" content="{intro}">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{intro}">
  <meta property="og:image" content="https://shancun-c.github.io/motion-director/{cover}">
  <link rel="icon" href="mark.svg" type="image/svg+xml">"""
    html = html.replace("<title>Motion Director</title>", head)
    for name in ("gallery.css", "program.js", "player.js", "typography.js", "site.js"):
        version = hashlib.sha256((root/name).read_bytes()).hexdigest()[:12]
        html = html.replace(f'"{name}"', f'"{name}?v={version}"')
    fallback = " · ".join(f'<a href="{escape(film["versions"][0]["movie"])}">{escape(film["zh"])}</a>'
                          for film in media["films"])
    html = re.sub(r"<noscript>.*?</noscript>", lambda _: f"<noscript>{fallback}</noscript>", html)
    page.write_text(html, encoding="utf-8")
    logo = re.search(r'<a class="brand".*?(<svg.*?</svg>)', html, re.DOTALL)[1]
    (root/"mark.svg").write_text(logo.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '),
                                 encoding="utf-8")
    (root/".nojekyll").touch()
    size = sum(f.stat().st_size for f in root.rglob("*") if f.is_file())
    if size > 1_000_000_000:
        raise ValueError("Screening exceeds the GitHub Pages site size limit")
    print(f"{size/1e6:.1f} MB in the public site")


def build(archive, dest):
    if dest.exists() or dest.is_symlink():
        raise ValueError("Choose a new output folder")
    dest.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".build-pages-", dir=dest.parent) as temp:
        source, site = Path(temp)/"source", Path(temp)/"site"
        source.mkdir()
        site.mkdir()
        data = extract_media(archive, source)
        movies(data, source, site)
        add_lite_versions(data, source, site)
        web_files(data, source, site)
        site.rename(dest)
    return dest/"index.html"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Official motion-director-screening.zip")
    parser.add_argument("--out", type=Path, required=True, help="New directory for the site")
    args = parser.parse_args()
    print(build(args.archive, args.out))
