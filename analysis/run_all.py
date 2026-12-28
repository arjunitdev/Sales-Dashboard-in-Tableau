"""Rebuild everything: clean data, analyst + scientist outputs, and the JSON the dashboard reads.

    pip install -r analysis/requirements.txt
    python analysis/run_all.py
"""
import shutil, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "dashboard" / "public" / "data"
NAME = "sales_clean.csv"

def run(*args):
    print("$", " ".join(map(str, args)))
    subprocess.run([sys.executable, *map(str, args)], check=True)

run(HERE / "build_data.py")
csv = HERE / "output" / NAME
for role in ("analyst", "scientist"):
    run(HERE / role / "analysis.py", csv)
    for f in (HERE / role).glob("*.json"):
        shutil.copy(f, WEB / f"{role}-{f.name}")
print("dashboard data refreshed in", WEB)
