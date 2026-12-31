// The fabric of the city: some twenty thousand houses and tenements, trees, awnings, lamps, tombs along the roads.
import * as THREE from 'three';
import { SOLID, Geo, M, C, TAU, rng, clamp, lerp, vnoise, sdPoly, rgb, smooth } from './util.js';
import { CITY, GARDENS, HILLS, SITES } from './sites.js';
import { heightAt, roads, siteDist, riverHalf, river, H, N, STEP, X0, Z0, SIZE, WATER } from './terrain.js';
import { hip, gable, ringRoof } from './kit.js';

const W = '#ffffff';
const base = (g, x, z, w, d) => g.box(x, -.5, z, w, .5, d, M.WALL, W, { top: false });
const topped = (g, h, f) => { const a = g.nv; f(); for (let i = a; i < g.nv; i++) g.T[i * 3 + 2] += 2 * Math.round(h * 50); }; // tells the shader where the eaves are, so no window is cut by them
const block = (g, x, z, w, d, h) => topped(g, h, () => g.box(x, 0, z, w, h, d, M.WALL, W, { top: false }));
const mk = f => { const g = new Geo(256); f(g); return g.geometry(); };
const slope = (g, x, y, z, w, d, h, ax, ov = .035) => { const o = { m: M.TILE, c: C.tile, ov, t: .02, ped: false, wc: W }; // light gable: two slopes + two triangles
  const a = (ax ? d : w) / 2, b = (ax ? w : d) / 2, p = (s, y0, l) => ax ? [x + l, y0, z + s] : [x + s, y0, z - l], e = a + ov, yy = y - ov * h / a, L = b + ov;
  g.quad(p(e, yy, -L), p(e, yy, L), p(0, y + h, L), p(0, y + h, -L), M.TILE, C.tile); g.quad(p(-e, yy, L), p(-e, yy, -L), p(0, y + h, -L), p(0, y + h, L), M.TILE, C.tile); g.tri(p(a, y, b), p(-a, y, b), p(0, y + h, b), M.WALL, W); g.tri(p(-a, y, -b), p(a, y, -b), p(0, y + h, -b), M.WALL, W); };
const ho = { ov: .035 };
export const HOUSES = [
  mk(g => { base(g, 0, 0, 1, 1); block(g, 0, 0, 1, 1, 1); slope(g, 0, 1, 0, 1, 1, .24, 1); }),
  mk(g => { base(g, 0, 0, 1, 1); block(g, 0, 0, 1, 1, 1); hip(g, 0, 1, 0, 1, .999, .22, ho); }),
  mk(g => { base(g, 0, 0, 1, 1); block(g, 0, 0, 1, 1, 1); // tenement round a light well
    const i = .32, o = i / 2; topped(g, 1, () => { g.quad([o, .2, -o], [o, .2, o], [o, 1, o], [o, 1, -o].map(v => v), M.WALL, W); g.quad([-o, .2, o], [-o, .2, -o], [-o, 1, -o], [-o, 1, o], M.WALL, W); g.quad([o, .2, o], [-o, .2, o], [-o, 1, o], [o, 1, o], M.WALL, W); g.quad([-o, .2, -o], [o, .2, -o], [o, 1, -o], [-o, 1, -o], M.WALL, W); }); g.quad([-o, .2, o], [o, .2, o], [o, .2, -o], [-o, .2, -o], M.PAVE, C.basalt);
    ringRoof(g, 1.07, 1.07, .985, .66, .66, 1.16); ringRoof(g, .66, .66, 1.16, .29, .29, .99); }),
  mk(g => { base(g, 0, 0, 1, 1); block(g, -.21, 0, .58, 1, 1); slope(g, -.21, 1, 0, .58, 1, .17, 0); block(g, .29, 0, .42, 1, .66); g.quad([.08, .82, .53], [.535, .64, .53], [.535, .64, -.53], [.08, .82, -.53], M.TILE, C.tile); g.tri([.08, .66, .5], [.5, .66, .5], [.08, .82, .5], M.WALL, W); g.tri([.5, .66, -.5], [.08, .66, -.5], [.08, .82, -.5], M.WALL, W); }),
  mk(g => { base(g, 0, 0, 1, 1); topped(g, 1, () => g.box(0, 0, 0, 1, 1, 1, M.WALL, W, { tm: M.PAVE, tc: '#c4a884' })); for (const s of [-1, 1]) { g.box(0, 1, s * .485, 1, .07, .03, M.PAINT, C.stucco); g.box(s * .485, 1, 0, .03, .07, .94, M.PAINT, C.stucco); } block(g, -.2, -.18, .5, .52, 1.24); slope(g, -.2, 1.24, -.18, .5, .52, .11, 1); }),
  mk(g => { base(g, 0, 0, 1, 1); block(g, 0, 0, 1, 1, 1); // domus: atrium at the front, peristyle garden behind
    const R = (x, z, w, d, iw, id, y0, y1, y2, fl, fc) => { g.push(x, 0, z); ringRoof(g, w + .04, d + .04, y0, (w + iw) / 2, (d + id) / 2, y1); ringRoof(g, (w + iw) / 2, (d + id) / 2, y1, iw, id, y2); g.quad([-iw / 2, .1, id / 2], [iw / 2, .1, id / 2], [iw / 2, .1, -id / 2], [-iw / 2, .1, -id / 2], fl, fc); g.pop(); };
    R(0, .27, 1, .46, .2, .12, 1, 1.24, 1.06, M.POOL, C.pool); R(0, -.23, 1, .54, .56, .26, 1, 1.2, .9, M.GRASS, C.grass);
    for (const [x, z] of [[-.2, -.18], [0, -.26], [.2, -.2]]) g.blob(x, .55, z, .07, .4, .07, M.LEAF, '#4c6331', 5, 4); }),
];
const PLASTER = ['#ead8b4', '#e6cc9c', '#dcb67c', '#d6a468', '#efe3c8', '#e2c3a0', '#cf9a72', '#c98a62', '#f1e8d6', '#d9c4a0', '#b9694a', '#e8d2a6', '#c77f58', '#e3b98c'];

export function buildHouses(mask, inst) {
  const rnd = rng(320), seeds = [], cells = new Map(), counts = [0, 0, 0, 0, 0, 0]; let n = 0;
  for (let x = -2700; x < 2050; x += 330) for (let z = -2650; z < 2050; z += 330) seeds.push({ x: x + rnd.r(-110, 110), z: z + rnd.r(-110, 110) });
  const wall = (x, z, lw, ld, c, q) => { const n = Math.ceil(lw / .7), m = Math.ceil(ld / .7); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = (i / n - .5) * lw, b = (j / m - .5) * ld; SOLID.set(x + a * c - b * q, z + a * q + b * c); } };
  const place = (t, wx, wz, lw, ld, h, yaw, lo, dist) => { const key = t + '|' + Math.floor(wx / 900) + '|' + Math.floor(wz / 900); let b = cells.get(key); if (!b) cells.set(key, b = { t, m: [], c: [] }); const cy = Math.cos(yaw), sy = Math.sin(yaw), w = lw - .15; b.m.push(cy * w, 0, -sy * w, 0, 0, h, 0, 0, sy * ld, 0, cy * ld, 0, wx, lo + .1, wz, 1); const p = rgb(rnd.pick(PLASTER)), k = rnd.r(.86, 1.06); b.c.push((p[0] / 255 * k) ** 2.2, (p[1] / 255 * k) ** 2.2, (p[2] / 255 * k) ** 2.2); n++; };
  const near = (x, z) => { let b = 1e18, k = 0; for (let i = 0; i < seeds.length; i++) { const d = (seeds[i].x - x) ** 2 + (seeds[i].z - z) ** 2; if (d < b) { b = d; k = i; } } return k; };
  seeds.forEach((s, si) => { // each quarter lines up with the slope, or with the nearest road
    let br = 1e9, ang = rnd() * 1.5; for (const r of roads) for (let i = 1; i < r.p.length; i += 2) { const d = Math.hypot(r.p[i][0] - s.x, r.p[i][1] - s.z); if (d < br) { br = d; ang = Math.atan2(r.p[i][1] - r.p[i - 1][1], r.p[i][0] - r.p[i - 1][0]); } } if (br > 260) { const e = 40; ang = Math.atan2(heightAt(s.x, s.z + e) - heightAt(s.x, s.z - e), heightAt(s.x + e, s.z) - heightAt(s.x - e, s.z)); }
    s.a = ang; const c = Math.cos(ang), q = Math.sin(ang), R = 330; let bz = -R;
    while (bz < R) { const bd = rnd.r(30, 46), st = rnd() < .2 ? 7.5 : rnd.r(3.6, 5.6); let bx = -R + rnd() * 30;
      while (bx < R) { const bw = rnd.r(38, 78); // one city block: two rows of lots back to back
        for (const row of [0, 1]) { let x = 0; while (x < bw - 6) { const lw = Math.min(bw - x, rnd.r(11, 22)), ld = bd / 2 - rnd.r(0, 1.4), lx = bx + x + lw / 2, lz = bz + (row ? bd - ld / 2 : ld / 2); x += lw; if (lw < 7) continue;
          const wx = s.x + lx * c - lz * q, wz = s.z + lx * q + lz * c; if (near(wx, wz) !== si) continue; let ok = 1, lo = 1e9, hi = -1e9; for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const ax = wx + a * lw * .5 * c - b * ld * .5 * q, az = wz + a * lw * .5 * q + b * ld * .5 * c; if (mask.at(ax, az) !== 0) { ok = 0; break; } const h = heightAt(ax, az); lo = Math.min(lo, h); hi = Math.max(hi, h); }
          if (!ok || hi - lo > 10 || lo < 11) continue; const dist = Math.hypot(wx + 350, wz + 200), dens = 1.02 - smooth(1300, 2500, dist) * .42; if (rnd() > dens) continue;
          const g = heightAt(wx, wz), hill = smooth(30, 46, g), rich = hill * vnoise(wx / 180, wz / 180); let t, h; if (rich > .42 && lw > 13) { t = 5; h = rnd.r(4.6, 7); } else { const u = rnd(); t = u < .26 ? 0 : u < .5 ? 1 : u < .7 ? 2 : u < .86 ? 3 : 4; h = lerp(rnd.r(9, 19), rnd.r(5.5, 11), clamp(hill * .6 + smooth(1100, 2300, dist) * .6)); if (t === 2 && lw < 14) t = 1; }
          const key = t + '|' + Math.floor(wx / 900) + '|' + Math.floor(wz / 900); let b = cells.get(key); if (!b) cells.set(key, b = { t, m: [], c: [] }); const yaw = -ang + (row ? 0 : Math.PI), cy = Math.cos(yaw), sy = Math.sin(yaw), w = lw - .15; b.m.push(cy * w, 0, -sy * w, 0, 0, h, 0, 0, sy * ld, 0, cy * ld, 0, wx, lo + .1, wz, 1); const p = rgb(rnd.pick(PLASTER)), k = rnd.r(.86, 1.06); b.c.push((p[0] / 255 * k) ** 2.2, (p[1] / 255 * k) ** 2.2, (p[2] / 255 * k) ** 2.2); n++; counts[t]++; wall(wx, wz, lw, ld, c, q);
          if (dist < 1100 && t !== 5 && rnd() < .55) { const o = ld / 2 + .02, m = Math.floor(lw / 4.4), cc = [C.cloth, C.crimson, C.ochre, '#d9c08a', '#7e8f5c', '#c5714a', '#f0e6d0']; for (let i = 0; i < m; i++) if (rnd() < .6) { const a = -lw / 2 + (i + .5) * lw / m; inst.add('awning', null, wx + a * cy + o * sy, lo + 2.75, wz - a * sy + o * cy, 3.2, 1.3, 1.9, yaw, rnd.pick(cc)); } }
          for (let a = -1; a <= 1; a += .5) for (let b2 = -1; b2 <= 1; b2 += .5) mask.block(wx + a * lw * .42 * c - b2 * ld * .42 * q, wz + a * lw * .42 * q + b2 * ld * .42 * c, .6);
        } } bx += bw + (rnd() < .2 ? 7.5 : rnd.r(3.4, 5.4)); } bz += bd + st; } });
  // second pass: infill the gaps between quarters and along the slopes with smaller houses
  for (let z = -2600; z < 2000; z += 9.5) for (let x = -2600; x < 2000; x += 9.5) { const wx = x + rnd.r(-3, 3), wz = z + rnd.r(-3, 3); if (mask.at(wx, wz) !== 0) continue; const dist = Math.hypot(wx + 350, wz + 200); if (rnd() < smooth(1300, 2400, dist) * .5) continue; const s = seeds[near(wx, wz)], c = Math.cos(s.a), q = Math.sin(s.a), lw = rnd.r(9, 15), ld = rnd.r(8.5, 13); let ok = 1, lo = 1e9, hi = -1e9; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const ax = wx + (a * lw * .56) * c - b * ld * .56 * q, az = wz + a * lw * .56 * q + b * ld * .56 * c; if (mask.at(ax, az) !== 0) { ok = 0; break; } const h = heightAt(ax, az); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (!ok || hi - lo > 9 || lo < 11) continue; const g = heightAt(wx, wz); place([0, 1, 3, 4][Math.floor(rnd() * 4)], wx, wz, lw, ld, (hi - lo) * .6 + lerp(rnd.r(6, 14), rnd.r(5, 9), smooth(28, 44, g)), -s.a, lo, dist); wall(wx, wz, lw, ld, c, q); for (let a = -1; a <= 1; a += .5) for (let b = -1; b <= 1; b += .5) mask.block(wx + a * lw * .45 * c - b * ld * .45 * q, wz + a * lw * .45 * q + b * ld * .45 * c, .6); }
  return { cells, n, counts };
}
export function houseMeshes(cells, mat, group) { for (const b of cells.values()) { const m = new THREE.InstancedMesh(HOUSES[b.t], mat, 0); m.count = b.m.length / 16; m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(b.m), 16); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(b.c), 3); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.computeBoundingSphere(); group.add(m); } }

export function buildGreen(mask, inst) {
  const rnd = rng(44), put = (t, x, z, s) => inst.add(t, null, x, heightAt(x, z) - .1, z, s, s * rnd.r(.85, 1.15), s, rnd() * 6, null), free = (x, z) => mask.at(x, z);
  for (let i = 0; i < 60000; i++) { const cy = i < 34000, x = cy ? rnd.r(-2600, 2000) : rnd.r(X0, X0 + SIZE), z = cy ? rnd.r(-2550, 1950) : rnd.r(Z0, Z0 + SIZE), m = mask.at(x, z); if (cy && m === 3) continue; const n = vnoise(x / 130, z / 130); if (m === 2 || heightAt(x, z) < 11.5) continue;
    if (m === 1) { if (n > .3) put(rnd() < .4 ? 'pine' : rnd() < .5 ? 'cypress' : 'tree', x, z, rnd.r(.75, 1.2)); } else if (m === 0) { if (rnd() < .75) put(rnd() < .3 ? 'cypress' : rnd() < .5 ? 'pine' : 'tree', x, z, rnd.r(.6, .95)); } else if (n > .62 ? rnd() < .34 : rnd() < .045) put(rnd() < .35 ? 'pine' : 'tree', x, z, rnd.r(.7, 1.25)); }
  // slopes of the Palatine and Capitoline
  for (const h of HILLS.slice(0, 2).concat(HILLS.slice(8, 10))) { const P = h.P; for (let i = 0; i < 2200; i++) { const x = rnd.r(h.b[0] - 40, h.b[2] + 40), z = rnd.r(h.b[1] - 40, h.b[3] + 40), d = sdPoly(P, x, z), m = mask.at(x, z); if (m === 2 || d > 45 || d < -30) continue; put(rnd() < .4 ? 'cypress' : rnd() < .4 ? 'pine' : 'tree', x, z, rnd.r(.6, 1)); } }
  // tombs and suburbs along the roads outside the gates
  for (const r of roads) for (let i = 0; i < r.p.length - 1; i++) { const [x, z] = r.p[i], [a, b] = r.p[i + 1], L = Math.hypot(a - x, b - z), nx = -(b - z) / L, nz = (a - x) / L; for (const s of [-1, 1]) { const px = x + nx * s * (r.w / 2 + 9), pz = z + nz * s * (r.w / 2 + 9), m = mask.at(px, pz); if (m === 3 && heightAt(px, pz) > 11.5) { if (rnd() < .3) { const q = rnd.r(.6, 1.5); inst.add('tomb', null, px, heightAt(px, pz), pz, q, q * rnd.r(.8, 1.4), q, Math.atan2(nx * -s, nz * -s), null); } else if (rnd() < .5) put(rnd() < .5 ? 'cypress' : 'pine', px + nx * s * 4, pz + nz * s * 4, rnd.r(.8, 1.2)); } } }
}

export function buildLamps(inst, mask) { // torch positions -> light map + braziers
  const L = [], rnd = rng(12); const add = (x, z, r, s, b) => { L.push([x, z, r, s]); if (b) inst.add('brazier', null, x, b === true ? heightAt(x, z) + .6 : b, z, 1, 1, 1, 0, null); };
  for (const r of roads) for (let i = 0; i < r.p.length; i += 2) { const [x, z] = r.p[i]; if (Math.hypot(x + 350, z + 100) > 1900) continue; L.push([x + rnd.r(-4, 4), z + rnd.r(-4, 4), 26, .5]); }
  for (const s of SITES) { if (['castra', 'emporium', 'horrea', 'horrea2'].includes(s.id)) continue; const c = Math.cos(s.yaw), n = Math.sin(s.yaw), w = s.w / 2 - 3, d = s.d / 2 - 3, m = Math.max(1, Math.round(w / 16)), q = Math.max(1, Math.round(d / 16)); const P = (x, z, b) => { if (s.ell && s.id === 'colosseum') { return; } add(s.x + x * c + z * n, s.z - x * n + z * c, 24, .8, b); }; for (let i = -m; i <= m; i++) for (const e of [-1, 1]) P(i * w / m, e * d, 0); for (let i = -q + 1; i < q; i++) for (const e of [-1, 1]) P(e * w, i * d / q, 0); }
  const big = SITES.find(s => s.id === 'colosseum'); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; for (const [A, B, r, s] of [[52, 34, 34, 1.3], [76, 60, 26, .8], [106, 90, 17, 1.1]]) { const lx = Math.cos(a) * A, lz = Math.sin(a) * B, c = Math.cos(big.yaw), n = Math.sin(big.yaw); L.push([lx * c + lz * n, -lx * n + lz * c, r, s]); if (A === 106 && i % 2) inst.add('brazier', null, lx * c + lz * n, 22.1, -lx * n + lz * c, 1, 1, 1, 0, null); } } L.push([0, 0, 60, 1.4]);
  for (let i = 0; i < 9000; i++) { const x = rnd.r(-2100, 1500), z = rnd.r(-2100, 1600); if (sdPoly(CITY, x, z) < -20 && mask.at(x, z) === 2) L.push([x, z, rnd.r(10, 20), rnd.r(.12, .4)]); }
  return L;
}
export function lampTexture(L) { // r = torch light, g = ground height
  const S = 1536, k = S / SIZE, a = new Float32Array(S * S), d = new Uint8Array(S * S * 4);
  for (const [x, z, r, s] of L) { const cx = (x - X0) * k, cz = (z - Z0) * k, R = r * k * 1.6; for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(S - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(S - 1, cx + R); i++) { const q = 1 - ((i + .5 - cx) ** 2 + (j + .5 - cz) ** 2) / (R * R); if (q > 0) a[j * S + i] += s * q * q; } }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4; d[o] = 255 * (1 - Math.exp(-a[j * S + i])); const wx = X0 + (i + .5) / k, wz = Z0 + (j + .5) / k; d[o + 1] = clamp((wx * wx + wz * wz < 7600 ? 44 : heightAt(wx, wz)) / 128) * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function boats(inst) { const rnd = rng(5), out = []; for (let i = 14; i < river.length - 20; i += 3) { const [x, z] = river[i], [a, b] = river[i + 1]; if (Math.hypot(x + 1205, z + 34) < 190 || z < -2400) continue; const n = rnd() < .45 ? 2 : 1, L = Math.hypot(a - x, b - z); for (let q = 0; q < n; q++) { const o = rnd.r(-34, 34); out.push([x - (b - z) / L * o, z + (a - x) / L * o, Math.atan2(a - x, b - z) + rnd.r(-.15, .15)]); } } for (const [x, z, y] of out) inst.add('boat', null, x, WATER - .2, z, 1, 1, 1, y, null); }
