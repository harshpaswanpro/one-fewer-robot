# How many robots?

A plant floor calls for a trolley about sixteen times an hour. The work itself needs about
four robots. The fleet you have to buy is nine, ten or eleven — and the only thing that
moves that number is when the robots go and charge.

**[Open it](https://harshpaswanpro.github.io/one-fewer-robot/)** — pick a fleet size and a
charging rule, and watch a shift.

![Calls picked up on time against fleet size, for three charging rules](assets/fleet.png)

## The problem

Jobs land through the shift, with 30% of them inside a two hour push. Each holds a robot
for about 14 minutes: drive to the pickup, hook on, haul it, drop it. A call counts as
served if a robot reaches it within 6 minutes, and the line wants that 95% of the time.

A full battery is about 3.5 hours of driving. A dock puts charge back at roughly three
times the rate it is used, and there are three docks. **A robot on a dock is not a robot.**

Three rules, each averaged over 12 simulated runs of 20 days:

| Rule | Smallest fleet that hits 95% | On time | Mean wait | Dock visits a day |
|---|---|---|---|---|
| Charge only when the battery is low | 11 | 99.2% | 0.4 min | 22 |
| Charge between shifts | 10 | 98.9% | 0.5 min | 22 |
| **Top up whenever a robot is idle** | **9** | **97.1%** | **1.0 min** | **185** |

Three findings worth the page:

1. **Throughput is the wrong question.** Sixteen calls an hour at fourteen minutes each is
   3.7 robots of work. Nobody can run a floor on four, because the fleet is set by the worst
   minute of the shift, not the average one.
2. **The charging rule is worth two robots.** Same floor, same calls, same target: 11 robots
   if they wait for a low battery, 9 if they top up in the gaps. At ₹18.5 lakh a robot that
   is **₹37 lakh of capital decided by a line in the fleet software.**
3. **It is not free.** Topping up means 185 dock visits a day against 22, so connectors and
   dock hardware see roughly eight times the use. That is a real trade, not a free lunch.

## Running it

```bash
pip install pyyaml pytest
python -m fleet            # prints the table and writes web/data.json
python -m pytest tests     # 11 tests
npm install && node web/build.mjs
```

`tests/test_twin.py` runs the page's JavaScript copy of the floor against the Python one and
checks that they agree number for number, for every rule and every fleet size.

## Layout

```
config.yml           every number the model uses
src/fleet/model.py   the queue, the batteries, the docks and the three rules
web/model.js         the same floor in JavaScript, for the page
web/scene.js         the night shift, in three.js
tests/               11 tests, including the Python/JavaScript twin
```

## What this is not

Every number in `config.yml` is one I chose: the arrival rate, the distances, the speed, the
battery, the charge rate and the price of a robot. A real floor has aisles that block, lifts,
operators, and calls that are not interchangeable. The first real step is to log every call
and every pickup for two weeks and plot the wait against the hour of the shift.

Nothing here is advice for a real plant.

MIT licensed.
