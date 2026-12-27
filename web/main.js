import { play } from './case.js'
import { floor } from './scene.js'
import { watch } from './model.js'
import D from './data.json'
const C = D.cfg, ROWS = Object.fromEntries(D.rows.map(r => [r.plan, r])), N = Math.round
const lakh = x => (x / 1e5).toFixed(1) + ' lakh'
const PICKS = [['low', 'Charge only when the battery is low'], ['shiftEnd', 'Charge between shifts'], ['topUp', 'Top up whenever a robot is idle']]
const DAYS = [
  ['A normal Tuesday', 'Sixteen calls an hour, a push in the middle of the morning. Pick a fleet size and a charging rule and run the shift.'],
  ['The same floor, a month on', 'Nothing has changed except the day. If your answer only worked once, this is where it shows.'],
  ['The shift the plant remembers', 'Same rate again. The line manager is watching the board, and 95% is what he was promised.']
]

play({
  repo: 'one-fewer-robot', world: floor, look: { exposure: 1.04, bloom: .56, threshold: .76, vignette: .55 }, env: .45, bakeAt: [0, 6, 4],
  first: { fleet: 9, on: 1, head: 'picked up on time', sub: 'before the shift starts' }, replay: 'Run it again', free: .5,
  views: {
    intro: t => t ? [[0, 7.4, 17], [0, 1.7, -4], 58] : [[-7.5, 5.6, 12.5], [-.5, 1.5, -4], 54],
    play: t => t ? [[0, 8.0, 16.5], [0, 1.8, -5], 60] : [[-3, 6.0, 12.0], [0, 1.5, -4.5], 57],
    story: t => t ? [[0, 7.8, 17], [0, 1.7, -5], 59] : [[5, 5.8, 12.2], [.5, 1.5, -4.5], 55]
  },
  game(api) {
    let i = 0, k = 2, n = 9; const ok = []
    const show = lock => {
      const h = api.html(`<div class="pk"><span>How they charge</span>${PICKS.map((p, m) =>
        `<button data-n="${m}" aria-pressed="${k === m}" ${lock ? 'disabled' : ''}>${p[1]}</button>`).join('')}</div>
      <div class="ex"><span>Robots on the floor</span><div class="cnt"><button class="mi" ${lock ? 'disabled' : ''}>−</button><b>${n}</b><button class="pl" ${lock ? 'disabled' : ''}>+</button></div><small>₹${lakh(n * C.robotRs)} of robots. The work alone needs about four.</small></div>`)
      h.querySelectorAll('.pk button').forEach(btn => btn.onclick = () => { k = +btn.dataset.n; api.snd.tone([392], 'square', .09, .03, .08); show() })
      h.querySelector('.mi').onclick = () => { n = Math.max(5, n - 1); api.set({ fleet: n }); api.snd.tone([294], 'square', .09, .03, .08); show() }
      h.querySelector('.pl').onclick = () => { n = Math.min(12, n + 1); api.set({ fleet: n }); api.snd.tone([440], 'square', .09, .03, .08); show() }
    }
    const ask = () => {
      api.dots(3, i, ok)
      api.set({ fleet: n, on: 1, head: 'picked up on time', sub: DAYS[i][0].toLowerCase(), busy: [], dock: [] })
      show(); api.say(DAYS[i][0], DAYS[i][1]); api.acts([['Start the shift', go, 'go']], false)
    }
    const go = () => {
      show(true)
      const r = watch(PICKS[k][0], n, C, 31 + i * 13)
      api.say('Shift running', 'Each call goes to whichever robot is free first. Blue is hauling, amber is on a dock, grey is standing by.')
      api.acts([])
      api.set({
        go: true, t: 0, rate: .2,
        step: t => {
          const m = Math.min(r.events.length - 1, Math.floor(t * r.events.length)), e = r.events[m]
          const done = r.events.slice(0, m + 1)
          const on = done.filter(x => x.wait <= C.target).length / done.length
          const hr = Math.floor(e.t / 60), mi = N(e.t % 60)
          api.set({ fleet: n, on, busy: e.busy, bat: e.bat.map(x => x / (C.battMin * C.topPct)),
            dock: e.busy.map((v, j) => v ? -1 : j).filter(j => j >= 0 && e.bat[j] < C.battMin * C.topPct * .98).slice(0, 3),
            head: 'picked up on time', sub: `hour ${hr + 1}, minute ${String(mi).padStart(2, '0')} — ${done.length} calls so far` })
        },
        done: () => { if (api.mode === 'play') judge(r) }
      })
    }
    const judge = r => {
      const good = r.on >= C.wantOn
      ok.push(good); api.dots(3, i, ok); api.snd[good ? 'good' : 'bad']()
      api.set({ on: r.on, sub: `end of shift — ${r.jobs} calls, ${r.late} of them late`, busy: [], dock: [] })
      api.dials([
        ['Picked up on time', (r.on * 100).toFixed(1), '%', r.on, !good],
        ['Average wait', r.mean.toFixed(1), ' min', r.mean / 10],
        ['Worst tenth waited', r.p90.toFixed(1), ' min', r.p90 / 25, r.p90 > C.target],
        ['Dock visits', r.charges, '', r.charges / 120]
      ])
      api.say(good ? `${n} robots was enough` : `${n} robots was not enough`,
        good ? (n > ROWS[PICKS[k][0]].fleet
          ? `Comfortably inside the target, and ${n - ROWS[PICKS[k][0]].fleet} more robot${n - ROWS[PICKS[k][0]].fleet > 1 ? 's' : ''} than this rule needs. That is ₹${lakh((n - ROWS[PICKS[k][0]].fleet) * C.robotRs)} of robot standing about.`
          : `That is the smallest fleet this rule can do it with. ${r.charges} dock visits in the shift is the price.`)
          : `${r.late} of ${r.jobs} calls waited longer than ${C.target} minutes, and the worst tenth waited ${r.p90.toFixed(1)}. Almost all of it is in the morning push, when the robots that should be hauling are on docks.`)
      api.acts([[i < 2 ? 'Next shift' : 'See the answer', () => { if (++i < 3) ask(); else end() }, 'go']])
    }
    const end = () => {
      api.dots(0, 0, [])
      api.set({ fleet: ROWS.topUp.fleet, on: ROWS.topUp.on, head: 'the smallest fleet that works', sub: 'topping up whenever a robot is idle', busy: [], dock: [] })
      api.dials([
        ['Charge when low', ROWS.low.fleet, ' robots', ROWS.low.fleet / 12, true],
        ['Charge between shifts', ROWS.shiftEnd.fleet, ' robots', ROWS.shiftEnd.fleet / 12],
        ['Top up when idle', ROWS.topUp.fleet, ' robots', ROWS.topUp.fleet / 12],
        ['You chose', n, ' robots', n / 12, n > ROWS.topUp.fleet]
      ])
      api.say(`${ok.filter(Boolean).length} of 3 shifts inside the target`,
        `The work needs about four robots. The answer is nine, ten or eleven depending only on when they charge: topping up whenever a robot is idle does the same job with two fewer than waiting for a low battery, which is ₹${lakh(2 * C.robotRs)} of capital.`)
      api.acts([['See the answer', api.story, 'go'], ['Run it again', api.again]])
    }
    ask()
  },
  steps: [
    ['4 robots', 'is what the work itself needs, and it is the wrong answer', `Sixteen calls an hour, about ${D.cfg ? ((C.legM + C.haulM) / C.speed + C.pickMin + C.dropMin).toFixed(0) : 14} minutes of robot a call. Divide one by the other and four robots would carry the load. Nobody can run a floor on four, because the average is not what the line feels.`, { fleet: 4, on: .42, head: 'what the arithmetic says', sub: 'four robots' }],
    [`${N(C.rushPart * 100)}%`, 'of the calls land in two hours of the shift', `That is the minute that sets the fleet, not the average. During the push every robot is either hauling or should be, and a robot that chose that moment to go and charge is simply missing.`, { fleet: 8, on: .79, head: 'the morning push', sub: 'eight robots, charging when low' }],
    [`${ROWS.low.fleet} robots`, 'if they only charge once the battery is low', `A low battery means a long charge, and long charges land wherever they land. ${ROWS.low.fleet} robots to hit ${N(C.wantOn * 100)}%, on work that needs four.`, { fleet: ROWS.low.fleet, on: ROWS.low.on, head: 'charge when low', sub: `${ROWS.low.fleet} robots` }],
    [`${ROWS.topUp.fleet} robots`, 'if they top up whenever they are standing still anyway', `Same floor, same calls, same target. Every idle gap longer than ${C.idleWait} minutes becomes a few minutes on a dock, nothing ever gets low, and no robot is away for a long charge during the push.`, { fleet: ROWS.topUp.fleet, on: ROWS.topUp.on, head: 'top up when idle', sub: `${ROWS.topUp.fleet} robots` }],
    [`₹${lakh(2 * C.robotRs)}`, 'of robots that never had to be bought', `Two fewer, decided entirely by a line in the fleet software. It is not free: ${N(ROWS.topUp.charges)} dock visits a day against ${N(ROWS.low.charges)}, so the connectors and the dock hardware see several times the use. All of it is simulated. The first real step is to log every call and every pickup for two weeks and plot the wait against the hour of the shift.`, { fleet: ROWS.topUp.fleet, on: ROWS.topUp.on, head: 'the answer', sub: `${ROWS.topUp.fleet} instead of ${ROWS.low.fleet}` }]
  ]
})
