"""Build the pinned desktop editor outside the portal's public files."""

import hashlib
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

REV = "0732f44c19febc00709c35403a86156bef369433"
ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / "scratch/matcher"
PY = WORK / ("venv/Scripts/python.exe" if os.name == "nt" else "venv/bin/python")
NPM = "npm.cmd" if os.name == "nt" else "npm"
EXPECTED = "5d7042936d616afbec74b264d2be9738a3fdf69abec70c00e347d546c49778f1"
# The upstream tests reference these two fixtures outside apps/. The Markdown
# is read by the writing parity test as text. It is never registered as a skill.
FIXTURES = {
    "scripts/check_locale_parity.py": "8c5819a92486e6762b463773bc50200b98e0025d52b015d6fbf9281a6024a820",
    ".claude/skills/resume-matcher/SKILL.md": "bc28c33a785a4b2dc8314a2cf8b4d2ddedfc14da6e254657f1cd8ef444a12c93",
}


def matches(base: Path) -> bool:
    return (
        (base / "apps").is_dir()
        and digest(base / "apps") == EXPECTED
        and all(
            (base / name).is_file()
            and hashlib.sha256(
                (base / name).read_bytes().replace(b"\r\n", b"\n")
            ).hexdigest()
            == expected
            for name, expected in FIXTURES.items()
        )
    )


def digest(src: Path) -> str:
    h = hashlib.sha256()
    for f in sorted(
        (p for p in src.rglob("*") if p.is_file() and "__pycache__" not in p.parts),
        key=lambda p: p.relative_to(src).as_posix(),
    ):
        h.update(f.relative_to(src).as_posix().encode() + b"\0")
        h.update(hashlib.sha256(f.read_bytes()).digest())
    return h.hexdigest()


def source() -> Path:
    base = WORK / "verified" / f"Resume-Matcher-{REV}"
    if matches(base):
        return base / "apps"
    with tempfile.TemporaryFile() as f, tempfile.TemporaryDirectory(dir=WORK) as tmp:
        with urllib.request.urlopen(
            f"https://codeload.github.com/srbhr/Resume-Matcher/tar.gz/{REV}", timeout=90
        ) as r:
            shutil.copyfileobj(r, f)
        f.seek(0)
        with tarfile.open(fileobj=f) as tar:
            tar.extractall(
                tmp,
                members=[
                    m
                    for m in tar
                    if m.isfile()
                    and m.name.startswith(base.name + "/")
                    and (
                        m.name.startswith(base.name + "/apps/")
                        or m.name.split("/", 1)[1] in FIXTURES
                    )
                ],
                filter="data",
            )
        clean = Path(tmp) / base.name / "apps"
        if not matches(clean.parent):
            raise RuntimeError(
                "Downloaded source does not match the reviewed revision."
            )
        base.mkdir(parents=True, exist_ok=True)
        if (base / "apps").exists():
            # Keep any modified source cache for inspection. Never install it.
            (base / "apps").rename(base / f"previous-{os.urandom(6).hex()}")
        clean.rename(base / "apps")
        for name in FIXTURES:
            (base / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(clean.parent / name, base / name)
    return base / "apps"


def prepare(src: Path) -> None:
    for name in FIXTURES:
        (WORK / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src.parent / name, WORK / name)
    ui = WORK / "apps/frontend"
    api = WORK / "apps/backend"
    for dest in (ui, api):
        shutil.copytree(
            src / dest.name,
            dest,
            dirs_exist_ok=True,
            ignore=shutil.ignore_patterns("__pycache__"),
        )
    # Serve the authenticated API only through the local gateway.
    conf = ui / "next.config.ts"
    raw = conf.read_text(encoding="utf8").replace(
        "  output: 'standalone',", "  images: { unoptimized: true },"
    )
    raw = raw.replace("  turbopack: {", "  turbopack: {\n    root: process.cwd(),")
    conf.write_text(
        raw.replace("http://127.0.0.1:8000", "http://127.0.0.1:1"),
        encoding="utf8",
        newline="\n",
    )
    # Use bundled Noto faces & system fonts so builds don't contact Google.
    layout = ui / "app/layout.tsx"
    raw = layout.read_text(encoding="utf8")
    raw = (
        raw[: raw.index("import {\n")]
        + raw[raw.index("import { THEME_COLOR") : raw.index("const spaceGrotesk")]
        + raw[raw.index("export const metadata") :]
    )
    raw = (
        raw[: raw.index("<body")]
        + '<body className="antialiased bg-ground text-ink-soft min-h-full">'
        + raw[raw.index("\n        {children}") :]
    )
    layout.write_text(raw, encoding="utf8", newline="\n")
    with (ui / "app/(default)/css/globals.css").open("a", encoding="utf8") as css:
        css.write(
            '\n:root {--font-space-grotesk:"Noto Sans",sans-serif;--font-lato:Lato,"Noto Sans",sans-serif;--font-raleway:Raleway,"Noto Sans",sans-serif;--font-noto-sans-sc:"Microsoft YaHei",sans-serif;--font-noto-sans-jp:"Yu Gothic",sans-serif;--font-noto-sans-kr:"Malgun Gothic",sans-serif}\n'
            # Keep the keyboard highlight distinct from the selected item.
            '[data-slot="select-item"][data-highlighted] {background: #000; color: #fff}\n'
            '[data-slot="select-item"][data-selected]:not([data-highlighted]) {background: #e5e5e0; color: #000}\n'
        )
    # Tailoring alone is not evidence of a submission. Only a student moves a card to Applied.
    for module in ("services/tailoring.py", "mcp_server/tools/_shared.py"):
        path = api / "app" / module
        body = path.read_text(encoding="utf8")
        assert body.count('status="applied"') == 1
        path.write_text(
            body.replace('status="applied"', 'status="saved"').replace(
                "an ``applied`` card", "a ``saved`` card"
            ),
            encoding="utf8",
        )
    # Print also needs a credential. The renderer already blocks off-origin requests.
    pdf = api / "app/pdf.py"
    body = pdf.read_text(encoding="utf8")
    assert body.count("browser.new_page()") == 1
    pdf.write_text(
        body.replace(
            "browser.new_page()",
            'browser.new_page(**({"extra_http_headers": {"x-inceptron-print": os.environ["MATCHER_PRINT"]}} if os.environ.get("MATCHER_PRINT") else {}))',
        ),
        encoding="utf8",
    )
    if os.name == "nt":
        # The Windows event loop opens its internal socket pair on creation.
        # Initialize it before installing the SDK probe's network prohibition.
        probe = api / "tests/integration/_temperature_request_probe.py"
        body = probe.read_text(encoding="utf8").replace(
            "sys.addaudithook(_block_external_io)",
            "runner = asyncio.Runner()\nrunner.get_loop()\nsys.addaudithook(_block_external_io)",
        )
        probe.write_text(
            body.replace(
                "asyncio.run(_main())", "with runner:\n        runner.run(_main())"
            ),
            encoding="utf8",
        )


def main() -> None:
    if sys.version_info < (3, 14):
        raise SystemExit("Python 3.14 is required.")
    WORK.mkdir(parents=True, exist_ok=True)
    prepare(source())
    if "--prepare-only" in sys.argv:
        return
    subprocess.run([sys.executable, "-m", "venv", str(WORK / "venv")], check=True)
    subprocess.run(
        [
            str(PY),
            "-m",
            "pip",
            "install",
            "--require-hashes",
            "-r",
            "requirements-lock.txt",
        ],
        cwd=WORK / "apps/backend",
        check=True,
    )
    subprocess.run([str(PY), "-m", "playwright", "install", "chromium"], check=True)
    subprocess.run(
        [NPM, "ci", "--ignore-scripts", "--no-audit", "--no-fund"],
        cwd=WORK / "apps/frontend",
        check=True,
    )
    subprocess.run(
        [NPM, "run", "build"],
        cwd=WORK / "apps/frontend",
        check=True,
        env={
            **os.environ,
            "NEXT_TELEMETRY_DISABLED": "1",
            "BACKEND_ORIGIN": "http://127.0.0.1:1",
        },
    )


if __name__ == "__main__":
    main()
