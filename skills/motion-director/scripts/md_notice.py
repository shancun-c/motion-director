"""Attach the toolkit notice to local code copies, separately from user and vendor rights."""
from pathlib import Path

LICENSE = Path(__file__).resolve().parents[1] / "LICENSE"
NOTICE = "LICENSE-motion-director.txt"


def include_notice(folder):
    with (folder / NOTICE).open("xb") as output:
        output.write(LICENSE.read_bytes())
