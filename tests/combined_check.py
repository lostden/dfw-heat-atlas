"""Run with Python 3 from any directory. No server, browser or downloads needed."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import re
import unittest
from urllib.parse import parse_qs, unquote, urlsplit


DIST = Path(__file__).resolve().parents[1] / "docs"


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = []
        self.feed(path.read_text(encoding="utf-8-sig"))
        self.close()
        self.ids = Counter(a["id"].casefold() for _, a in self.tags if a.get("id"))
        self.links = [urlsplit(a["href"]) for tag, a in self.tags if tag == "a" and a.get("href")]
        self.scripts = [urlsplit(a["src"]).path.removeprefix("./") for tag, a in self.tags
                        if tag == "script" and a.get("src")]

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


class CombinedSite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = {p.name: Page(p) for p in DIST.glob("*.html")}
        cls.home = cls.pages["index.html"]

    def test_local_references(self):
        # Match against actual spellings even on a case-insensitive filesystem.
        files = {p.relative_to(DIST).as_posix() for p in DIST.rglob("*") if p.is_file() and p.stat().st_size}
        for name, page in self.pages.items():
            for _, attrs in page.tags:
                for key in ("href", "src"):
                    if not attrs.get(key):
                        continue
                    ref = urlsplit(attrs[key])
                    if ref.scheme or ref.netloc:
                        continue
                    path = unquote(ref.path).removeprefix("./") or name
                    with self.subTest(page=name, reference=attrs[key]):
                        self.assertIn(path, files)
        for css in DIST.glob("*.css"):
            for path in re.findall(r"""url\(\s*['"]?([^'"\s)]+)""", css.read_text(encoding="utf8"), re.I):
                if not urlsplit(path).scheme:
                    self.assertIn(urlsplit(path).path.removeprefix("./"), files, css.name)

    def test_shared_view(self):
        self.assertEqual([key for key, n in self.home.ids.items() if n > 1], [], "Duplicate IDs on index.html")
        self.assertEqual([a.get("id", "").casefold() for t, a in self.home.tags if t == "canvas"], ["world"])
        scripts = self.home.scripts
        for script in ("shell.js", "data/atlas.js", "data.js", "relief.js", "story.js", "app.js"):
            self.assertEqual(scripts.count(script), 1, script)
        self.assertLess(scripts.index("data/atlas.js"), scripts.index("data.js"))
        self.assertLess(scripts.index("relief.js"), scripts.index("app.js"))

    def test_explorer(self):
        controls = set("layerBtn watchGrowth fly search settingsBtn height names roads help copyLink "
                       "north plus minus pan flat reset dismiss more play allYears year".casefold().split())
        present = {a.get("id", "").casefold() for tag, a in self.home.tags if tag in ("button", "input", "a")}
        self.assertFalse(controls - present, f"Missing map controls: {controls - present}")
        layers = {a["data-layer"].casefold() for _, a in self.home.tags if a.get("data-layer")}
        self.assertLessEqual({"heat", "hard", "built", "change", "growth", "groups"}, layers)

    def test_story(self):
        chapters = {"start", "growth-story", "heat-story"}
        buttons = [a for tag, a in self.home.tags if tag == "button"]
        self.assertLessEqual(chapters | {"storyreader"}, self.home.ids.keys())
        self.assertLessEqual(chapters | {"storyreader"}, {a.get("aria-controls", "").casefold() for a in buttons})
        self.assertLessEqual({"readstory", "backtomap", "advance", "explain"}, {a.get("id", "").casefold() for a in buttons})
        self.assertLessEqual({"heat", "built", "change"}, {a.get("data-explore", "").casefold() for _, a in self.home.tags})
        self.assertTrue(any(link.path.removeprefix("./") == "findings.html" for link in self.home.links))
        legacy = self.pages["story.html"]
        self.assertFalse(any(tag == "canvas" for tag, _ in legacy.tags))
        self.assertTrue(any(link.path.removeprefix("./") == "index.html" and link.fragment == "story" for link in legacy.links),
                        "story.html needs an offline link to index.html")

    def test_research(self):
        findings = self.pages["findings.html"]
        self.assertIn("data/annual.js", findings.scripts)
        queries = [parse_qs(link.query) for link in findings.links if link.path.removeprefix("./") == "index.html"]
        self.assertTrue(any("year" in q for q in queries), "Missing chart-to-map year link")
        self.assertLessEqual({"change", "built"}, {layer for q in queries for layer in q.get("layer", [])})
        methods = self.pages["methods.html"]
        self.assertTrue(any(link.path.removeprefix("./") == "findings.html" for link in methods.links))
        downloads = {urlsplit(a["href"]).path.removeprefix("./") for tag, a in methods.tags
                     if tag == "a" and "download" in a and a.get("href")}
        names = "DFW_decade.pdf annual.csv scenes.csv land.csv local_check.csv places.csv sensitivity.csv summary.json"
        self.assertLessEqual({"data/" + item for item in names.split()}, downloads)


if __name__ == "__main__":
    unittest.main(verbosity=2)
