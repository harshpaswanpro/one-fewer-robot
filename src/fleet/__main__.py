import json

from . import model

cfg = model.load()
rows = model.table(cfg)
w = max(len(r["name"]) for r in rows)
print(f"{'rule'.ljust(w)}   robots   on time   mean wait   90th   charges/day")
for r in rows:
    print(f"{r['name'].ljust(w)}  {r['fleet']:6d}  {r['on']*100:7.1f}%  {r['mean']:9.1f}"
          f"  {r['p90']:5.1f}  {r['charges']:11.1f}")
b = model.best(cfg)
print(f"\nsmallest fleet: {b['name']} with {b['fleet']} robots")
(model.ROOT / "web" / "data.json").write_text(json.dumps(
    {"cfg": cfg, "rows": rows, "grid": model.grid(cfg)}, indent=1))
