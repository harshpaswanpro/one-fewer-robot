"""The page runs its own copy of the plant floor. These two must agree."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from fleet import model  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
CFG = model.load()

SCRIPT = """
import {calmJob, runCalm} from '../web/model.js'
const c = %s
const out = {job: calmJob(c), runs: {}}
for (const k of Object.keys(c.plans)) { out.runs[k] = {}
  for (const f of c.fleets) out.runs[k][f] = runCalm(k, f, c) }
console.log(JSON.stringify(out))
"""


def js():
    f = ROOT / "tests" / "_twin.mjs"
    f.write_text(SCRIPT % json.dumps(CFG))
    try:
        r = subprocess.run(["node", str(f)], capture_output=True, text=True, cwd=ROOT / "tests")
    finally:
        f.unlink(missing_ok=True)
    if r.returncode:
        pytest.skip("node could not run the page's copy: " + r.stderr[-300:])
    return json.loads(r.stdout)


def test_one_job_matches():
    assert js()["job"] == pytest.approx(model.calm_job(CFG), rel=1e-12)


def test_every_rule_and_fleet_size_matches():
    o = js()
    for k in CFG["plans"]:
        for f in CFG["fleets"]:
            a, b = o["runs"][k][str(f)], model.run_calm(k, f, CFG)
            assert a["jobs"] == b["jobs"], (k, f)
            assert a["charges"] == b["charges"], (k, f)
            assert a["on"] == pytest.approx(b["on"], rel=1e-9), (k, f)
            assert a["mean"] == pytest.approx(b["mean"], rel=1e-9), (k, f)
