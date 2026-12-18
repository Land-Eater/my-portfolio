"""Check local static-site references after moving files or updating content."""
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
errors = []
checked = 0


def check_reference(source, reference, base=None):
    global checked
    if not reference or reference.startswith("#") or "【" in reference:
        return
    url = urlsplit(reference)
    if url.scheme or url.netloc or not url.path:
        return
    relative = unquote(url.path)
    destination = (ROOT / relative.lstrip("/")) if relative.startswith("/") else (
        (base or source.parent) / relative
    )
    checked += 1
    if not destination.exists():
        errors.append(f"{source.relative_to(ROOT)}: {reference}")


class AssetParser(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.source = source

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        for key in ("src", "href"):
            check_reference(self.source, attributes.get(key))


for source in [*ROOT.glob("*.html"), *ROOT.glob("legacy/*.html")]:
    AssetParser(source).feed(source.read_text())

for folder in ("styles", "review", "legacy"):
    for source in (ROOT / folder).rglob("*.css"):
        for match in re.finditer(r"url\(\s*['\"]?([^)'\"\s]+)", source.read_text()):
            check_reference(source, match[1])

for folder in ("js", "review"):
    for source in (ROOT / folder).rglob("*.js"):
        text = source.read_text()
        for match in re.finditer(r"(?:\bfrom\s*|\bimport\s*)['\"]([^'\"]+)['\"]", text):
            check_reference(source, match[1])
        # fetch('data/...') is relative to the root HTML document, not the JS file.
        for match in re.finditer(r"['\"](data/[^'\"]+\.(?:json|md))['\"]", text):
            check_reference(source, match[1], ROOT)

works_path = ROOT / "data/works.json"
works = json.loads(works_path.read_text())
ids = set()
for work in works:
    if work["id"] in ids:
        errors.append(f"data/works.json: duplicate work ID {work['id']}")
    ids.add(work["id"])
    check_reference(works_path, work["detailUrl"], ROOT)
    check_reference(works_path, work["image"]["src"], ROOT)

profile_path = ROOT / "data/profile.json"
check_reference(profile_path, json.loads(profile_path.read_text())["portrait"]["src"], ROOT)

for source in (ROOT / "data").glob("*.md"):
    # Do not mistake code sample contents for Markdown image / link references.
    prose = re.sub(r"^```.*?^```\s*$", "", source.read_text(), flags=re.M | re.S)
    for match in re.finditer(r"!?\[[^\]]*\]\(([^)\s]+)\)", prose):
        check_reference(source, match[1])

if errors:
    print("Missing or invalid local references:")
    print("\n".join(errors))
    sys.exit(1)
print(f"Checked {checked} local references and {len(works)} Works entries: OK")
