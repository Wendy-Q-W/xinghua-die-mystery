"""Package the Vite build as both an offline HTML file and a static-host ZIP."""

from base64 import b64encode
from pathlib import Path
import json
import re
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
OUT = ROOT / "release"
MIME_TYPES = {".webp": "image/webp", ".svg": "image/svg+xml"}


def read(relative_path):
    return (DIST / relative_path).read_text(encoding="utf-8")


def image_data(path):
    mime = MIME_TYPES[path.suffix]
    encoded = b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def replace_once(source, pattern, replacement):
    result, count = re.subn(pattern, replacement, source)
    if count != 1:
        raise ValueError(f"Expected one match (found {count}): {pattern}")
    return result


def main():
    OUT.mkdir(exist_ok=True)
    html = read("index.html")
    html = replace_once(html, r'<script type="module" crossorigin src="\./(assets/[^"<>]+\.js)"></script>',
                        lambda match: f'<script type="module">\n{read(match[1]).replace("</script", "<\\/script")}\n</script>')
    html = replace_once(html, r'<link rel="stylesheet" crossorigin href="\./(assets/[^"<>]+\.css)">',
                        lambda match: f"<style>\n{read(match[1])}\n</style>")
    html = replace_once(html, r'href="\./favicon\.svg"',
                        lambda _: f'href="{image_data(DIST / "favicon.svg")}"')
    icons = read("assets/ui/icons.svg").strip().removeprefix('<svg xmlns="http://www.w3.org/2000/svg">').removesuffix("</svg>")
    images = {path.relative_to(DIST).as_posix(): image_data(path)
              for path in sorted((DIST / "assets").rglob("*"))
              if path.is_file() and path.suffix in MIME_TYPES and path.name != "icons.svg"}
    data = json.dumps({"images": images, "intro": json.loads(read("assets/content/intro.json"))}, ensure_ascii=False)
    html = replace_once(html, "</body>", lambda _: (
        f'<svg id="embedded-game-icons" aria-hidden="true" width="0" height="0" style="position:absolute">{icons}</svg>\n'
        f'<script id="embedded-game-assets" type="application/json">{data.replace("<", "\\u003c")}</script>\n'
        "</body>"))

    offline = OUT / "index.html"
    offline.write_text(html, encoding="utf-8")
    with ZipFile(OUT / "xinghuadie-offline.zip", "w", ZIP_DEFLATED) as archive:
        archive.write(offline, "index.html")
        archive.write(ROOT / "docs/PLAY_README.txt", "PLAY_README.txt")
        for notice in ("LICENSE", "ASSET_LICENSE.md", "CREDITS.md", "ASSET_MANIFEST.json"):
            archive.write(ROOT / notice, notice)
    with ZipFile(OUT / "xinghuadie-web.zip", "w", ZIP_DEFLATED) as archive:
        for path in sorted(DIST.rglob("*")):
            if path.is_file() and not path.name.startswith("."):
                archive.write(path, path.relative_to(DIST).as_posix())
        for notice in ("LICENSE", "ASSET_LICENSE.md", "CREDITS.md", "ASSET_MANIFEST.json"):
            archive.write(ROOT / notice, notice)
    print(f"Packaged {len(images)} embedded images, {offline.stat().st_size} bytes of offline HTML")


if __name__ == "__main__":
    main()
