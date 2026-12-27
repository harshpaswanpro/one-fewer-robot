import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from fleet import model  # noqa: E402

CFG = model.load()


def test_a_job_takes_about_fourteen_minutes():
    j = model.calm_job(CFG)
    assert 12 < j < 16


def test_the_work_alone_would_need_about_four_robots():
    """Throughput is not what decides the fleet, and the model should show that."""
    jobs = CFG["callsHour"] * CFG["shiftMin"] / 60
    need = jobs * model.calm_job(CFG) / CFG["shiftMin"]
    assert 3 < need < 5


def test_more_robots_never_make_the_wait_worse():
    last = -1
    for f in CFG["fleets"]:
        on = model.run_calm("topUp", f, CFG)["on"]
        assert on >= last - 1e-9
        last = on


def test_topping_up_needs_the_smallest_fleet():
    rows = {r["plan"]: r for r in model.table(CFG)}
    assert rows["topUp"]["fleet"] < rows["shiftEnd"]["fleet"]
    assert rows["shiftEnd"]["fleet"] < rows["low"]["fleet"]
    assert model.best(CFG)["plan"] == "topUp"


def test_every_rule_that_is_chosen_actually_hits_the_target():
    for r in model.table(CFG):
        assert r["on"] >= CFG["wantOn"]


def test_topping_up_costs_many_more_dock_cycles():
    """The saving is real and so is the price: the connectors see far more use."""
    rows = {r["plan"]: r for r in model.table(CFG)}
    assert rows["topUp"]["charges"] > rows["low"]["charges"] * 3


def test_runs_are_repeatable():
    assert model.run("topUp", 8, CFG, seed=4) == model.run("topUp", 8, CFG, seed=4)


def test_a_small_fleet_cannot_be_rescued_by_charging_rules():
    for k in CFG["plans"]:
        assert model.average(k, 5, CFG)["on"] < .5


def test_the_grid_covers_every_fleet_size():
    g = model.grid(CFG)
    for k in CFG["plans"]:
        assert [r["fleet"] for r in g[k]] == CFG["fleets"]
