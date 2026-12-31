// The ground: hills, river bed, levelled building sites, and the painted ground map (paving, dirt, grass, sand).
import * as THREE from 'three';
import { clamp, lerp, smooth, sdPoly, sdLine, curve, fbm, vnoise, Geo, M, C, TAU } from './util.js';
import { SITES, HILLS, TIBER, ISLAND, CITY, ROADS, GARDENS, WALL, WALL2, WALL3 } from './sites.js';

export const X0 = -3300, Z0 = -3150, SIZE = 6000, N = 500, STEP = SIZE / N, WATER = 7;
export const H = new Float32Array((N + 1) * (N + 1));
export const river = curve(TIBER, 30);
export const roads = ROADS.map(([p, w, n]) => ({ p: curve(p, 16), w, n }));
const boxes = P => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of P) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b, c, d]; };

export function islandD(x, z) { const c = Math.cos(ISLAND.rot), s = Math.sin(ISLAND.rot), dx = x - ISLAND.x, dz = z - ISLAND.z; return Math.hypot((dx * c + dz * s) / ISLAND.a, (-dx * s + dz * c) / ISLAND.b); }
export const riverHalf = (x, z) => 47 + 40 * Math.exp(-(((x - ISLAND.x) ** 2 + (z - ISLAND.z) ** 2) / 170 ** 2));

function rawHeight(x, z) {
  let h = 14.5 + smooth(-760, 60, x) * 7 + smooth(300, 1150, x) * 24 + (fbm(x / 260, z / 260) - .5) * 5;
  h += smooth(1200, 2600, Math.max(Math.abs(x + 200), Math.abs(z + 100))) * 14 * fbm(x / 700 + 3, z / 700);
  const wob = (vnoise(x / 70, z / 70) - .5) * 34;
  for (const k of HILLS) {
    if (!k.b) k.b = boxes(k.P);
    if (x < k.b[0] - k.f * 1.6 || x > k.b[2] + k.f * 1.6 || z < k.b[1] - k.f * 1.6 || z > k.b[3] + k.f * 1.6) continue;
    const sd = sdPoly(k.P, x, z) + wob * clamp(k.f / 90, .25, 1), t = smooth(k.f, -k.f * .45, sd);
    if (t > 0) h = Math.max(h, lerp(h, k.h + (fbm(x / 90, z / 90) - .5) * 3, t));
  }
  return h;
}
export function siteDist(s, x, z) { // distance outside the site footprint (0 inside)
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw), dx = x - s.x, dz = z - s.z, lx = dx * c - dz * n, lz = dx * n + dz * c;
  if (s.ell) { const q = Math.hypot(lx / (s.w / 2), lz / (s.d / 2)); return Math.max(0, (q - 1) * Math.min(s.w, s.d) / 2); }
  return Math.hypot(Math.max(0, Math.abs(lx) - s.w / 2), Math.max(0, Math.abs(lz) - s.d / 2));
}

export function buildHeights() {
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = rawHeight(X0 + i * STEP, Z0 + j * STEP);
  // roads smooth the slope they climb
  // building sites: level pad, short blend
  const big = [...SITES].sort((a, b) => b.w * b.d - a.w * a.d);
  for (const s of big) {
    const R = Math.hypot(s.w, s.d) / 2 + 40, B = 22;
    for (let j = Math.max(0, Math.floor((s.z - R - Z0) / STEP)); j <= Math.min(N, (s.z + R - Z0) / STEP); j++) for (let i = Math.max(0, Math.floor((s.x - R - X0) / STEP)); i <= Math.min(N, (s.x + R - X0) / STEP); i++) {
      const d = siteDist(s, X0 + i * STEP, Z0 + j * STEP), t = 1 - smooth(4, B, d), k = j * (N + 1) + i;
      if (t > 0) H[k] = lerp(H[k], s.y - .6, t);
    }
  }
  // river
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = X0 + i * STEP, z = Z0 + j * STEP; if (x > -780) break;
    const d = sdLine(river, x, z), hw = riverHalf(x, z); if (d > hw + 60) continue;
    const k = j * (N + 1) + i, isl = islandD(x, z), bank = Math.min(H[k], 13.5);
    let h = lerp(1.5, bank, smooth(hw + 4, hw + 17, d)); h = d > hw + 17 ? lerp(bank, H[k], smooth(hw + 17, hw + 60, d)) : h;
    if (isl < 1) h = Math.max(h, lerp(12.2, 1.5, smooth(.55, .8, isl)));
    H[k] = h;
  }
}
export function heightAt(x, z) {
  const fx = clamp((x - X0) / STEP, 0, N - .001), fz = clamp((z - Z0) / STEP, 0, N - .001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * (N + 1) + i;
  const a = H[k], b = H[k + 1], c = H[k + N + 1], d = H[k + N + 2];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); // same diagonal as the mesh
}

const farH = (x, z) => { // landscape beyond the map: rolling Campagna, then the Alban and Tiburtine hills
  const r = Math.hypot(x + 300, z + 150), a = Math.atan2(z, x);
  let h = 20 + fbm(x / 900 + 7, z / 900) * 34;
  const alb = Math.exp(-(((a - 1.02) / .34) ** 2)), tib = Math.exp(-(((a + .35) / .75) ** 2)), sab = Math.exp(-(((a + 1.5) / .5) ** 2));
  const m = smooth(6500, 13500, r) * (1 - .5 * smooth(14000, 20000, r));
  h += m * (alb * 820 * (.72 + .5 * fbm(a * 7, r / 5000)) + tib * 900 * (.45 + .9 * fbm(a * 9 + 4, r / 4000)) + sab * 420 * fbm(a * 8, 2));
  return h;
};

export function buildTerrain(mat) {
  const grp = new THREE.Group(), T = 5, per = N / T;
  for (let tj = 0; tj < T; tj++) for (let ti = 0; ti < T; ti++) {
    const n = per + 1, P = new Float32Array(n * n * 3), Q = new Float32Array(n * n * 3), I = new Uint16Array(per * per * 6); let q = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const gi = ti * per + i, gj = tj * per + j, k = gj * (N + 1) + gi, a = (j * n + i) * 3;
      P[a] = X0 + gi * STEP; P[a + 1] = H[k]; P[a + 2] = Z0 + gj * STEP;
      const l = H[k - (gi > 0 ? 1 : 0)], r = H[k + (gi < N ? 1 : 0)], u = H[k - (gj > 0 ? N + 1 : 0)], d = H[k + (gj < N ? N + 1 : 0)];
      const nx = l - r, ny = STEP * 2, nz = u - d, L = Math.hypot(nx, ny, nz); Q[a] = nx / L; Q[a + 1] = ny / L; Q[a + 2] = nz / L;
    }
    for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) { const a = j * n + i; I[q++] = a; I[q++] = a + n; I[q++] = a + 1; I[q++] = a + 1; I[q++] = a + n; I[q++] = a + n + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; grp.add(m);
  }
  // outer land: square rings growing outward
  const cx = X0 + SIZE / 2, cz = Z0 + SIZE / 2, seg = 160, rings = 26, P = [], I = [];
  for (let r = 0; r <= rings; r++) { const R = SIZE / 2 * Math.pow(7.2, r / rings); for (let s = 0; s <= seg; s++) {
    const a = s / seg * TAU, c = Math.cos(a), n = Math.sin(a), k = lerp(1 / Math.max(Math.abs(c), Math.abs(n)), 1, smooth(0, 8, r)), x = cx + c * R * k, z = cz + n * R * k;
    P.push(x, r === 0 ? heightAt(x, z) : lerp(heightAt(x, z), farH(x, z), smooth(0, 5, r)), z); } }
  for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) { const a = r * (seg + 1) + s, b = a + seg + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const far = new THREE.Mesh(g, mat); far.frustumCulled = false; grp.add(far);
  return grp;
}

// ---------------------------------------------------------------- painted maps
export const MAP = 2048, PX = MAP / SIZE;
export const toPx = (x, z) => [(x - X0) * PX, (z - Z0) * PX];
const cv = () => { const c = document.createElement('canvas'); c.width = c.height = MAP; return c.getContext('2d', { willReadFrequently: true }); };
const path = (c, P, close) => { c.beginPath(); P.forEach(([x, z], i) => { const q = toPx(x, z); i ? c.lineTo(...q) : c.moveTo(...q); }); if (close) c.closePath(); };
export function siteShape(c, s, m) { c.save(); c.translate(...toPx(s.x, s.z)); c.rotate(-s.yaw); const w = (s.w + m * 2) * PX, d = (s.d + m * 2) * PX; c.beginPath(); if (s.ell) c.ellipse(0, 0, w / 2, d / 2, 0, 0, TAU); else c.rect(-w / 2, -d / 2, w, d); c.fill(); c.restore(); }

export function buildMaps() {
  // splat: r = paving, g = grass, b = dirt / sand
  const s = cv(); s.fillStyle = 'rgb(0,255,0)'; s.fillRect(0, 0, MAP, MAP);
  s.lineJoin = s.lineCap = 'round';
  path(s, CITY, 1); s.fillStyle = 'rgb(96,24,150)'; s.fill();
  s.filter = 'blur(6px)'; s.fillStyle = 'rgb(0,235,30)'; for (const g of GARDENS) { path(s, g, 1); s.fill(); } s.filter = 'none';
  s.strokeStyle = 'rgb(20,60,200)'; path(s, river); s.lineWidth = 124 * PX; s.stroke();
  for (const r of roads) { path(s, r.p); s.strokeStyle = 'rgb(120,20,130)'; s.lineWidth = (r.w + 9) * PX; s.stroke(); s.strokeStyle = 'rgb(255,0,0)'; s.lineWidth = r.w * PX; s.stroke(); }
  s.fillStyle = 'rgb(215,0,45)'; path(s, [[-185, -30], [-90, -130], [120, -100], [150, 60], [50, 140], [-110, 150], [-200, 130]], 1); s.fill(); for (const q of SITES) siteShape(s, q, 7);

  // mask: 0 free, 255 blocked for houses; 128 = green (trees welcome)
  const m = cv(); m.fillStyle = '#ff0000'; m.fillRect(0, 0, MAP, MAP); m.lineJoin = m.lineCap = 'round';
  path(m, CITY, 1); m.fillStyle = '#000'; m.fill();
  m.fillStyle = '#ff8000'; for (const g of GARDENS) { path(m, g, 1); m.fill(); }
  m.strokeStyle = '#ffffff'; path(m, river); m.lineWidth = 118 * PX; m.stroke();
  m.save(); m.translate(...toPx(ISLAND.x, ISLAND.z)); m.beginPath(); m.arc(0, 0, 100 * PX, 0, TAU); m.fillStyle = '#fff'; m.fill(); m.restore();
  for (const w of [WALL, WALL2, WALL3]) { path(m, w); m.lineWidth = 34 * PX; m.stroke(); }
  for (const r of roads) { path(m, r.p); m.lineWidth = (r.w + 1) * PX; m.stroke(); }
  m.fillStyle = '#fff'; for (const q of SITES) siteShape(m, q, q.id === 'colosseum' ? 14 : 5);
  // the open square round the Colosseum, and the slope of the Palatine above the circus
  path(m, [[-175, -10], [-70, -120], [110, -90], [135, 60], [40, 130], [-120, 120], [-190, 120]], 1); m.fill();
  return { splat: s, mask: m };
}
export class Mask {
  constructor(c) { this.c = c; this.d = c.getImageData(0, 0, MAP, MAP).data; }
  at(x, z) { const i = Math.floor((x - X0) * PX), j = Math.floor((z - Z0) * PX); if (i < 0 || j < 0 || i >= MAP || j >= MAP) return 3; const k = (j * MAP + i) * 4; return this.d[k + 2] > 90 ? 2 : this.d[k + 1] > 60 ? 1 : this.d[k] > 90 ? 3 : 0; } // 0 free, 1 garden, 2 blocked, 3 outside walls
  block(x, z, r) { const i0 = Math.floor((x - r - X0) * PX), i1 = Math.floor((x + r - X0) * PX), j0 = Math.floor((z - r - Z0) * PX), j1 = Math.floor((z + r - Z0) * PX); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (i >= 0 && j >= 0 && i < MAP && j < MAP) this.d[(j * MAP + i) * 4 + 2] = 255; }
}
