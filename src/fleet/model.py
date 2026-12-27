"""A plant floor, a queue of jobs, and robots that have to stop and charge.

The fleet size looks like a question about how much work there is. It is really a
question about when the robots charge, because a robot on a dock is not a robot.

Textbook arithmetic. Every number in config.yml is made up.
"""
import heapq
import math
import random
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]


def load(path=None):
    p = Path(path) if path else ROOT / "config.yml"
    return yaml.safe_load(p.read_text())


def job_minutes(cfg, rng):
    """How long one job holds a robot: go to it, hook on, haul it, drop it."""
    j = lambda m: max(10.0, m * (1 + cfg["spread"] * rng.gauss(0, 1)))
    return (j(cfg["legM"]) + j(cfg["haulM"])) / cfg["speed"] + cfg["pickMin"] + cfg["dropMin"]


def arrivals(cfg, rng):
    """When the jobs land in one shift. Two hours of the shift carry a third of them."""
    n = max(1, int(round(cfg["callsHour"] * cfg["shiftMin"] / 60.0)))
    out = []
    rush = int(round(n * cfg["rushPart"]))
    for _ in range(rush):
        out.append(rng.uniform(60, 180))                 # the morning push
    for _ in range(n - rush):
        out.append(rng.uniform(0, cfg["shiftMin"]))
    out.sort()
    return out


def shift(plan, fleet, cfg, rng, start=None):
    """One shift. Returns the waits, and the battery each robot ends on."""
    bat = start if start is not None else [cfg["battMin"] * cfg["topPct"]] * fleet
    free = [0.0] * fleet          # when each robot is next free
    dock = []                     # when each busy dock frees up
    charged = 0
    waits = []
    q = arrivals(cfg, rng)

    for t in q:
        # anyone who was charging and is done comes back
        ready = [(free[i], i) for i in range(fleet)]
        heapq.heapify(ready)
        when, who = heapq.heappop(ready)
        hold = job_minutes(cfg, rng)
        # a robot that cannot finish the job has to charge first
        if bat[who] < hold:
            dock[:] = [d for d in dock if d > t]
            if len(dock) >= cfg["docks"]:
                when = max(when, min(dock))
            need = (cfg["battMin"] * cfg["topPct"] - bat[who]) / cfg["chargeRate"]
            when = max(when, t) + need
            dock.append(when)
            bat[who] = cfg["battMin"] * cfg["topPct"]
            charged += 1
        wait = max(0.0, when - t)
        waits.append(wait)
        begin = max(when, t)
        free[who] = begin + hold
        bat[who] -= hold

        # the rules differ only in what a robot does with an empty stretch
        if plan == "topUp":
            for i in range(fleet):
                gap = t - free[i]
                if gap >= cfg["idleWait"] and bat[i] < cfg["battMin"] * cfg["topPct"]:
                    dock[:] = [d for d in dock if d > t]
                    if len(dock) >= cfg["docks"]:
                        continue
                    put = min(gap, cfg["battMin"] * cfg["topPct"] - bat[i]) / 1.0
                    mins = min(gap, max(cfg["topUpMin"], put / cfg["chargeRate"]))
                    bat[i] = min(cfg["battMin"] * cfg["topPct"], bat[i] + mins * cfg["chargeRate"])
                    free[i] = t
                    dock.append(t + mins)
                    charged += 1
        elif plan == "low":
            for i in range(fleet):
                if free[i] <= t and bat[i] <= cfg["battMin"] * cfg["lowPct"]:
                    dock[:] = [d for d in dock if d > t]
                    if len(dock) >= cfg["docks"]:
                        continue
                    need = (cfg["battMin"] * cfg["topPct"] - bat[i]) / cfg["chargeRate"]
                    free[i] = t + need
                    bat[i] = cfg["battMin"] * cfg["topPct"]
                    dock.append(t + need)
                    charged += 1
        for i in range(fleet):
            if free[i] <= t:
                bat[i] -= cfg["idleDrain"] * 0.0   # standing still costs almost nothing
    # between shifts
    if plan == "shiftEnd":
        for i in range(fleet):
            bat[i] = cfg["battMin"] * cfg["topPct"]
            charged += 1
    return waits, bat, charged


def run(plan, fleet, cfg, seed=0):
    rng = random.Random(seed)
    bat = None
    waits = []
    charges = 0
    for d in range(cfg["days"]):
        for s in range(cfg["shifts"]):
            w, bat, c = shift(plan, fleet, cfg, rng, bat)
            waits += w
            charges += c
    waits.sort()
    on = sum(1 for w in waits if w <= cfg["target"]) / len(waits)
    return {
        "plan": plan, "fleet": fleet, "on": on,
        "mean": sum(waits) / len(waits),
        "p90": waits[int(.9 * len(waits))],
        "worst": waits[-1],
        "charges": charges / cfg["days"],
        "jobs": len(waits) / cfg["days"],
    }


def average(plan, fleet, cfg):
    keys = ["on", "mean", "p90", "worst", "charges", "jobs"]
    tot = {k: 0.0 for k in keys}
    for s in range(cfg["runs"]):
        r = run(plan, fleet, cfg, seed=s)
        for k in keys:
            tot[k] += r[k]
    out = {k: tot[k] / cfg["runs"] for k in keys}
    out["plan"] = plan
    out["fleet"] = fleet
    out["name"] = cfg["plans"][plan]["name"]
    return out


def smallest(plan, cfg):
    """The smallest fleet that still picks jobs up on time often enough."""
    for f in cfg["fleets"]:
        r = average(plan, f, cfg)
        if r["on"] >= cfg["wantOn"]:
            return r
    return average(plan, cfg["fleets"][-1], cfg)


def table(cfg=None):
    cfg = cfg or load()
    return [smallest(k, cfg) for k in cfg["plans"]]


def grid(cfg=None):
    cfg = cfg or load()
    return {k: [average(k, f, cfg) for f in cfg["fleets"]] for k in cfg["plans"]}


def best(cfg=None):
    cfg = cfg or load()
    rows = table(cfg)
    return min(rows, key=lambda r: (r["fleet"], r["mean"]))


# ---- a quiet version: every job the same length, the jobs evenly spaced, nothing random.
# ---- The page runs the same thing, and tests/test_twin.py compares the two.

def calm_job(cfg):
    return (cfg["legM"] + cfg["haulM"]) / cfg["speed"] + cfg["pickMin"] + cfg["dropMin"]


def calm_shift(plan, fleet, cfg, bat):
    n = int(round(cfg["callsHour"] * cfg["shiftMin"] / 60.0))
    hold = calm_job(cfg)
    free = [0.0] * fleet
    dock = []
    waits = []
    charges = 0
    for k in range(n):
        t = (k + .5) * cfg["shiftMin"] / n
        who = min(range(fleet), key=lambda i: (free[i], i))
        when = free[who]
        if bat[who] < hold:
            dock[:] = [d for d in dock if d > t]
            if len(dock) >= cfg["docks"]:
                when = max(when, min(dock))
            when = max(when, t) + (cfg["battMin"] * cfg["topPct"] - bat[who]) / cfg["chargeRate"]
            dock.append(when)
            bat[who] = cfg["battMin"] * cfg["topPct"]
            charges += 1
        waits.append(max(0.0, when - t))
        free[who] = max(when, t) + hold
        bat[who] -= hold
        if plan == "topUp":
            for i in range(fleet):
                gap = t - free[i]
                if gap >= cfg["idleWait"] and bat[i] < cfg["battMin"] * cfg["topPct"]:
                    dock[:] = [d for d in dock if d > t]
                    if len(dock) >= cfg["docks"]:
                        continue
                    mins = min(gap, max(cfg["topUpMin"],
                               (cfg["battMin"] * cfg["topPct"] - bat[i]) / cfg["chargeRate"]))
                    bat[i] = min(cfg["battMin"] * cfg["topPct"], bat[i] + mins * cfg["chargeRate"])
                    free[i] = t
                    dock.append(t + mins)
                    charges += 1
        elif plan == "low":
            for i in range(fleet):
                if free[i] <= t and bat[i] <= cfg["battMin"] * cfg["lowPct"]:
                    dock[:] = [d for d in dock if d > t]
                    if len(dock) >= cfg["docks"]:
                        continue
                    need = (cfg["battMin"] * cfg["topPct"] - bat[i]) / cfg["chargeRate"]
                    free[i] = t + need
                    bat[i] = cfg["battMin"] * cfg["topPct"]
                    dock.append(t + need)
                    charges += 1
    if plan == "shiftEnd":
        for i in range(fleet):
            bat[i] = cfg["battMin"] * cfg["topPct"]
            charges += 1
    return waits, bat, charges


def run_calm(plan, fleet, cfg, shifts=6):
    bat = [cfg["battMin"] * cfg["topPct"]] * fleet
    waits = []
    charges = 0
    for s in range(shifts):
        w, bat, c = calm_shift(plan, fleet, cfg, bat)
        waits += w
        charges += c
    on = sum(1 for w in waits if w <= cfg["target"]) / len(waits)
    return {"on": on, "mean": sum(waits) / len(waits), "charges": charges, "jobs": len(waits)}
