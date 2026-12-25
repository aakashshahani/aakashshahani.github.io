"""Pack PokerSim's engine and bots for the card table on the waterfront: public/station/poker/engine.zip.

Run it again whenever the poker project changes, with that project's own Python (it has the two libraries):

    ../poker/.venv/Scripts/python -B scripts/poker-engine.py [folder of the poker project]

The files are copied as they are. Left out are the server, everything that talks to a language model, and the two
__init__.py files that would load those; Python finds the rest without them. pokerkit and treys (both MIT) are the
versions that the poker project pins, without their tests and with their licences.
"""
import re
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
POKER = Path(sys.argv[1] if len(sys.argv) > 1 else HERE.parent / "poker").resolve()
OUT = HERE / "public" / "station" / "poker" / "engine.zip"
NEEDED = """browser live engine types personas coach commentary memory history stream
agents/policy agents/ranges seats/__init__ seats/base seats/human seats/random_seat seats/scripted
tools/__init__ tools/equity tools/pot_odds""".split()


def main() -> None:
    files = {f"pokersim/{n}.py": (POKER / "pokersim" / f"{n}.py").read_bytes() for n in NEEDED}
    files["pokersim/LICENSE"] = (POKER / "LICENSE").read_bytes()
    pins = dict(re.findall(r'"(pokerkit|treys)==([\d.]+)"', (POKER / "pyproject.toml").read_text(encoding="utf-8")))
    lib = next(p for p in map(Path, sys.path) if (p / "pokerkit").is_dir())
    for name, version in sorted(pins.items()):
        info = lib / f"{name}-{version}.dist-info"
        if not info.is_dir():
            raise SystemExit(f"{name} {version} is not installed here, and that is the version the poker project pins")
        for p in [*(lib / name).rglob("*.py"), *info.rglob("LICENSE*")]:
            if "tests" not in p.parts and p.is_file():
                files[p.relative_to(lib).as_posix()] = p.read_bytes()
    git = lambda *a: subprocess.run(["git", "-C", str(POKER), *a], capture_output=True, text=True, check=True).stdout.strip()
    if git("status", "--porcelain", "--", "pokersim"):
        print("note: the poker project has changes that are not committed")
    versions = ", ".join(f"{k} {v}" for k, v in sorted(pins.items()))
    files["SOURCE.txt"] = f"PokerSim, github.com/aakashshahani/pokersim at {git('rev-parse', 'HEAD')}\n{versions}\n".encode()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(OUT, "w") as z:
        for name in ("pokersim/", "pokersim/agents/"):  # without an __init__.py, a folder has to be named to be found inside a zip
            z.writestr(zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)), b"")
        for name in sorted(files):  # a fixed date, so that the same files make the same zip
            z.writestr(zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)), files[name].replace(b"\r\n", b"\n"), zipfile.ZIP_DEFLATED, 9)
    # does it play with nothing else around?
    check = "import sys; sys.path.insert(0, sys.argv[1]); import pokersim.browser, pokerkit; assert '.zip' in pokerkit.__file__; print(' '.join(m for m in sys.modules if m.startswith('pokersim.')))"
    done = subprocess.run([sys.executable, "-I", "-S", "-B", "-c", check, str(OUT)], capture_output=True, text=True)
    if done.returncode:
        raise SystemExit(done.stderr)
    print(f"{OUT.name}: {len(files)} files, {OUT.stat().st_size / 1000:.0f} kB; loads", done.stdout.strip())


main()
