import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clamp, lerp, smooth, D2R, SOLID } from './util.js';
import { SITE, SITES } from './sites.js';
import { buildHeights, buildTerrain, buildMaps, Mask, heightAt, river, WATER, siteDist } from './terrain.js';
import { stone, ground, water, sunbeam, U } from './shaders.js';
import { buildMonuments, velarium } from './monuments.js';
import { buildInstances } from './parts.js';
import { buildHouses, houseMeshes, buildGreen, buildLamps, lampTexture, boats } from './city.js';
import { Life, horseFine } from './life.js';
import { Engine, SUNRISE, SUNSET } from './engine.js';
import { PLACES } from './places.js';

const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, low = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) < 4 || Q.has('low');
const tick = () => new Promise(r => setTimeout(r, 0));
const say = (p, t) => { $('#bar i').style.width = p + '%'; $('#load p').textContent = t; return tick(); };

let E, life, ctl, velMesh, velGeo, state = { hour: 17.2, flow: false, tour: false, place: null, walk: false, labels: true, vel: .34 }, fly = null, last = 0, lods = [], stats = {};

async function build() {
  await say(4, 'Raising the seven hills'); E = new Engine($('canvas'), low); buildHeights();
  await say(14, 'Paving the roads'); const maps = buildMaps(), sp = new THREE.CanvasTexture(maps.splat.canvas); sp.flipY = false; sp.anisotropy = 4; sp.generateMipmaps = true; U.tSplat.value = sp; E.scene.add(buildTerrain(ground()));
  const w = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), water()); w.position.set(-300, WATER, -150); w.receiveShadow = true; E.scene.add(w);
  await say(24, 'Building temples, forums and baths'); const mat = stone({ side: THREE.DoubleSide }), { out, inst } = buildMonuments(river); let tris = 0;
  await say(46, 'Finishing the marble'); for (const { id, k } of out) { const m = new THREE.Mesh(k.geometry(), mat); tris += k.ni / 3; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = id; E.scene.add(m); }
  velGeo = velarium(state.vel); velMesh = new THREE.Mesh(velGeo.geometry(), mat); velMesh.position.set(SITE.colosseum.x, SITE.colosseum.y, SITE.colosseum.z); velMesh.rotation.y = SITE.colosseum.yaw; velMesh.castShadow = velMesh.receiveShadow = true; E.scene.add(velMesh);
  await say(56, 'Filling the streets with houses'); const mask = new Mask(maps.mask), H = buildHouses(mask, inst); houseMeshes(H.cells, stone({ side: THREE.DoubleSide, key: 'h', house: 1 }), E.scene);
  await say(70, 'Planting gardens'); buildGreen(mask, inst); const lamps = buildLamps(inst, mask); boats(inst); U.tTorch.value = lampTexture(lamps);
  await say(80, 'Setting columns and statues'); const R = buildInstances(inst, { inst: stone({ key: 'i' }), tint: stone({ tint: 1, key: 'it' }) }, E.scene); lods = R.lods;
  await say(88, 'Letting the crowds in'); life = new Life(E.scene, inst, low); stats = { houses: H.n, tris, inst: R.nTri, columns: [...inst.b.values()].filter(b => b.type === 'column').reduce((a, b) => a + b.m.length / 16, 0) };
  await say(94, 'Waiting for the sun'); const pn = SITE.pantheon, pc = [pn.x - 16 * Math.sin(pn.yaw), pn.y, pn.z - 16 * Math.cos(pn.yaw)]; U.uRoom.value.set(pc[0], pn.y + 44, pc[2], 22.4); const beam = sunbeam(pc[0], pn.y + 43.6, pc[2], 4.35, 46); E.scene.add(beam); state.beam = beam; E.bake([velMesh, life.puffs, life.birds, w, beam]); stats.types = Object.fromEntries([...inst.b.values()].reduce((m, b) => m.set(b.type, (m.get(b.type) || 0) + b.m.length / 16), new Map()));
}

// ------------------------------------------------------------------ camera
const sph = (v, t = {}) => { const b = v[3] * D2R, e = v[4] * D2R; t.x = v[0] + Math.sin(b) * Math.cos(e) * v[5]; t.y = v[1] + Math.sin(e) * v[5]; t.z = v[2] - Math.cos(b) * Math.cos(e) * v[5]; return t; };
const viewNow = () => { const t = ctl.target, d = E.cam.position.clone().sub(t), L = d.length(); return [t.x, t.y, t.z, Math.atan2(d.x, -d.z) / D2R, Math.asin(clamp(d.y / L, -1, 1)) / D2R, L]; };
function applyView(v) { ctl.target.set(v[0], v[1], v[2]); const p = sph(v); E.cam.position.set(p.x, p.y, p.z); E.cam.lookAt(ctl.target); }
const fitView = v => { const a = E.w / E.h, q = v.slice(); if (a < 1 && v[5] > 60) q[5] *= lerp(1, 1.5, clamp((1 - a) / .5)); return q; };
function goTo(pl, sec = 4.2) {
  state.place = pl; const b = fitView(pl.v), a = viewNow(); let db = ((b[3] - a[3] + 540) % 360) - 180; const far = Math.hypot(a[0] - b[0], a[2] - b[2]); fly = { a, b, db, far, t: 0, T: calm ? .01 : clamp(sec * (.55 + far / 1500), 2.4, 7.5), h0: state.hour, h1: pl.h, f0: E.cam.fov, f1: pl.fov || 42 }; ctl.enabled = false; plaque(pl); state.drift = 0; exitWalk();
}
function flyStep(dt) {
  fly.t += dt / fly.T; const t = clamp(fly.t), k = t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2, { a, b } = fly, up = Math.sin(Math.PI * k), lift = Math.min(700, fly.far * .42) * up;
  applyView([lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), a[3] + fly.db * k, lerp(a[4], b[4], k) + up * clamp(fly.far / 60, 0, 22), Math.exp(lerp(Math.log(a[5]), Math.log(b[5]), k)) + lift]); E.cam.fov = lerp(fly.f0, fly.f1, k); E.cam.updateProjectionMatrix(); setHour(lerp(fly.h0, fly.h1, k)); if (t >= 1) { fly = null; ctl.enabled = true; ctl.update(); }
}

// ------------------------------------------------------------------ walking
const keys = new Set(), W = { yaw: 0, pitch: 0, x: 0, z: 0 };
const floorAt = (x, z) => { let y = heightAt(x, z); for (const s of SITES) if (Math.abs(x - s.x) < 380 && Math.abs(z - s.z) < 380 && siteDist(s, x, z) === 0) y = Math.max(y, s.y); return y; };
function spot() { // open ground near whatever is being looked at, facing it if there is room and down the longest street if not
  const v = viewNow(), clear = (x, z, n) => { for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (SOLID.at(x + i, z + j)) return false; const h = heightAt(x, z); return h > WATER + 6 && Math.abs(heightAt(x + 9, z) - h) < 1.6 && Math.abs(heightAt(x, z + 9) - h) < 1.6 && !SITES.some(s => Math.abs(x - s.x) < 380 && Math.abs(z - s.z) < 380 && siteDist(s, x, z) < 2); };
  const run = (x, z, a) => { let r = 2; while (r < 140 && !SOLID.at(x + Math.sin(a) * r, z - Math.cos(a) * r)) r++; return r; };
  for (const n of [6, 4, 2]) for (let r = 8; r < 330; r += 6) for (let i = 0; i < 24; i++) {
    const a = (v[3] + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15) * D2R, x = v[0] + Math.sin(a) * r, z = v[2] - Math.cos(a) * r; if (!clear(x, z, n)) continue;
    let yaw = Math.atan2(v[0] - x, z - v[2]), best = Math.min(run(x, z, yaw), 30); if (best < 30) for (let k = 0; k < 48; k++) { const q = k / 48 * Math.PI * 2, l = run(x, z, q); if (l > best) { best = l; yaw = q; } } return [x, z, yaw / D2R]; }
  return null;
}
function enterWalk() { const p = state.place?.id, start = { colosseum: [-140, 74, 60], forum: [-545, -212, 292], circus: [-560, 330, 200], pantheon: [-1262, -1010, 190], constantine: [-150, 110, 20], colossus: [-60, -118, 240], arena: [18, 10, 300], oculus: [-1270, -934, 200] }[p] || (p && p !== 'city' ? spot() : null) || [-520, -222, 290]; W.x = start[0]; W.z = start[1]; W.yaw = start[2]; W.pitch = 4; state.walk = true; stopTour(); fly = null; ctl.enabled = false; W.y = floorAt(W.x, W.z) + 1.75; E.cam.fov = 62; E.cam.updateProjectionMatrix(); document.body.classList.add('walking'); $('#walk').setAttribute('aria-pressed', 'true'); }
function exitWalk() { if (!state.walk) return; state.walk = false; document.body.classList.remove('walking'); $('#walk').setAttribute('aria-pressed', 'false'); if (!fly) { const d = W.yaw * D2R, y = W.y; ctl.target.set(W.x + Math.sin(d) * 60, y + 4, W.z - Math.cos(d) * 60); E.cam.position.set(W.x - Math.sin(d) * 60, y + 42, W.z + Math.cos(d) * 60); E.cam.fov = 42; E.cam.updateProjectionMatrix(); ctl.enabled = true; } }
function walkStep(dt) {
  const k = c => keys.has(c), f = (k('KeyW') || k('ArrowUp') || k('go') ? 1 : 0) - (k('KeyS') || k('ArrowDown') || k('back') ? 1 : 0), s = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0); W.yaw += ((k('ArrowRight') ? 1 : 0) - (k('ArrowLeft') ? 1 : 0)) * 70 * dt; const v = (k('ShiftLeft') || k('ShiftRight') ? 22 : 7) * dt, a = W.yaw * D2R, dx = (Math.sin(a) * f + Math.cos(a) * s) * v, dz = (-Math.cos(a) * f + Math.sin(a) * s) * v, in_ = SOLID.at(W.x, W.z), y0 = floorAt(W.x, W.z); const can = (x, z) => (in_ || ![[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]].some(o => SOLID.at(x + o[0], z + o[1]))) && floorAt(x, z) - y0 < .7 + v && heightAt(x, z) > WATER + 1; if (can(W.x + dx, W.z)) W.x = clamp(W.x + dx, -3200, 2600); if (can(W.x, W.z + dz)) W.z = clamp(W.z + dz, -3000, 2700);
  W.y = lerp(W.y, Math.max(floorAt(W.x, W.z), WATER) + 1.75 + (f || s ? Math.sin(performance.now() / 130) * .035 : 0), 1 - Math.exp(-dt * 9)); E.cam.position.set(W.x, W.y, W.z); const p = W.pitch * D2R; ctl.target.set(W.x + Math.sin(a) * Math.cos(p) * 40, W.y + Math.sin(p) * 40, W.z - Math.cos(a) * Math.cos(p) * 40); E.cam.lookAt(ctl.target);
}

// ------------------------------------------------------------------ interface
const ROM = ['prima', 'secunda', 'tertia', 'quarta', 'quinta', 'sexta', 'septima', 'octava', 'nona', 'decima', 'undecima', 'duodecima'];
function setHour(h) {
  h = ((h % 24) + 24) % 24; state.hour = h; const day = h >= SUNRISE && h < SUNSET, len = SUNSET - SUNRISE; let name, a; if (day) { const q = (h - SUNRISE) / len; name = 'Hora ' + ROM[Math.min(11, Math.floor(q * 12))]; a = 180 + q * 180; } else { const q = ((h - SUNSET + 24) % 24) / (24 - len); name = 'Vigilia ' + ROM[Math.min(3, Math.floor(q * 4))]; a = q * 180; }
  const m = Math.floor(h * 6) * 10, H = Math.floor(m / 60), txt = `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; if (txt !== setHour.t) { setHour.t = txt; $('#hour b').textContent = name; $('#hour span').textContent = txt; const d = $('#dial'); d.setAttribute('aria-valuenow', h.toFixed(1)); d.setAttribute('aria-valuetext', name + ', ' + txt); }
  $('#sunp').setAttribute('transform', `rotate(${a} 60 60)`); $('#sunp').classList.toggle('moon', !day);
}
function plaque(p) { $('#la').textContent = p.la; $('#en').textContent = p.en; $('#when').textContent = p.when; $('#tx').textContent = p.tx; $('#velb').hidden = !p.vel; for (const b of document.querySelectorAll('#strip button')) { const on = b.dataset.id === p.id; b.setAttribute('aria-current', on); if (on) { const s = $('#strip'); s.scrollTo({ left: b.offsetLeft - s.clientWidth / 2 + b.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' }); } } }
const TOUR = ['city', 'jupiter', 'saturn', 'forum', 'trajan', 'pantheon', 'oculus', 'arena', 'maxentius', 'constantine', 'venus', 'circus', 'palatine', 'marcellus', 'night'].map(i => PLACES.find(p => p.id === i)); let ti = 0, tw = 0;
const THOURS = { city: 6.3, jupiter: 7, saturn: 7.7, forum: 8.8, trajan: 9.8, pantheon: 10.3, oculus: 10.9, arena: 13.4, maxentius: 14.4, constantine: 15.2, venus: 16, circus: 16.8, palatine: 17.7, marcellus: 18.3, night: 20.4 };
function tourGo() { const p = TOUR[ti]; goTo({ ...p, h: THOURS[p.id] }, 5); state.place = p; tw = 0; }
function startTour() { state.tour = true; ti = 0; document.body.classList.add('touring'); $('#tour').textContent = 'Stop the tour'; setHour(5.7); tourGo(); }
function stopTour() { if (!state.tour) return; state.tour = false; document.body.classList.remove('touring'); $('#tour').textContent = 'Take the tour'; }
function step(d) { stopTour(); const i = PLACES.findIndex(p => p.id === state.place?.id); goTo(PLACES[(i + d + PLACES.length) % PLACES.length]); }
const setVel = v => { state.vel = v; velarium(v, velGeo); velMesh.geometry.dispose(); velMesh.geometry = velGeo.geometry(); E.shK = ''; };

const LAB = [['colosseum', 60], ['circus', 34], ['venusRoma', 40], ['maxentius', 42], ['jupiter', 50], ['palace', 40], ['pantheon', 50], ['bathsCar', 46], ['bathsDio', 46], ['bathsTrajan', 42], ['fTrajan', 30], ['forum', 26], ['claudius', 34], ['marcellus', 40], ['mausHadrian', 52], ['mausAugustus', 50], ['stadium', 26], ['pompey', 44], ['castra', 22], ['cestius', 42], ['septizodium', 36], ['serapis', 40], ['saepta', 20], ['curia', 28], ['julia', 34], ['castor', 34], ['vesta', 22], ['saturn', 30], ['severus', 28], ['aemilia', 32], ['lateran', 36], ['fPeace', 24], ['fAugustus', 40], ['ludus', 20]];
const LN = { colosseum: 'Colosseum', circus: 'Circus Maximus', venusRoma: 'Venus and Roma', maxentius: 'Basilica of Maxentius', jupiter: 'Jupiter Best and Greatest', palace: 'Imperial palace', pantheon: 'Pantheon', bathsCar: 'Baths of Caracalla', bathsDio: 'Baths of Diocletian', bathsTrajan: 'Baths of Trajan', fTrajan: 'Trajan’s Forum', forum: 'Roman Forum', claudius: 'Temple of Claudius', marcellus: 'Theatre of Marcellus', mausHadrian: 'Tomb of Hadrian', mausAugustus: 'Tomb of Augustus', stadium: 'Stadium of Domitian', pompey: 'Theatre of Pompey', castra: 'Praetorian camp', cestius: 'Pyramid of Cestius', septizodium: 'Septizodium', serapis: 'Temple of Serapis', saepta: 'Saepta Julia', curia: 'Senate House', julia: 'Basilica Julia', castor: 'Castor and Pollux', vesta: 'Temple of Vesta', saturn: 'Temple of Saturn', severus: 'Arch of Severus', aemilia: 'Basilica Aemilia', lateran: 'Lateran Basilica', fPeace: 'Temple of Peace', fAugustus: 'Forum of Augustus', ludus: 'Gladiator school' };
let labs = [], boxes = [], bN = 0, off = [0, 0];
const shown = e => e.getClientRects().length > 0;
function panels() { // where the panels are, so names keep clear of them and the subject sits in the open part of the screen
  boxes = ['#card', '#time', '#tools', 'nav', '#show'].map($).filter(shown).map(e => e.getBoundingClientRect()); const c = $('#card'); let x = 0, y = 0;
  if (shown(c)) { const r = c.getBoundingClientRect(), n = $('nav').getBoundingClientRect(); if (r.top > 60) y = (E.h - r.top) / 2 - 24; else { x = (r.right - (E.w - $('#time').getBoundingClientRect().left)) / 2; y = (E.h - n.top) / 2; } } panels.x = x; panels.y = y;
}
function frameShift(dt) { const k = dt > .5 || calm ? 1 : 1 - Math.exp(-dt * 3.5); off[0] += (panels.x - off[0]) * k; off[1] += (panels.y - off[1]) * k; if (Math.abs(off[0]) + Math.abs(off[1]) > .5) E.cam.setViewOffset(E.w, E.h, -off[0], off[1], E.w, E.h); else E.cam.clearViewOffset(); }
const small = new Set(['curia', 'julia', 'castor', 'vesta', 'saturn', 'severus', 'aemilia', 'ludus', 'fPeace', 'fAugustus', 'septizodium']);
function labels() {
  const on = state.labels && !state.walk && !fly && !['oculus', 'arena'].includes(state.place?.id), cam = E.cam.position, v = new THREE.Vector3(), used = []; for (const l of labs) { const d = cam.distanceTo(l.p); let ok = on && d < (l.s ? 620 : 2600) && d > 90; if (ok) { v.copy(l.p).project(E.cam); ok = v.z < 1 && Math.abs(v.x) < .97 && Math.abs(v.y) < .93; } if (ok) { const x = (v.x * .5 + .5) * E.w, y = (-v.y * .5 + .5) * E.h, hw = l.w / 2 + 6; if (x < hw || x > E.w - hw || y < 56) ok = false; for (const b of boxes) if (x + hw > b.left && x - hw < b.right && y > b.top - 4 && y - 56 < b.bottom) ok = false; if (ok) for (const u of used) if (Math.abs(u[0] - x) < (u[2] + l.w) / 2 + 10 && Math.abs(u[1] - y) < 30) { ok = false; break; } if (ok) { used.push([x, y, l.w]); l.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } } if (ok !== l.on) { l.on = ok; l.e.style.opacity = ok ? 1 : 0; l.e.style.visibility = ok ? 'visible' : 'hidden'; } }
}

function ui() {
  $('#strip').innerHTML = PLACES.map(p => `<button data-id="${p.id}"><b>${p.la}</b><span>${p.en}</span></button>`).join(''); $('#strip').onclick = e => { const b = e.target.closest('button'); if (b) { stopTour(); goTo(PLACES.find(p => p.id === b.dataset.id)); } };
  $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#tour').onclick = () => state.tour ? stopTour() : startTour(); $('#walk').onclick = () => state.walk ? exitWalk() : enterWalk(); $('#leave').onclick = exitWalk;
  if (window.name === 'rome-model') for (const b of document.querySelectorAll('.back')) { b.hidden = false; b.onclick = () => parent.postMessage('rome:pictures', '*'); }
  $('#labb').onclick = e => { state.labels = !state.labels; e.currentTarget.setAttribute('aria-pressed', state.labels); }; $('#flow').onclick = e => { state.flow = !state.flow; e.currentTarget.setAttribute('aria-pressed', state.flow); e.currentTarget.textContent = state.flow ? 'Hold the sun' : 'Let time pass'; };
  $('#vel').oninput = e => setVel(+e.target.value / 100); const clean = v => { document.body.classList.toggle('clean', v); }; $('#hide').onclick = () => clean(true); $('#show').onclick = () => clean(false);
  // sundial
  const d = $('#dial'), set = e => { const r = d.getBoundingClientRect(), a = (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) / D2R + 360) % 360, len = SUNSET - SUNRISE; stopTour(); if (fly) fly.h1 = fly.h0 = a > 180 ? SUNRISE + (a - 180) / 180 * len : SUNSET + a / 180 * (24 - len); setHour(a > 180 ? SUNRISE + (a - 180) / 180 * len : SUNSET + a / 180 * (24 - len)); };
  d.onpointerdown = e => { d.setPointerCapture(e.pointerId); set(e); d.onpointermove = set; }; d.onpointerup = d.onpointercancel = () => { d.onpointermove = null; }; d.onkeydown = e => { const k = { ArrowRight: .25, ArrowUp: .25, ArrowLeft: -.25, ArrowDown: -.25 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); setHour(state.hour + k); } };
  for (let i = 0, s = ''; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI, c = Math.cos(a), n = Math.sin(a); s += `<line x1="${60 + c * 20}" y1="${60 + n * 20}" x2="${60 + c * 45}" y2="${60 + n * 45}"/>`; if (i === 12) $('#rays').innerHTML = s; }
  addEventListener('keydown', e => { if (e.target.matches?.('input')) return; keys.add(e.code); if (state.walk) { if (e.code.startsWith('Arrow')) e.preventDefault(); if (e.code === 'Escape') exitWalk(); } else if (e.code === 'ArrowRight') step(1); else if (e.code === 'ArrowLeft') step(-1); else if (e.code === 'Escape') { stopTour(); clean(false); } }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  for (const [id, c] of [['#fwd', 'go'], ['#bwd', 'back']]) { const b = $(id); b.onpointerdown = e => { b.setPointerCapture(e.pointerId); keys.add(c); }; b.onpointerup = b.onpointercancel = () => keys.delete(c); b.oncontextmenu = e => e.preventDefault(); }
  const cv = $('canvas'); let drag = null; cv.addEventListener('pointerdown', e => { state.drift = -1e9; if (state.tour) stopTour(); if (fly) { fly = null; ctl.enabled = true; } if (state.walk) { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); } }); cv.addEventListener('pointermove', e => { if (state.walk && drag) { W.yaw -= (e.clientX - drag[0]) * .16; W.pitch = clamp(W.pitch + (e.clientY - drag[1]) * .14, -60, 80); drag = [e.clientX, e.clientY]; } }); cv.addEventListener('pointerup', () => { drag = null; }); cv.addEventListener('wheel', () => { state.drift = -1e9; if (state.tour) stopTour(); }, { passive: true });
  labs = LAB.map(([id, h]) => { const s = SITE[id], e = document.createElement('button'); e.className = 'lab'; e.innerHTML = `<span>${LN[id]}</span>`; e.tabIndex = -1; $('#labels').append(e); const p = new THREE.Vector3(s.x, s.y + h, s.z); e.onclick = () => { stopTour(); const k = PLACES.find(q => q.id === ({ venusRoma: 'venus', bathsCar: 'caracalla', palace: 'palatine', fTrajan: 'trajan' }[id] || id)); goTo(k || { id, la: LN[id], en: '', when: '', tx: '', h: state.hour, v: [s.x, s.y + 12, s.z, 140, 24, Math.hypot(s.w, s.d) * 1.25 + 40] }); }; return { p, e, on: true, s: small.has(id), w: 0 }; }); requestAnimationFrame(() => labs.forEach(l => { l.w = l.e.firstChild.offsetWidth; }));
}

// ------------------------------------------------------------------ frame loop
let fT = 0, fN = 0, warm = 0, detail = low ? .5 : 1; const resize = () => { const h = E.size(innerWidth, innerHeight); life.puffM.uniforms.uPx.value = h * 1.3; };
function render(dt, t) {
  U.uTime.value = t; if (fly) flyStep(dt); else if (state.walk) walkStep(dt); else { if (state.tour) { tw += dt; if (tw > 8.5) { ti++; if (ti >= TOUR.length) stopTour(); else tourGo(); } } if (!calm && !fly && (state.drift = (state.drift ?? 0) + dt) > .6) { const v = viewNow(); v[3] += dt * (state.place?.id === 'oculus' ? 1.2 : .8) * smooth(.6, 3, state.drift); applyView(v); } else ctl.update(); }
  if (state.flow && !fly) setHour(state.hour + dt * .22); E.setHour(state.hour); const c = E.cam, g = Math.max(heightAt(c.position.x, c.position.z), WATER) + 1.5; if (c.position.y < g) c.position.y = g;
  if (bN++ % 15 === 0 || bN < 4) panels(); frameShift(dt);
  const dist = c.position.distanceTo(ctl.target), hg = Math.max(2, c.position.y - g); c.near = state.walk ? .25 : clamp(Math.min(dist * .04, hg * .25), .3, 14); c.updateProjectionMatrix(); c.updateMatrixWorld();
  for (const l of lods) { const n = c.position.distanceTo(l.s.center) - l.s.radius < l.d * detail; l.near.visible = n; l.far.visible = !n; }
  state.beam.visible = c.position.distanceTo(state.beam.material.uniforms.uP.value) < 60; const f = ctl.target; E.shadows(state.walk ? f : f, state.walk ? 115 : dist); life.update(t, c); E.frame(dt); labels();
}
function loop(now) { requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, .1); fT += Math.max(0, now - last); last = now; if (document.hidden) { fT = 0; return; } render(dt, now / 1000); if (++fN >= 45) { const a = fT / fN; fN = fT = 0; if (++warm > 1) { if (a > 26 && E.scale > .5) { E.scale = Math.max(.5, E.scale * .85); resize(); } else if (a > 34 && E.shade.enabled) E.shade.enabled = false; else if (a > 34 && detail > .15) detail *= .6; else if (a < 12.5 && E.scale < 1) { E.scale = Math.min(1, E.scale * 1.1); resize(); } } } }

(async () => {
  try {
    ui(); $('canvas').addEventListener('webglcontextlost', () => { $('#load p').textContent = 'The graphics stopped, probably for lack of memory. Reload the page to start again.'; $('#load').classList.add('err'); document.body.classList.remove('ready'); }); await build(); ctl = new OrbitControls(E.cam, $('canvas')); Object.assign(ctl, { enableDamping: true, dampingFactor: .07, minDistance: 8, maxDistance: 3600, maxPolarAngle: 1.62, zoomSpeed: .8, rotateSpeed: .55, screenSpacePanning: false }); addEventListener('resize', resize); resize();
    const p = PLACES[0], h = PLACES.find(q => '#' + q.id === location.hash); setHour(p.h); state.place = p; plaque(p); $('#en').textContent = 'Rome, 21 April AD 320'; $('#tx').textContent = 'It is the city’s 1,072nd birthday, and there are games. The great buildings follow the archaeological map of the city at full size, with invented houses filling the streets between. Drag to look around, scroll or pinch to move closer.'; applyView(fitView(p.v)); await say(98, 'Opening the gates');
    if (Q.has('test')) { window.R = { lods, fine: () => { detail = 6; life.fine = 4; life.H.geometry = horseFine(); for (const [m, d] of life.casts) { m.castShadow = true; if (d) m.customDepthMaterial = d; } E.sun.shadow.mapSize.setScalar(8192); E.sun.shadow.map?.dispose(); E.sun.shadow.map = null; const s = E.shade; s.res = innerWidth * devicePixelRatio > 2600 ? .5 : 1; s.a.material.defines.N = 32; s.a.material.needsUpdate = true; E.shK = ''; resize(); }, kill: () => { fly = null; ctl.enabled = true; }, E, life, state, render, applyView, setHour, goTo, PLACES, fitView, stats, ctl, setVel, enterWalk, exitWalk, floorAt, SOLID, walkStep, keys, spot, W, resize, THREE, labels }; render(.016, 40); document.body.classList.add('ready'); return; }
    render(.016, performance.now() / 1000); document.body.classList.add('ready'); last = performance.now(); requestAnimationFrame(loop); if (h) goTo(h);
  } catch (e) { console.error(e); $('#load p').textContent = 'This page needs WebGL 2, and it did not start here. Try a current version of Chrome, Edge, Firefox or Safari.'; $('#load').classList.add('err'); }
})();
