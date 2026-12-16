"""Distributions are built from an identified commit with a deliberate file set."""
import hashlib
from io import BytesIO
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"tools"))
import package_release as pack


class PackageTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.stamp = (2026,1,1,0,0,0)

    def test_paths(self):
        for invalid in ("docs/../other.py","/file.py","./file.py","tests//read.py",
                        "tools/config.env",".git/config","tests/.private.py","tests/__pycache__/a.py",
                        "examples/.gitattributes","docs/.gitattributes/local.py",
                        "tools/user.zip","examples/node_modules/file.js","docs/client.mp4","work/plan.json",
                        "docs/trace.png","tests/drive:letter.js","tools/source\\tests.py","docs/local.ttf",
                        "skills/another/SKILL.md", "docs/trace.webp", "examples/homeward/type/other.ttf",
                        "skills/motion-director/assets/typebook/faces/brand.woff2","docs/trace\n.md"):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                pack.source_path(invalid)
        for valid in (*pack.FIXTURES, *pack.TOP, "examples/night-post/night-post.ttf","docs/screening.jpg",
                      "skills/motion-director/SKILL.md","tools/package_release.py"):
            pack.source_path(valid)

    def test_memory_and_disk_inputs_match_on_reread(self):
        video = self.root/"test.mp4"
        video.write_bytes((b"media"*300000)+b"\x00")
        files = {"clips/movie.mp4":video, "README.md":"本地".encode()}
        meta = pack.bundle(self.root,"viewing",files,self.stamp)
        self.assertEqual(meta["files"],2)
        target = self.root/meta["name"]
        self.assertEqual(meta["bytes"],target.stat().st_size)
        self.assertEqual(meta["sha256"],hashlib.sha256(target.read_bytes()).hexdigest())
        with ZipFile(target) as archive:
            self.assertEqual(archive.namelist(),["viewing/README.md","viewing/clips/movie.mp4"])
            self.assertEqual(archive.read("viewing/clips/movie.mp4"),video.read_bytes())
        folder = self.root/"second"
        folder.mkdir()
        self.assertEqual(pack.bundle(folder,"viewing",dict(reversed(list(files.items()))),self.stamp),meta)

    def test_case_collisions_and_overwrites(self):
        with self.assertRaisesRegex(ValueError,"Duplicate"):
            pack.bundle(self.root,"other",{"a":b"","A":b""},self.stamp)
        with self.assertRaisesRegex(ValueError,"new output"):
            pack.build(self.root)
        with self.assertRaisesRegex(ValueError,"--collection"):
            pack.build(self.root/"missing",with_notes=True)

    def test_only_regular_and_unmodified_blobs(self):
        fake = {p:b"source" for p in [*pack.TOP,*(pack.SKILL+s for s in pack.REQUIRED)]}
        rows = b"".join(b"100644 blob "+hashlib.sha1(b"blob 6\0source").hexdigest().encode()+
                        b"\t"+name.encode()+b"\0" for name in fake)

        def archive(items):
            data = BytesIO()
            with ZipFile(data,"w") as out:
                for name,value in items.items():
                    out.writestr(name,value)
            return data.getvalue()

        with patch.object(pack,"git",side_effect=[rows,archive(fake)]):
            source, skill = pack.snapshot("v")
        self.assertEqual(source,fake)
        self.assertEqual(set(skill),pack.REQUIRED)
        for mode in (b"120000",b"160000",b"100755"):
            with patch.object(pack,"git",return_value=rows.replace(b"100644",mode,1)), \
                    self.assertRaisesRegex(ValueError,"file type"):
                pack.snapshot("v")
        for changed in ({**fake,"LICENSE":b"changed"}, {**fake,"personal.env":b"private"},
                        {k:v for k,v in fake.items() if k!="README.md"}):
            with patch.object(pack,"git",side_effect=[rows,archive(changed)]),self.assertRaises(ValueError):
                pack.snapshot("v")

    def test_bilingual_handoff_shows_only_the_built_zips(self):
        template = (pack.ROOT/"tools/downloads.html").read_text(encoding="utf-8")
        names = ("motion-director.zip", "motion-director-source.zip", "motion-director-screening.zip")
        for count in (2, 3):
            packages = [dict(name=name, bytes=12131+i*1048576, files=i+1, sha256=str(i)*64)
                        for i, name in enumerate(names[:count])]
            report = dict(commit="e"*40, packages=packages)
            pages = pack.downloads.pages(report, template)
            self.assertEqual(set(pages), {"index.html", "index.en.html"})
            for name, html in pages.items():
                other = "index.html" if name=="index.en.html" else "index.en.html"
                self.assertIn(f'href="{other}"', html)
                self.assertEqual(html.count("<article>"), count)
                self.assertIn(report["commit"], html)
                self.assertIn("$motion-director", html)
                self.assertIn('href="SHA256SUMS"', html)
                self.assertIn('href="build.json"', html)
                self.assertNotIn("<script", html)
                self.assertNotIn("https://", html)
                for item in packages:
                    self.assertIn(f'download href="{item["name"]}"', html)
                    self.assertIn(item["sha256"], html)
                if count == 2:
                    self.assertNotIn("motion-director-screening", html)
            self.assertIn("安装与下载", pages["index.html"])
            self.assertIn("Downloads", pages["index.en.html"])

    def test_bad_download_metadata_never_becomes_html(self):
        rows = [dict(name=name, files=10, bytes=500, sha256="a"*64)
                for name in ("motion-director.zip", "motion-director-source.zip")]
        for patch in (dict(name='../film.zip'), dict(name='"><img src=x>'), dict(bytes=True),
                      dict(files=0), dict(sha256="g"*64), dict(sha256="a"*63)):
            report = dict(commit="a"*40, packages=[{**rows[0], **patch}, rows[1]])
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                pack.downloads.pages(report, "")
        for commit in ("<script>", "a"*38, "x"*40):
            with self.subTest(commit=commit), self.assertRaises(ValueError):
                pack.downloads.pages(dict(commit=commit, packages=rows), "")

    def test_build_index_uses_committed_template_and_verified_archives(self):
        fixture = {"tools/downloads.html":b"tracked $lang $packages $commit"}
        out = self.root/"edition"
        with patch.object(pack, "git", side_effect=[b"a"*40,b"1767225600"]), \
                patch.object(pack, "snapshot", return_value=(fixture, {"SKILL.md":b"demo"})):
            report = pack.build(out)
        self.assertEqual(len(report["packages"]), 2)
        for name, label in (("index.html","zh-Hans"), ("index.en.html","en")):
            content = (out/name).read_text(encoding="utf-8")
            self.assertTrue(content.startswith(f"tracked {label} "))
            for row in report["packages"]:
                self.assertIn(pack.digest(out/row["name"]), content)
        self.assertTrue((out/"build.json").is_file())
        self.assertTrue((out/"SHA256SUMS").is_file())
