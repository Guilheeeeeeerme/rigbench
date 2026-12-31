import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CANONICAL = [
    ROOT / "README.md",
    ROOT / "AGENTS.md",
    ROOT / "server" / "README.md",
    ROOT / "docs" / "README.md",
    ROOT / "docs" / "current" / "README.md",
    ROOT / "docs" / "current" / "show-setup.md",
    ROOT / "docs" / "current" / "connection-resume.md",
    ROOT / "docs" / "current" / "capability-matrix.md",
]


class CanonicalDocsTests(unittest.TestCase):
    def test_canonical_docs_use_gflab_and_drop_ferredemo_hosts(self):
        origin_files = [
            ROOT / "README.md",
            ROOT / "AGENTS.md",
            ROOT / "server" / "README.md",
            ROOT / "docs" / "current" / "show-setup.md",
            ROOT / "docs" / "current" / "connection-resume.md",
        ]
        for path in CANONICAL:
            text = path.read_text(encoding="utf-8")
            self.assertNotIn(".ferredemo.dev", text, path.name)
        for path in origin_files:
            text = path.read_text(encoding="utf-8")
            self.assertIn("rigbench.gflab.dev", text, path.name)

    def test_server_readme_names_caddy(self):
        text = (ROOT / "server" / "README.md").read_text(encoding="utf-8")
        self.assertIn("Caddy", text)
        self.assertIn("https://rigbench.gflab.dev", text)

    def test_historical_hostinger_plan_is_not_live_origin(self):
        text = (
            ROOT / "docs" / "superpowers" / "plans" / "2026-12-26-gr55-som-instrumento-ai.md"
        ).read_text(encoding="utf-8")
        self.assertIn("not the live origin", text.lower())
        self.assertIn("rigbench.gflab.dev", text)

    def test_historical_hostinger_spec_body_is_retired(self):
        text = (
            ROOT / "docs" / "superpowers" / "specs" / "2026-12-26-gr55-som-instrumento-ai-design.md"
        ).read_text(encoding="utf-8")
        self.assertIn("retired", text.lower())
        self.assertIn("rigbench.gflab.dev", text)
        self.assertIn("historical", text.lower())


if __name__ == "__main__":
    unittest.main()
