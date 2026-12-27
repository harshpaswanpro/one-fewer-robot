// The same plant floor as in src/fleet/model.py, with the randomness switched off.
// tests/test_twin.py checks that both files give the same numbers.
export const calmJob = c => (c.legM + c.haulM) / c.speed + c.pickMin + c.dropMin

export function calmShift(plan, fleet, c, bat) {
  const n = Math.round(c.callsHour * c.shiftMin / 60), hold = calmJob(c)
  const free = new Array(fleet).fill(0)
  let dock = [], charges = 0
  const waits = []
  const full = c.battMin * c.topPct
  for (let k = 0; k < n; k++) {
    const t = (k + .5) * c.shiftMin / n
    let who = 0
    for (let i = 1; i < fleet; i++) if (free[i] < free[who]) who = i
    let when = free[who]
    if (bat[who] < hold) {
      dock = dock.filter(d => d > t)
      if (dock.length >= c.docks) when = Math.max(when, Math.min(...dock))
      when = Math.max(when, t) + (full - bat[who]) / c.chargeRate
      dock.push(when); bat[who] = full; charges++
    }
    waits.push(Math.max(0, when - t))
    free[who] = Math.max(when, t) + hold
    bat[who] -= hold
    if (plan === 'topUp') {
      for (let i = 0; i < fleet; i++) {
        const gap = t - free[i]
        if (gap >= c.idleWait && bat[i] < full) {
          dock = dock.filter(d => d > t)
          if (dock.length >= c.docks) continue
          const mins = Math.min(gap, Math.max(c.topUpMin, (full - bat[i]) / c.chargeRate))
          bat[i] = Math.min(full, bat[i] + mins * c.chargeRate)
          free[i] = t; dock.push(t + mins); charges++
        }
      }
    } else if (plan === 'low') {
      for (let i = 0; i < fleet; i++) {
        if (free[i] <= t && bat[i] <= c.battMin * c.lowPct) {
          dock = dock.filter(d => d > t)
          if (dock.length >= c.docks) continue
          const need = (full - bat[i]) / c.chargeRate
          free[i] = t + need; bat[i] = full; dock.push(t + need); charges++
        }
      }
    }
  }
  if (plan === 'shiftEnd') for (let i = 0; i < fleet; i++) { bat[i] = full; charges++ }
  return { waits, bat, charges }
}

export function runCalm(plan, fleet, c, shifts = 6) {
  let bat = new Array(fleet).fill(c.battMin * c.topPct)
  let waits = [], charges = 0
  for (let s = 0; s < shifts; s++) {
    const r = calmShift(plan, fleet, c, bat)
    bat = r.bat; waits = waits.concat(r.waits); charges += r.charges
  }
  return { on: waits.filter(w => w <= c.target).length / waits.length,
           mean: waits.reduce((a, b) => a + b, 0) / waits.length, charges, jobs: waits.length }
}

// A shift the page can watch, with the luck put back, and a record of every minute.
export function watch(plan, fleet, c, seed) {
  let s = (seed * 2654435761) % 2147483647 || 13
  const rnd = () => (s = s * 48271 % 2147483647) / 2147483647
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.15
  const full = c.battMin * c.topPct
  const n = Math.round(c.callsHour * c.shiftMin / 60)
  const rush = Math.round(n * c.rushPart)
  const q = []
  for (let i = 0; i < rush; i++) q.push(60 + rnd() * 120)
  for (let i = 0; i < n - rush; i++) q.push(rnd() * c.shiftMin)
  q.sort((a, b) => a - b)
  const bat = new Array(fleet).fill(full), free = new Array(fleet).fill(0)
  let dock = [], charges = 0, late = 0
  const waits = [], events = []
  for (const t of q) {
    const jm = m => Math.max(10, m * (1 + c.spread * gauss()))
    const hold = (jm(c.legM) + jm(c.haulM)) / c.speed + c.pickMin + c.dropMin
    let who = 0
    for (let i = 1; i < fleet; i++) if (free[i] < free[who]) who = i
    let when = free[who]
    if (bat[who] < hold) {
      dock = dock.filter(d => d > t)
      if (dock.length >= c.docks) when = Math.max(when, Math.min(...dock))
      when = Math.max(when, t) + (full - bat[who]) / c.chargeRate
      dock.push(when); bat[who] = full; charges++
    }
    const wait = Math.max(0, when - t)
    waits.push(wait); if (wait > c.target) late++
    free[who] = Math.max(when, t) + hold
    bat[who] -= hold
    if (plan === 'topUp') {
      for (let i = 0; i < fleet; i++) {
        const gap = t - free[i]
        if (gap >= c.idleWait && bat[i] < full) {
          dock = dock.filter(d => d > t)
          if (dock.length >= c.docks) continue
          const mins = Math.min(gap, Math.max(c.topUpMin, (full - bat[i]) / c.chargeRate))
          bat[i] = Math.min(full, bat[i] + mins * c.chargeRate)
          free[i] = t; dock.push(t + mins); charges++
        }
      }
    } else if (plan === 'low') {
      for (let i = 0; i < fleet; i++) {
        if (free[i] <= t && bat[i] <= c.battMin * c.lowPct) {
          dock = dock.filter(d => d > t)
          if (dock.length >= c.docks) continue
          const need = (full - bat[i]) / c.chargeRate
          free[i] = t + need; bat[i] = full; dock.push(t + need); charges++
        }
      }
    }
    events.push({ t, wait, who, bat: bat.slice(), busy: free.map(f => f > t ? 1 : 0), queue: waits.length })
  }
  waits.sort((a, b) => a - b)
  return { on: waits.filter(w => w <= c.target).length / waits.length, late, charges,
           mean: waits.reduce((a, b) => a + b, 0) / waits.length,
           p90: waits[Math.floor(.9 * waits.length)], jobs: waits.length, events }
}
