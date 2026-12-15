"""Check the shipped reading routes without networking or executing documentation."""
import re
from pathlib import Path
import unittest
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT/"skills/motion-director"
INLINE = re.compile(r"\]\((?:<([^>]+)>|([^\s)]+))(?:\s+\"[^\"]*\")?\)")


def reading_lines(path):
    fenced = False
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.lstrip().startswith(("\x60\x60\x60","~~~")):
            fenced = not fenced
        elif not fenced:
            yield line
    if fenced:
        raise AssertionError(f"Open code block in {path}")


def headings(path):
    seen = set()
    for line in reading_lines(path):
        if not re.match(r"^#{1,6} ",line):
            continue
        base = re.sub(r"[^\w -]","",line.lstrip("# ").lower().rstrip()).replace(" ","-")
        name = base
        count = 1
        while name in seen:
            name = f"{base}-{count}"
            count += 1
        seen.add(name)
    return seen


def links(page):
    for line in reading_lines(page):
        for match in INLINE.finditer(line):
            link = urlsplit(match[1] or match[2])
            if link.scheme in ("http","https"):
                continue
            if link.scheme or link.netloc or link.path.startswith("/"):
                raise AssertionError(f"Machine-specific link in {page}: {link}")
            target = (page.parent/unquote(link.path)).resolve() if link.path else page
            yield target, unquote(link.fragment)


class DocsTests(unittest.TestCase):
    def test_local_links_and_sections(self):
        pages = list(ROOT.glob("*.md"))
        for folder in (ROOT/"docs",ROOT/"examples",SKILL/"references"):
            pages.extend(folder.rglob("*.md"))
        pages.append(SKILL/"SKILL.md")
        for page in pages:
            boundary = SKILL if page.is_relative_to(SKILL) else ROOT
            for target, fragment in links(page):
                with self.subTest(page=page.relative_to(ROOT),target=target,fragment=fragment):
                    self.assertTrue(target.is_relative_to(boundary))
                    self.assertTrue(target.exists())
                    if fragment and target.suffix.lower()==".md":
                        self.assertIn(fragment,headings(target))

    def test_front_doors_cover_the_same_productions_and_guides(self):
        chinese, english = ({p for p,_ in links(ROOT/name) if p.is_relative_to(ROOT/"examples")
                             or p.is_relative_to(SKILL)} for name in ("README.md","README.en.md"))
        self.assertEqual(chinese,english)
        self.assertEqual({p for p in chinese if p.is_relative_to(ROOT/"examples")},
                         set((ROOT/"examples").glob("*/README.md")))

    def test_all_installed_guides_can_be_discovered(self):
        pending = [SKILL/"SKILL.md"]
        seen = set()
        while pending:
            page = pending.pop()
            if page in seen:
                continue
            seen.add(page)
            pending.extend(p for p,_ in links(page) if p.suffix==".md")
        self.assertEqual(set((SKILL/"references").glob("*.md"))-seen,set())
