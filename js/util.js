// Shared helpers: coordinates, random numbers, a growable geometry builder and an instance collector.
// World space: 1 unit = 1 metre, x = east, z = south, y = metres above sea level, origin = centre of the Colosseum.
import * as THREE from 'three';

export const M = { MARBLE:0, ASHLAR:1, BRICK:2, TILE:3, GOLD:4, DARK:5, PAVE:6, SAND:7, GRASS:8, PAINT:9, CLOTH:10,
  POOL:11, WOOD:12, FLUTE:13, LEAF:14, STEPS:15, WALL:20, ARCHWIN:21, GLOW:22, RELIEF:23, SKIN:24, BRONZE:25, FRIEZE:26, FLESH:27 };

export const C = { marble:'#ebe2d0', white:'#f5efe2', trav:'#dac8a4', trav2:'#c9b48c', grey:'#b5aea2', stucco:'#e4cfa8',
  ochre:'#d19a55', red:'#98392a', brick:'#ab7c60', tile:'#b4704e', tileM:'#d9d0bf', gold:'#f0bb55', dark:'#1d1611',
  blue:'#3b608f', pave:'#b9ab8c', sand:'#dcc08e', grass:'#72723f', pool:'#2f7480', granite:'#a39a92', rosa:'#b27262',
  giallo:'#dcbf8e', porph:'#6d2f3c', verde:'#5d7d68', wood:'#6e4b30', cloth:'#ead9b4', crimson:'#a3222b', basalt:'#7b756c' };

export const LL = (lat, lon) => [(lon - 12.4922) * 82870, (41.8902 - lat) * 111070];
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2, D2R = Math.PI / 180;

export function rng(seed) {
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (a, b) => a + (b - a) * f();
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}
export function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vnoise(x, y) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v);
}
export const fbm = (x, y) => vnoise(x, y) * .5 + vnoise(x * 2.1 + 5, y * 2.1) * .28 + vnoise(x * 4.3, y * 4.3 + 9) * .15 + vnoise(x * 9, y * 9) * .07;

const cc = {};
export const rgb = h => cc[h] || (cc[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
export const tint = (h, k) => '#' + rgb(h).map(v => Math.round(clamp(v * k, 0, 255)).toString(16).padStart(2, '0')).join('');

export function sdPoly(P, x, z) { // signed distance to polygon, negative inside
  let d = 1e18, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[i], [bx, bz] = P[j], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az;
    const t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez)), dx = wx - ex * t, dz = wz - ez * t;
    d = Math.min(d, dx * dx + dz * dz);
    const a = z >= az, b = z < bz, c = ex * wz > ez * wx;
    if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * Math.sqrt(d);
}
export function sdLine(P, x, z) {
  let d = 1e18;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az;
    const t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez)), dx = wx - ex * t, dz = wz - ez * t;
    d = Math.min(d, dx * dx + dz * dz);
  }
  return Math.sqrt(d);
}
export function curve(P, step = 20) { // smooth a polyline into evenly spaced points
  const c = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
  const n = Math.max(2, Math.round(c.getLength() / step));
  return c.getSpacedPoints(n).map(v => [v.x, v.z]);
}

// coarse floor plan of everything too solid to walk through: one bit per square metre
const SW = 6000, SX = 3300, SZ = 3150;
export const SOLID = {
  d: new Uint8Array(SW * SW / 8),
  set(x, z) { const i = Math.floor(x + SX), j = Math.floor(z + SZ); if (i >= 0 && j >= 0 && i < SW && j < SW) { const k = j * SW + i; this.d[k >> 3] |= 1 << (k & 7); } },
  at(x, z) { const i = Math.floor(x + SX), j = Math.floor(z + SZ), k = j * SW + i; return i >= 0 && j >= 0 && i < SW && j < SW && (this.d[k >> 3] >> (k & 7) & 1) === 1; },
};

// ---------------------------------------------------------------- geometry builder
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4();
export class Geo {
  constructor(n = 4096) {
    this.nv = 0; this.ni = 0; this.cap = n; this.icap = n * 2;
    this.P = new Float32Array(n * 3); this.N = new Int8Array(n * 4); this.K = new Uint8Array(n * 4); this.T = new Float32Array(n * 3); this.I = new Uint32Array(n * 2);
    this.X = new THREE.Matrix4(); this.stack = []; this.inst = null;
  }
  push(x = 0, y = 0, z = 0, yaw = 0, pitch = 0) { this.stack.push(this.X.clone()); _m.makeRotationY(yaw); if (pitch) _m.multiply(_r.makeRotationX(pitch)); _m.setPosition(x, y, z); this.X.multiply(_m); return this; }
  pop() { this.X = this.stack.pop(); return this; }
  in(x, y, z, yaw, f) { this.push(x, y, z, yaw); f(); this.pop(); }
  grow(nv, ni) {
    if (this.nv + nv > this.cap) { const c = this.cap = Math.max(this.cap * 2, this.nv + nv); for (const [k, s] of [['P', 3], ['N', 4], ['K', 4], ['T', 3]]) { const a = new this[k].constructor(c * s); a.set(this[k]); this[k] = a; } }
    if (this.ni + ni > this.icap) { const c = this.icap = Math.max(this.icap * 2, this.ni + ni); const a = new Uint32Array(c); a.set(this.I); this.I = a; }
  }
  v(x, y, z, nx, ny, nz, u, v, w, col, mat) {
    const e = this.X.elements, i = this.nv++, a = i * 3, b = i * 4;
    this.P[a] = e[0] * x + e[4] * y + e[8] * z + e[12]; this.P[a + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; this.P[a + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    this.N[b] = (e[0] * nx + e[4] * ny + e[8] * nz) * 127; this.N[b + 1] = (e[1] * nx + e[5] * ny + e[9] * nz) * 127; this.N[b + 2] = (e[2] * nx + e[6] * ny + e[10] * nz) * 127;
    this.K[b] = col[0]; this.K[b + 1] = col[1]; this.K[b + 2] = col[2]; this.K[b + 3] = mat;
    this.T[a] = u; this.T[a + 1] = v; this.T[a + 2] = w; return i;
  }
  tri3(a, b, c) { this.I[this.ni++] = a; this.I[this.ni++] = b; this.I[this.ni++] = c; }
  // a,b along the bottom, c,d along the top, counter-clockwise seen from outside
  mark(x, y, z, w, h, d) { // record a wall or block standing on the ground at height this.gy
    if (this.gy === undefined) return; const e = this.X.elements, yb = e[1] * x + e[5] * y + e[9] * z + e[13]; if (Math.abs(e[5]) < .99 || yb > this.gy + 1.2 || yb + h < this.gy + 1.6) return;
    const n = Math.ceil(w / .7), m = Math.ceil(d / .7); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const X = x - w / 2 + w * i / n, Z = z - d / 2 + d * j / m; SOLID.set(e[0] * X + e[8] * Z + e[12], e[2] * X + e[10] * Z + e[14]); }
  }
  quad(a, b, c, d, mat, col) {
    this.grow(4, 6); col = rgb(col);
    let ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const W = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), H = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const i = this.v(a[0], a[1], a[2], nx, ny, nz, 0, 0, W, col, mat); this.v(b[0], b[1], b[2], nx, ny, nz, 1, 0, W, col, mat);
    this.v(c[0], c[1], c[2], nx, ny, nz, 1, H, W, col, mat); this.v(d[0], d[1], d[2], nx, ny, nz, 0, H, W, col, mat);
    this.tri3(i, i + 1, i + 2); this.tri3(i, i + 2, i + 3);
  }
  tri(a, b, c, mat, col) { this.quad(a, b, c, c, mat, col); this.ni -= 3; }
  box(x, y, z, w, h, d, mat, col, o = {}) {
    if (h > 1.4 && mat !== M.STEPS) this.mark(x, y, z, w, h, d);
    const X = x - w / 2, x1 = x + w / 2, Z = z - d / 2, z1 = z + d / 2, y1 = y + h;
    this.quad([X, y, z1], [x1, y, z1], [x1, y1, z1], [X, y1, z1], mat, col);
    this.quad([x1, y, Z], [X, y, Z], [X, y1, Z], [x1, y1, Z], mat, col);
    this.quad([x1, y, z1], [x1, y, Z], [x1, y1, Z], [x1, y1, z1], mat, col);
    this.quad([X, y, Z], [X, y, z1], [X, y1, z1], [X, y1, Z], mat, col);
    if (o.top !== false) this.quad([X, y1, z1], [x1, y1, z1], [x1, y1, Z], [X, y1, Z], o.tm ?? mat, o.tc ?? col);
    if (o.bottom) this.quad([X, y, Z], [x1, y, Z], [x1, y, z1], [X, y, z1], mat, col);
  }
  // parametric surface; f(u,v) -> [x,y,z,nx,ny,nz]
  surf(nu, nv, f, mat, col, flip, w0) {
    this.grow((nu + 1) * (nv + 1), nu * nv * 6); col = rgb(col); const s = this.nv;
    const a = f(0, 0), b = f(1, 0), W = w0 || Math.hypot(a[0] - b[0], a[2] - b[2]) || 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv), k = flip ? -1 : 1; this.v(p[0], p[1], p[2], p[3] * k, p[4] * k, p[5] * k, i / nu, p[1], W, col, mat); }
    let dot = 0; const P = this.P, N = this.N; // wind triangles so they agree with the normals
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i += Math.max(1, nu >> 2)) { const q = s + j * (nu + 1) + i, r = q + nu + 2, a = q * 3, b = (q + 1) * 3, c = r * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; dot += (uy * vz - uz * vy) * N[q * 4] + (uz * vx - ux * vz) * N[q * 4 + 1] + (ux * vy - uy * vx) * N[q * 4 + 2]; }
    const rev = dot < 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = s + j * (nu + 1) + i, r = q + nu + 1; if (rev) { this.tri3(q, r + 1, q + 1); this.tri3(q, r, r + 1); } else { this.tri3(q, q + 1, r + 1); this.tri3(q, r + 1, r); } }
  }
  // profile [[radius,y]...] bottom to top, revolved; a0..a1 sweep. flat bands, smooth around.
  lathe(x, z, prof, seg, mat, col, o = {}) {
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU;
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1]; let nr = y1 - y0, ny = r0 - r1; const l = Math.hypot(nr, ny); if (l < 1e-6) continue; nr /= l; ny /= l;
      const m = prof[k + 1][2] ?? mat, c = prof[k + 1][3] ?? col; if (this.gy !== undefined && y1 - y0 > 1.4 && r0 > .6) { const q = Math.ceil(r0 * Math.abs(a1 - a0) / .7); for (let i = 0; i < q; i++) { const t = a0 + (a1 - a0) * i / q; this.mark(x + Math.cos(t) * r0, y0, z + Math.sin(t) * r0, .1, y1 - y0, .1); } }
      this.surf(seg, 1, (u, v) => { const t = a1 + (a0 - a1) * u, r = v ? r1 : r0; return [x + Math.cos(t) * r, v ? y1 : y0, z + Math.sin(t) * r, Math.cos(t) * nr, ny, Math.sin(t) * nr]; }, m, c, o.flip, Math.max(r0, r1) * Math.abs(a1 - a0));
    }
  }
  cyl(x, y, z, r0, r1, h, seg, mat, col, cap = true) { this.lathe(x, z, cap ? [[r0, y], [r1, y + h], [0.001, y + h]] : [[r0, y], [r1, y + h]], seg, mat, col); }
  blob(x, y, z, rx, ry, rz, mat, col, nu = 8, nv = 6) {
    this.surf(nu, nv, (u, v) => { const a = -u * TAU, b = (v - .5) * Math.PI, cx = Math.cos(b) * Math.cos(a), cy = Math.sin(b), cz = Math.cos(b) * Math.sin(a); const n = Math.hypot(cx / rx, cy / ry, cz / rz); return [x + cx * rx, y + cy * ry, z + cz * rz, cx / rx / n, cy / ry / n, cz / rz / n]; }, mat, col);
  }
  // tapered limb from a to b with smooth normals and a slight muscle bulge
  tube(a, b, r0, r1, seg, mat, col, bulge = 0) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz); dx /= L; dy /= L; dz /= L;
    let ux = Math.abs(dy) > .9 ? 1 : 0, uy = Math.abs(dy) > .9 ? 0 : 1, uz = 0; const k = ux * dx + uy * dy; ux -= dx * k; uy -= dy * k; uz -= dz * k; const l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l;
    const wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux, n = bulge ? 5 : 1;
    this.surf(seg, n, (u, v) => { const t = u * TAU, c = Math.cos(t), s = Math.sin(t), r = lerp(r0, r1, v) * (1 + bulge * Math.sin(v * Math.PI)), nx = ux * c + wx * s, ny = uy * c + wy * s, nz = uz * c + wz * s; return [a[0] + dx * L * v + nx * r, a[1] + dy * L * v + ny * r, a[2] + dz * L * v + nz * r, nx, ny, nz]; }, mat, col);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.nv;
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.K.slice(0, n * 4), 4, true)); g.setAttribute('aUV', new THREE.BufferAttribute(this.T.slice(0, n * 3), 3));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.I.subarray(0, this.ni)) : this.I.slice(0, this.ni), 1));
    return g;
  }
  put(type, x, y, z, sx, sy, sz, yaw = 0, col = null) { this.inst.add(type, this.X, x, y, z, sx, sy, sz, yaw, col); }
}

// ---------------------------------------------------------------- instances, bucketed into cells so they can be culled
const _p = new THREE.Matrix4(), _q = new THREE.Quaternion(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export class Inst {
  constructor() { this.b = new Map(); this.cell = {}; }
  add(type, X, x, y, z, sx, sy, sz, yaw, col) {
    _p.compose(_t.set(x, y, z), _q.setFromAxisAngle(UP, yaw), _s.set(sx, sy, sz)); if (X) _p.premultiply(X);
    const e = _p.elements, cs = this.cell[type] || 700, key = type + '|' + Math.floor(e[12] / cs) + '|' + Math.floor(e[14] / cs);
    let b = this.b.get(key); if (!b) this.b.set(key, b = { type, m: [], c: [] });
    for (let i = 0; i < 16; i++) b.m.push(e[i]);
    const k = col ? rgb(col) : [255, 255, 255]; b.c.push((k[0] / 255) ** 2.2, (k[1] / 255) ** 2.2, (k[2] / 255) ** 2.2);
  }
}
