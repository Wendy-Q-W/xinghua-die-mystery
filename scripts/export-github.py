"""Export a clean GitHub-ready source tree without local history or caches."""
from pathlib import Path, PurePosixPath
from hashlib import sha256
from zipfile import ZipFile, ZIP_DEFLATED
import json
import re
import shutil

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "github-upload"
TARGET = OUT / "xinghuadie"
ARCHIVE = OUT / "xinghuadie-github.zip"
ROOT_FILES = [
    "README.md", "LICENSE", "ASSET_LICENSE.md", "CREDITS.md", "CONTRIBUTING.md",
    "ASSET_MANIFEST.json", "package.json", "pnpm-lock.yaml", "index.html",
    "tsconfig.json", "vite.config.ts", "vitest.config.ts", "playwright.config.ts",
    ".gitignore", ".gitattributes", ".npmrc",
]
TREES = ["src", "public", ".github", "tests/unit", "tests/e2e", "tests/fixtures",
         "docs/design", "docs/art/mirror-sources", "docs/art/portrait-sources",
         "docs/art/portraits-v2", "docs/art/source-samples", "docs/art/source-uploads",
         "release/media"]
EXTRAS = [
    "scripts/check.mjs", "scripts/package-demo.py", "scripts/test-offline.mjs",
    "scripts/check-portraits.mjs", "scripts/export-github.py", "scripts/pnpm.ps1",
    "docs/PLAY_README.txt", "docs/GITHUB_UPLOAD.md", "docs/art/RAIN_EDITION.md",
    "XingHuaDie_MVP_Design_Package/PUZZLE_DATA.json",
    "release/index.html", "release/xinghuadie-offline.zip", "release/xinghuadie-web.zip",
]
BLOCKED = {".git", "node_modules", ".tools", ".pnpm-store", "dist",
           "test-results", "playwright-report", "__pycache__", "github-upload"}
TEXT = {".ts", ".mjs", ".py", ".ps1", ".json", ".md", ".yml", ".yaml", ".html", ".css"}
SECRET = re.compile(r"(?:github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|sk-proj-[A-Za-z0-9_-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)")
LOCAL = re.compile(r"(?:[A-Za-z]:[/\\](?:Users|2-Competition Area)[/\\]|/Users/|/home/[^/]+/)", re.I)

def candidates():
    paths = {ROOT / f for f in ROOT_FILES + EXTRAS}
    for directory in TREES:
        paths.update(p for p in (ROOT / directory).rglob("*") if p.is_file())
    return sorted(p for p in paths if p.name not in {".gitkeep", "Thumbs.db", ".DS_Store"})

def main():
    files = candidates()
    assert TARGET.resolve().is_relative_to(ROOT.resolve()) and TARGET.name == "xinghuadie"
    if TARGET.exists():
        raise SystemExit("Export exists. Rename github-upload/xinghuadie to retain it, then export again.")
    for p in files:
        assert p.is_file(), f"Missing required file: {p.relative_to(ROOT)}"
        relative = p.relative_to(ROOT)
        assert not set(relative.parts) & BLOCKED, relative
        assert not p.is_symlink(), relative
        assert p.stat().st_size < 95 * 1024 * 1024, f"Oversized GitHub file: {relative}"
        if p.suffix in TEXT:
            text = p.read_text(encoding="utf-8-sig")
            assert not SECRET.search(text), f"Possible credential: {relative}"
            if p.name != "export-github.py":
                assert not LOCAL.search(text), f"Local machine path: {relative}"
    # Validate before creating the export, avoiding a partial package on failure.
    TARGET.mkdir(parents=True)
    for p in files:
        to = TARGET / p.relative_to(ROOT)
        to.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(p, to)
    records = [{"path": p.relative_to(ROOT).as_posix(), "bytes": p.stat().st_size,
                "sha256": sha256(p.read_bytes()).hexdigest()} for p in files]
    (OUT / "EXPORT_MANIFEST.json").write_text(
        json.dumps({"files": records, "count": len(records)}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8")
    with ZipFile(ARCHIVE, "w", ZIP_DEFLATED) as z:
        for p in files:
            relative = p.relative_to(ROOT).as_posix()
            z.write(TARGET / relative, "xinghuadie/" + relative)
    with ZipFile(ARCHIVE) as z:
        assert z.testzip() is None
        assert len(z.namelist()) == len(records)
        assert all(not PurePosixPath(n).is_absolute() and ".." not in PurePosixPath(n).parts for n in z.namelist())
    print(f"Exported {len(records)} files to {TARGET.relative_to(ROOT)}")
    print(f"ZIP: {ARCHIVE.relative_to(ROOT)} ({ARCHIVE.stat().st_size:,} bytes)")
    print("No Git history, dependency directories, machine paths or matching credential patterns.")

if __name__ == "__main__":
    main()
