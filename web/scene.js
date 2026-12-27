// A plant floor on the night shift. A long aisle, line-side racks, a row of charging docks.
import * as T from 'three'
import { builder, S, steel, chrome, tex, canvas, blotch, concreteC } from './stage.js'

const MAX = 12, LANE = -1.0

export function floor() {
  const scene = new T.Scene(), room = new T.Group(), b = builder(room); scene.add(room)
  scene.fog = new T.FogExp2('#13202c', .012); scene.background = new T.Color('#0b1119')

  // ---- the shed
  const floorC = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#5b636c'; g.fillRect(0, 0, w, h)
    blotch(g, w, h, 34, '24,30,38', .35, 130)
    g.fillStyle = '#c8a24a'; g.fillRect(0, 36, w, 9); g.fillRect(0, h - 45, w, 9)
  })
  const fl = b.add(new T.PlaneGeometry(70, 30), S('#5e666f', { map: tex(floorC, 7, 3), roughness: .88 }), 0, 0, -4, room)
  fl.rotation.x = -Math.PI / 2
  const wallC = canvas(256, 256, (g, w, h) => { g.fillStyle = '#46515e'; g.fillRect(0, 0, w, h); blotch(g, w, h, 18, '20,26,34', .3, 90) })
  const wallM = S('#4a5663', { map: tex(wallC, 8, 2), roughness: .92 })
  b.add(new T.PlaneGeometry(70, 13), wallM, 0, 6.5, -14, room)
  for (const q of [-1, 1]) b.add(new T.PlaneGeometry(26, 13), wallM, q * 28, 6.5, -1, room).rotation.y = -q * Math.PI / 2
  const steelM = steel('#6e7983', { roughness: .62 })
  for (let i = -3; i <= 4; i++) { b.box(58, .3, .3, steelM, 0, 8.6, -12 + i * 3.4, room, .04); for (let k = -8; k <= 8; k++) b.box(.14, .9, .14, steelM, k * 3.4, 8.1, -12 + i * 3.4, room, .02) }
  for (const x of [-20, -7, 7, 20]) for (const z of [-12, 2]) b.box(.44, 8.8, .44, steelM, x, 4.4, z, room, .05)
  // overhead lamps down the aisle
  for (let i = -5; i <= 5; i++) {
    b.box(1.5, .2, .7, S('#2b333c', { roughness: .7 }), i * 5.2, 8.0, LANE, room, .03)
    b.box(1.2, .07, .5, new T.MeshBasicMaterial({ color: '#ffe3ad' }), i * 5.2, 7.88, LANE, room, .02)
  }

  // ---- line side racks along the back
  const rackM = steel('#9a6a2c', { roughness: .6 })
  const boxM = [S('#6f7a85', { roughness: .85 }), S('#86613f', { roughness: .9 }), S('#4e5c69', { roughness: .85 })]
  for (let r = 0; r < 14; r++) {
    const x = -29 + r * 4.3
    const g = new T.Group(); g.position.set(x, 0, -11.4); room.add(g)
    for (const q of [-1, 1]) for (const dz of [-.7, .7]) b.box(.14, 4.4, .14, rackM, q * 1.7, 2.2, dz, g, .02)
    for (const y of [1.2, 2.5, 3.8]) { b.box(3.6, .12, 1.6, rackM, 0, y, 0, g, .02); for (let k = -1; k <= 1; k++) b.box(.9, .62, 1.1, boxM[(r + k + 3) % 3], k * 1.15, y + .37, 0, g, .04) }
  }
  // a pair of assembly stations on the near side
  for (const x of [-12, 9]) {
    const g = new T.Group(); g.position.set(x, 0, 4.2); room.add(g)
    b.box(4.4, .18, 2.0, S('#53606c', { roughness: .7, metalness: .2 }), 0, .92, 0, g, .03)
    for (const [dx, dz] of [[-1.9, -.8], [1.9, -.8], [-1.9, .8], [1.9, .8]]) b.box(.14, .92, .14, steelM, dx, .46, dz, g, .02)
    b.box(1.2, 1.5, .1, new T.MeshBasicMaterial({ color: '#2f4252' }), -1.3, 1.9, -.9, g, .03)
    b.box(.8, .5, .8, S('#b4562c', { roughness: .7 }), 1.3, 1.25, 0, g, .05)
  }

  // ---- the charging docks along the left wall
  const docks = []
  for (let i = 0; i < 3; i++) {
    const g = new T.Group(); g.position.set(-10.5 + i * 3.4, 0, -7.2); room.add(g)
    b.box(1.5, 1.7, .7, S('#2e3842', { roughness: .65 }), 0, .85, -.6, g, .05)
    const led = b.box(1.0, .16, .06, new T.MeshBasicMaterial({ color: '#2b7d55' }), 0, 1.5, -.24, g, .02)
    b.box(2.4, .05, 2.0, S('#c8a24a', { roughness: .8 }), 0, .03, .4, g, .01)
    docks.push({ g, led })
  }

  // ---- the robots: a low tug with a trolley behind it
  const bodyM = S('#e7edf2', { roughness: .45, metalness: .15 })
  const robots = []
  for (let i = 0; i < MAX; i++) {
    const g = new T.Group(); room.add(g)
    b.box(1.5, .45, 1.0, bodyM, 0, .34, 0, g, .09)
    b.box(1.1, .16, .8, S('#263039', { roughness: .7 }), 0, .62, 0, g, .04)
    const dome = b.add(new T.SphereGeometry(.17, 12, 10), S('#1f2831', { roughness: .4, metalness: .5 }), 0, .74, -.2, g)
    const strip = b.box(1.52, .08, 1.02, new T.MeshBasicMaterial({ color: '#4fd2ff' }), 0, .5, 0, g, .03)
    for (const q of [-1, 1]) for (const dz of [-.33, .33]) b.cyl(.17, .17, .12, S('#1b222a', { roughness: .9 }), q * .68, .17, dz, g, 12).rotation.z = Math.PI / 2
    // the trolley it tugs
    const tr = new T.Group(); tr.position.set(-1.6, 0, 0); g.add(tr)
    b.box(1.8, .1, 1.3, steel('#8a939b'), 0, .5, 0, tr, .02)
    for (const [dx, dz] of [[-.75, -.5], [.75, -.5], [-.75, .5], [.75, .5]]) b.cyl(.1, .1, .07, S('#20272e', { roughness: .9 }), dx, .1, dz, tr, 9).rotation.z = Math.PI / 2
    for (const [dx, dz] of [[-.75, -.5], [.75, -.5], [-.75, .5], [.75, .5]]) b.box(.08, .4, .08, steel('#8a939b'), dx, .3, dz, tr, .01)
    const load = b.box(1.5, .7, 1.1, S('#8d6a44', { roughness: .9 }), 0, .9, 0, tr, .04)
    robots.push({ g, strip, tr, load, dome })
  }

  // ---- a board over the aisle
  const board = b.sheet(7.6, 3.2, 700, 300, 0, 5.6, -13.9, 0, room, .96)

  scene.add(new T.HemisphereLight('#b6cde2', '#2a3542', 1.35))
  const key = new T.DirectionalLight('#ffe6bd', 1.6); key.position.set(-10, 16, 10); key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  const kc = key.shadow.camera; kc.left = -30; kc.right = 30; kc.top = 20; kc.bottom = -16; kc.far = 60
  scene.add(key, new T.DirectionalLight('#8fb0d8', .6).translateX(12).translateY(12).translateZ(-10))

  let st = { fleet: 9, bat: [], busy: [], dock: [], on: 1, head: '', sub: '', clock: 0 }
  const paint = () => {
    const n = Math.max(1, Math.min(MAX, st.fleet))
    for (let i = 0; i < MAX; i++) {
      const r = robots[i]
      if (i >= n) { r.g.visible = false; continue }
      r.g.visible = true
      const charging = (st.dock || []).indexOf(i)
      const busy = (st.busy || [])[i]
      const bat = (st.bat || [])[i] ?? 1
      if (charging >= 0 && charging < 3) {
        r.g.position.set(-10.5 + charging * 3.4, 0, -6.3); r.g.rotation.y = Math.PI
        r.strip.material.color.set('#ffd36a'); r.tr.visible = false
      } else if (busy) {
        const span = 30, x = -15 + ((i * 5.1) % span)
        r.g.position.set(x, 0, LANE); r.g.rotation.y = 0
        r.strip.material.color.set('#4fd2ff'); r.tr.visible = true
        r.load.visible = true
      } else {
        r.g.position.set(-11.5 + i * 2.2, 0, 1.1); r.g.rotation.y = Math.PI / 2
        r.strip.material.color.set(bat < .25 ? '#ff8a5c' : '#6d7d8b'); r.tr.visible = false
      }
    }
    for (let d = 0; d < 3; d++) docks[d].led.material.color.set((st.dock || []).length > d ? '#ffd36a' : '#2b7d55')
    const g = board.g, W = 700, H = 300
    g.fillStyle = '#121a22'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#6a7d8e'; g.font = '600 24px sans-serif'; g.textAlign = 'left'
    g.fillText((st.head || 'PICKED UP ON TIME').toUpperCase(), 32, 44)
    const pc = Math.max(0, Math.min(1, st.on))
    g.fillStyle = pc < .95 ? '#ff9a6b' : '#7fe3b0'; g.font = '700 112px sans-serif'
    g.fillText((pc * 100).toFixed(1) + '%', 28, 130)
    const bx = 32, bw = W - 64, by = 196, bh = 28
    g.fillStyle = '#202b35'; g.fillRect(bx, by, bw, bh)
    g.fillStyle = pc < .95 ? '#ff9a6b' : '#4fd2ff'; g.fillRect(bx, by, bw * pc, bh)
    g.fillStyle = '#e6eef5'; g.fillRect(bx + bw * .95 - 2, by - 8, 3, bh + 16)
    g.font = '500 20px sans-serif'; g.fillStyle = '#8a9cab'
    g.fillText('95% — what the line asks for', bx + bw * .95 - 250, by - 14)
    g.fillStyle = '#9fb0bd'; g.font = '500 22px sans-serif'
    g.fillText(st.sub || '', 32, 272)
    board.up()
  }
  const set = o => { Object.assign(st, o); paint() }
  set({ bat: new Array(MAX).fill(1), busy: new Array(MAX).fill(0), dock: [] })

  let t = 0
  const frame = (now, dt, calm) => {
    t += dt
    if (!calm) for (let i = 0; i < MAX; i++) {
      const r = robots[i]
      if (!r.g.visible) continue
      if ((st.busy || [])[i] && (st.dock || []).indexOf(i) < 0) r.g.position.x += dt * 1.6 * (i % 2 ? 1 : -1)
      if (r.g.position.x > 16) r.g.position.x = -16
      if (r.g.position.x < -16) r.g.position.x = 16
      r.dome.rotation.y = t * 1.4
    }
    if (st.go) { const was = st.t; st.t = Math.min(1, st.t + dt * st.rate); if (st.t !== was) st.step?.(st.t); if (st.t >= 1) { st.go = false; st.done?.() } }
  }
  return { scene, room, live: true, set, frame }
}
