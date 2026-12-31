// Parametric Roman architecture. Every function draws into a Geo `k` in its current local frame:
// x = right, y = up, z = toward the viewer standing in front.
import { M, C, TAU, tint, rng, lerp } from './util.js';

export const col = (k, x, y, z, h, r, c = C.marble) => { k.mark(x, y, z, r, h, r); k.put('column', x, y, z, r, h, r, 0, c); };
export const statue = (k, x, y, z, h, c = C.white, yaw = 0) => k.put(c === C.gold ? 'statueG' : 'statue', x, y, z, h, h, h, yaw, c === C.gold ? null : c);
export const tree = (k, t, x, y, z, s, sy) => k.put(t, x, y, z, s, sy ?? s, s, x * 7.3 + z);

export function colLine(k, x0, z0, x1, z1, y, h, r, n, c) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : .5; col(k, lerp(x0, x1, t), y, lerp(z0, z1, t), h, r, c); } }

// straight wall along x with openings {x,w,h,s:sill,a:arched}
export function wallOpen(k, L, H, D, ops, m, c, o = {}) {
  const z1 = D / 2, z0 = -D / 2, y0 = o.y0 ?? 0, ic = o.ic ?? tint(c, .82), seg = o.seg ?? 8;
  const fb = (xa, ya, xb, yb, yta, ytb) => { k.quad([xa, ya, z1], [xb, yb, z1], [xb, ytb, z1], [xa, yta, z1], m, c); k.quad([xb, yb, z0], [xa, ya, z0], [xa, yta, z0], [xb, ytb, z0], m, c); };
  let x = -L / 2;
  for (const p of ops) {
    const a = p.x - p.w / 2, b = p.x + p.w / 2, s = p.s || 0, R = p.w / 2, sp = p.a === false ? p.h : p.h - R;
    if (a > x + 1e-3) { fb(x, y0, a, y0, H, H); k.mark((x + a) / 2, y0, 0, a - x, H - y0, D); } if (s > 1 || p.back) k.mark(p.x, y0, -D / 2, p.w, H - y0, .3);
    if (s > 0) { fb(a, y0, b, y0, s, s); k.quad([a, s, z1], [b, s, z1], [b, s, z0], [a, s, z0], m, ic); }
    k.quad([a, s || y0, z1], [a, s || y0, z0], [a, sp, z0], [a, sp, z1], m, ic); k.quad([b, s || y0, z0], [b, s || y0, z1], [b, sp, z1], [b, sp, z0], m, ic);
    if (p.a === false) { fb(a, sp, b, sp, H, H); k.quad([a, sp, z0], [b, sp, z0], [b, sp, z1], [a, sp, z1], m, ic); }
    else for (let i = 0; i < seg; i++) { const t0 = Math.PI * (1 - i / seg), t1 = Math.PI * (1 - (i + 1) / seg), xa = p.x + Math.cos(t0) * R, xb = p.x + Math.cos(t1) * R, ya = sp + Math.sin(t0) * R, yb = sp + Math.sin(t1) * R; fb(xa, ya, xb, yb, H, H); k.quad([xa, ya, z0], [xb, yb, z0], [xb, yb, z1], [xa, ya, z1], m, ic); }
    if (p.back) k.quad([a, s || y0, z0 + .06], [b, s || y0, z0 + .06], [b, p.h, z0 + .06], [a, p.h, z0 + .06], M.DARK, C.dark);
    x = b;
  }
  if (x < L / 2 - 1e-3) { fb(x, y0, L / 2, y0, H, H); k.mark((x + L / 2) / 2, y0, 0, L / 2 - x, H - y0, D); }
  k.quad([-L / 2, H, z1], [L / 2, H, z1], [L / 2, H, z0], [-L / 2, H, z0], m, c);
  if (o.ends !== false) { k.quad([L / 2, y0, z1], [L / 2, y0, z0], [L / 2, H, z0], [L / 2, H, z1], m, c); k.quad([-L / 2, y0, z0], [-L / 2, y0, z1], [-L / 2, H, z1], [-L / 2, H, z0], m, c); }
}
export const arcade = (k, L, H, D, n, w, h, m, c, o) => { const s = L / n, ops = []; for (let i = 0; i < n; i++) ops.push({ x: -L / 2 + s * (i + .5), w, h, ...(o?.op || {}) }); wallOpen(k, L, H, D, ops, m, c, o); };

export function steps(k, x, y, z, w, h, run, n, c = C.marble) { for (let i = 0; i < n; i++) k.box(x, y, z + run * (1 - i / n) / 2, w, h * (i + 1) / n, run * (1 - i / n), M.STEPS, c); }

// gabled roof, ridge along z, pediments at both ends
export function gable(k, x, y, z, w, d, h, o = {}) {
  const { m = M.TILE, c = C.tile, pc = C.marble, ov = .9, ty = C.blue, ped = true, end = true } = o, a = w / 2, hw = a + ov, dy = ov * h / a, z1 = z + d / 2 + ov * .6, z0 = z - d / 2 - ov * .6, t = o.t ?? .55;
  k.quad([x + hw, y - dy + t, z1], [x + hw, y - dy + t, z0], [x, y + h + t, z0], [x, y + h + t, z1], m, c);
  k.quad([x - hw, y - dy + t, z0], [x - hw, y - dy + t, z1], [x, y + h + t, z1], [x, y + h + t, z0], m, c);
  k.quad([x + hw, y - dy, z1], [x + hw, y - dy, z0], [x + hw, y - dy + t, z0], [x + hw, y - dy + t, z1], M.MARBLE, pc);
  k.quad([x - hw, y - dy, z0], [x - hw, y - dy, z1], [x - hw, y - dy + t, z1], [x - hw, y - dy + t, z0], M.MARBLE, pc);
  if (!end) return;
  for (const s of [1, -1]) { const zz = s > 0 ? z1 : z0, zi = z + s * (d / 2 - (ped ? .35 : 0));
    const f = (p, q, r, u, mm, cc) => s > 0 ? k.quad(p, q, r, u, mm, cc) : k.quad(q, p, u, r, mm, cc);
    f([x, y + h, zz], [x + hw, y - dy, zz], [x + hw, y - dy + t, zz], [x, y + h + t, zz], M.MARBLE, pc); f([x - hw, y - dy, zz], [x, y + h, zz], [x, y + h + t, zz], [x - hw, y - dy + t, zz], M.MARBLE, pc);
    f([x - hw, y - dy, zi], [x + hw, y - dy, zi], [x, y + h, zi], [x, y + h, zi], ped ? M.RELIEF : M.PAINT, ped ? ty : (o.wc || C.stucco));
    if (s > 0) { k.quad([x + hw, y - dy, zz], [x, y + h, zz], [x, y + h, zi], [x + hw, y - dy, zi], M.MARBLE, tint(pc, .8)); k.quad([x, y + h, zz], [x - hw, y - dy, zz], [x - hw, y - dy, zi], [x, y + h, zi], M.MARBLE, tint(pc, .8)); }
  }
}
export function hip(k, x, y, z, w, d, h, o = {}) {
  const { m = M.TILE, c = C.tile, ov = .8 } = o, W = w / 2 + ov, D = d / 2 + ov, Y = y - ov * .35, r = Math.max(0, w > d ? W - D : D - W), t = y + h;
  const A = [x - W, Y, z + D], B = [x + W, Y, z + D], E = [x + W, Y, z - D], F = [x - W, Y, z - D];
  if (w > d) { const p = [x - r, t, z], q = [x + r, t, z]; k.quad(A, B, q, p, m, c); k.quad(E, F, p, q, m, c); k.tri(B, E, q, m, c); k.tri(F, A, p, m, c); }
  else { const p = [x, t, z + r], q = [x, t, z - r]; k.quad(B, E, q, p, m, c); k.quad(F, A, p, q, m, c); k.tri(A, B, p, m, c); k.tri(E, F, q, m, c); }
}
export function vault(k, x, y, z, w, d, m, c, o = {}) { // barrel along z
  const R = w / 2, n = o.n ?? 12, f = o.f ?? 1;
  k.surf(n, 1, (u, v) => { const a = Math.PI * u; return [x + Math.cos(a) * R, y + Math.sin(a) * R * f, z + (v ? -d / 2 : d / 2), Math.cos(a), Math.sin(a), 0]; }, m, c, false);
  for (const s of [1, -1]) for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, P = [x + Math.cos(a) * R, y + Math.sin(a) * R * f, z + s * d / 2], Q = [x + Math.cos(b) * R, y + Math.sin(b) * R * f, z + s * d / 2], O = [x, y, z + s * d / 2]; s > 0 ? k.tri(O, P, Q, M.PAINT, o.ec || C.stucco) : k.tri(O, Q, P, M.PAINT, o.ec || C.stucco); }
}
export function ringRoof(k, w0, d0, y0, w1, d1, y1, m = M.TILE, c = C.tile) { // sloped roof between two rectangles (outer 0, inner 1)
  const a = [[-w0 / 2, y0, d0 / 2], [w0 / 2, y0, d0 / 2], [w0 / 2, y0, -d0 / 2], [-w0 / 2, y0, -d0 / 2]], b = [[-w1 / 2, y1, d1 / 2], [w1 / 2, y1, d1 / 2], [w1 / 2, y1, -d1 / 2], [-w1 / 2, y1, -d1 / 2]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; k.quad(a[i], a[j], b[j], b[i], m, c); }
}

export function temple(k, o) { // front at +z
  const { w, d, n = 6, m = 9, ph = 3, ch = 12, cc = C.marble, body = C.marble, rm = M.TILE, rc = C.tile, ty = C.blue, prostyle = 0, st = 1, acro = C.gold } = o;
  const r = o.r ?? ch / 19, ew = w - r * 2.6, ed = d - r * 2.6, eh = ch * .2;
  k.box(0, -3, 0, w + 1.6, 3.6, d + 1.6, M.MARBLE, body); k.box(0, .6, 0, w + .7, ph - 1.1, d + .7, M.MARBLE, body); k.box(0, ph - .5, 0, w + 1.5, .5, d + 1.5, M.MARBLE, body, { tm: M.PAVE });
  if (st) { const sn = Math.max(3, Math.round(ph / .42)), run = ph * 1.5; steps(k, 0, -.3, d / 2 + .6, w * .82, ph + .3, run, sn, body); for (const s of [-1, 1]) { k.box(s * (w * .41 + 1), -1, d / 2 + run * .45, 1.9, ph + 1, run * .9, M.MARBLE, body); statue(k, s * (w * .41 + 1), ph, d / 2 + run * .7, 3.4, C.gold); } }
  const fx = i => -ew / 2 + ew * i / (n - 1), sz = i => ed / 2 - ed * i / (m - 1), y = ph;
  if (prostyle) { for (let j = 0; j < prostyle; j++) for (let i = 0; i < n; i++) if (j === 0 || i === 0 || i === n - 1 || (o.deep && i % 2 === 0)) col(k, fx(i), y, sz(j), ch, r, cc); }
  else { for (let i = 0; i < n; i++) { col(k, fx(i), y, ed / 2, ch, r, cc); if (o.pronaos) col(k, fx(i), y, sz(1), ch, r, cc); if (!o.sine) col(k, fx(i), y, -ed / 2, ch, r, cc); } for (let j = 1; j < m - (o.sine ? 0 : 1); j++) { col(k, -ew / 2, y, sz(j), ch, r, cc); col(k, ew / 2, y, sz(j), ch, r, cc); } }
  const sp = ew / (n - 1), cw = prostyle ? w - r * 1.4 : ew - sp * 2 + r * 2, cz1 = prostyle ? sz(prostyle - 1) - sp * .9 : sz(2), cz0 = prostyle || o.sine ? -d / 2 + r * .7 : -ed / 2 + sp;
  k.box(0, y, (cz0 + cz1) / 2, cw, ch, cz1 - cz0, M.MARBLE, body, { top: false });
  k.box(0, y, cz1 + .12, Math.min(sp * 1.2, cw * .4), ch * .74, .3, M.BRONZE, '#8c6230'); k.box(0, y, cz1 + .05, Math.min(sp * 1.2, cw * .4) + 1.2, ch * .79, .3, M.MARBLE, C.white);
  if (prostyle) { const q = Math.max(2, Math.round((cz1 - cz0) / sp)); for (const s of [-1, 1]) for (let i = 0; i <= q; i++) k.box(s * cw / 2, y, lerp(cz1, cz0, i / q), .5, ch, r * 1.7, M.MARBLE, cc); }
  const Y = y + ch; k.box(0, Y, 0, w - .5, eh * .42, d - .5, M.MARBLE, body, { bottom: true }); k.box(0, Y + eh * .42, 0, w - .8, eh * .33, d - .8, M.RELIEF, o.fr || C.marble); k.box(0, Y + eh * .75, 0, w + 1.1, eh * .25, d + 1.1, M.MARBLE, C.white, { bottom: true });
  const ry = Y + eh, rh = w * (o.pitch ?? .17); gable(k, 0, ry, 0, w - .6, d - .6, rh, { m: rm, c: rc, ty, pc: C.white, ov: 1.1 });
  // pediment sculpture and roof ornaments
  const zf = d / 2 - .2; for (let i = -3; i <= 3; i++) { const hh = rh * (1 - Math.abs(i) / 3.9) * .78; if (hh > .8) statue(k, i * w * .115, ry + .1, zf, hh, C.white); }
  if (acro) { statue(k, 0, ry + rh + .5, d / 2 - .3, ch * .24, acro); for (const s of [-1, 1]) { statue(k, s * w / 2, ry + .3, d / 2, ch * .17, acro); statue(k, s * w / 2, ry + .3, -d / 2, ch * .17, acro); } statue(k, 0, ry + rh + .5, -d / 2 + .3, ch * .2, acro); }
  return ry + rh;
}

export function roundTemple(k, o) {
  const { R, n = 20, ph = 1.5, ch = 10, cc = C.marble, rm = M.TILE, rc = C.tile } = o, r = ch / 20;
  k.lathe(0, 0, [[R + 1.8, -2], [R + 1.8, .5], [R + 1.2, .5], [R + 1.2, 1], [R + .7, 1], [R + .7, ph], [0.01, ph]], 32, M.STEPS, C.marble);
  for (let i = 0; i < n; i++) { const a = i / n * TAU; col(k, Math.cos(a) * R, ph, Math.sin(a) * R, ch, r, cc); }
  k.lathe(0, 0, [[R * .66, ph], [R * .66, ph + ch]], 28, M.MARBLE, C.marble); k.box(0, ph, R * .66, R * .34, ch * .7, .5, M.BRONZE, '#8c6230');
  const y = ph + ch; k.lathe(0, 0, [[R * .6, y], [R + .5, y], [R + .5, y + ch * .1], [R + .9, y + ch * .1], [R + .9, y + ch * .16]], 32, M.MARBLE, C.white);
  k.lathe(0, 0, [[R + 1, y + ch * .16], [1, y + ch * .16 + R * .52], [.01, y + ch * .16 + R * .56]], 32, rm, rc); statue(k, 0, y + ch * .16 + R * .54, 0, 2.4, C.gold);
}

export function portico(k, x0, z0, x1, z1, depth, h, o = {}) { // open side to the left of travel direction rotated: local +z
  const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0), sp = o.sp ?? 3.6, n = Math.max(2, Math.round(L / sp) + 1), r = h / 18, eh = h * .16;
  k.in((x0 + x1) / 2, o.y || 0, (z0 + z1) / 2, yaw, () => {
    colLine(k, -L / 2 + r, depth / 2 - r, L / 2 - r, depth / 2 - r, 0, h, r, n, o.cc || C.marble);
    if (o.mid) colLine(k, -L / 2 + r, 0, L / 2 - r, 0, 0, h, r, n, o.cc || C.marble);
    if (o.open) colLine(k, -L / 2 + r, -depth / 2 + r, L / 2 - r, -depth / 2 + r, 0, h, r, n, o.cc || C.marble);
    else k.box(0, -2, -depth / 2 - .3, L, h + 2, .8, o.wm ?? M.PAINT, o.wc || C.stucco);
    k.box(0, h, 0, L, eh, depth, M.MARBLE, o.ec || C.marble, { bottom: true }); k.box(0, h + eh, 0, L + .6, eh * .35, depth + .8, M.MARBLE, C.white, { bottom: true });
    const y = h + eh * 1.35, rh = depth * .24;
    if (o.flat) k.box(0, y, depth / 2 - .3, L, .9, .4, M.MARBLE, C.white);
    else { k.quad([-L / 2, y, depth / 2 + .5], [L / 2, y, depth / 2 + .5], [L / 2, y + rh, 0], [-L / 2, y + rh, 0], o.m ?? M.TILE, o.c || C.tile); k.quad([L / 2, y, -depth / 2 - .5], [-L / 2, y, -depth / 2 - .5], [-L / 2, y + rh, 0], [L / 2, y + rh, 0], o.m ?? M.TILE, o.c || C.tile); k.tri([L / 2, y, depth / 2], [L / 2, y, -depth / 2], [L / 2, y + rh, 0], M.PAINT, C.stucco); k.tri([-L / 2, y, -depth / 2], [-L / 2, y, depth / 2], [-L / 2, y + rh, 0], M.PAINT, C.stucco); }
    k.box(0, -2, .3, L, 2.3, depth + 1, M.MARBLE, C.marble, { tm: M.PAVE });
  });
}
// colonnaded court: four wings facing inward around an open centre
export function cloister(k, w, d, depth, h, o = {}) {
  const r = h / 18, sp = o.sp ?? 3.8, iw = w - depth * 2, id = d - depth * 2, eh = h * .16, y = h + eh, wm = o.wm ?? M.PAINT, wc = o.wc || C.stucco, H = o.H ?? y;
  const nx = Math.max(2, Math.round(iw / sp) + 1), nz = Math.max(2, Math.round(id / sp) + 1);
  for (const s of [-1, 1]) { colLine(k, -iw / 2, s * id / 2, iw / 2, s * id / 2, 0, h, r, nx, o.cc); colLine(k, s * iw / 2, -id / 2 + id / (nz - 1), s * iw / 2, id / 2 - id / (nz - 1), 0, h, r, nz - 2, o.cc);
    k.box(0, h, s * id / 2, iw + r * 3, eh, r * 2.6, M.MARBLE, C.white, { bottom: true }); k.box(s * iw / 2, h, 0, r * 2.6, eh, id + r * 3, M.MARBLE, C.white, { bottom: true });
    if (o.front !== false || s < 0) k.box(0, -3, s * d / 2, w + .8, H + 3, .8, wm, wc); k.box(s * w / 2, -3, 0, .8, H + 3, d - .8, wm, wc); }
  k.box(0, -3, 0, w, 3.02, d, M.PAVE, o.floor || C.pave);
  if (depth > 9) for (const s of [-1, 1]) { const a = iw + depth, b = id + depth; colLine(k, -a / 2, s * b / 2, a / 2, s * b / 2, 0, h, r, Math.round(a / sp / 1.4), o.cc); }
  const mw = w - depth, md = d - depth, rh = depth * .26, m = o.m ?? M.TILE, c = o.c || C.tile;
  ringRoof(k, w + 1.4, d + 1.4, H, mw, md, Math.max(H, y + rh), m, c); const a = [[-iw / 2 + .9, y, id / 2 - .9], [iw / 2 - .9, y, id / 2 - .9], [iw / 2 - .9, y, -id / 2 + .9], [-iw / 2 + .9, y, -id / 2 + .9]], b = [[-mw / 2, y + rh, md / 2], [mw / 2, y + rh, md / 2], [mw / 2, y + rh, -md / 2], [-mw / 2, y + rh, -md / 2]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; k.quad(a[j], a[i], b[i], b[j], m, c); }
}

export function mass(k, x, z, w, d, h, o = {}) { // a plain block of building with windows and a roof
  const y = o.y || 0, wm = o.wm ?? M.WALL, wc = o.wc || C.stucco; k.box(x, y - 4, z, w, 4.02, d, M.ASHLAR, C.trav2, { top: false }); k.box(x, y, z, w, h, d, wm, wc, { tm: M.PAVE, tc: C.pave });
  k.box(x, y + h - .5, z, w + 1.1, .7, d + 1.1, M.MARBLE, C.white, { bottom: true, tm: M.PAVE });
  const rf = o.roof ?? 'hip', rh = o.rh ?? Math.min(w, d) * .22;
  if (rf === 'hip') hip(k, x, y + h + .2, z, w, d, rh, o); else if (rf === 'gx') { k.push(x, y + h + .2, z, Math.PI / 2); gable(k, 0, 0, 0, d, w, rh, { ped: false, wc, ...o }); k.pop(); } else if (rf === 'gz') gable(k, x, y + h + .2, z, w, d, rh, { ped: false, wc, ...o });
  else if (rf === 'flat') { for (const s of [-1, 1]) { k.box(x, y + h, z + s * (d / 2 - .2), w, 1.1, .4, M.PAINT, wc); k.box(x + s * (w / 2 - .2), y + h, z, .4, 1.1, d, M.PAINT, wc); } }
}

export function basilica(k, w, d, o = {}) { // long axis along x; two-storey aisles, tall nave
  const h1 = o.h1 ?? 9, h2 = o.h2 ?? 8, H = o.H ?? 27, ai = o.ai ?? 11, n = o.n ?? Math.round(w / 6), c = o.c || C.marble, D = d - ai * 2, W = w - ai * 2;
  k.box(0, -3, 0, w + 3, 3.4, d + 3, M.STEPS, C.marble, { tm: M.PAVE }); k.box(0, .4, 0, w + 1.6, .5, d + 1.6, M.STEPS, C.marble, { tm: M.PAVE });
  for (const [y, h] of [[.9, h1], [.9 + h1 + 1.6, h2]]) {
    for (const s of [-1, 1]) { k.in(0, y, s * (d / 2 - .8), 0, () => { if (o.arch !== false) arcade(k, w, h, 1.6, n, w / n * .62, h * .84, M.ASHLAR, c); }); k.in(s * (w / 2 - .8), y, 0, Math.PI / 2, () => arcade(k, d, h, 1.6, Math.round(d / 6), d / Math.round(d / 6) * .62, h * .84, M.ASHLAR, c));
      for (let i = 0; i <= n; i++) if (o.arch !== false) k.box(-w / 2 + w * i / n, y, s * (d / 2), .9, h, .7, M.MARBLE, C.white); else col(k, -w / 2 + .8 + (w - 1.6) * i / n, y, s * (d / 2 - .8), h, h / 18, o.cc); }
    k.box(0, y + h, 0, w + 1.3, 1.6, d + 1.3, M.MARBLE, C.white, { bottom: true, tm: M.PAVE });
  }
  const y2 = .9 + h1 + h2 + 3.2; for (const s of [-1, 1]) for (let i = 0; i <= n; i += 1) statue(k, -w / 2 + w * i / n, y2, s * d / 2, 2.6, i % 2 ? C.white : C.gold);
  // dark core + nave with clerestory
  k.box(0, .9, 0, w - 9, y2 - 1, d - 9, M.PAINT, '#7a6248', { top: false });
  k.quad([-w / 2 + 1, y2 + .3, d / 2 - 1], [w / 2 - 1, y2 + .3, d / 2 - 1], [w / 2 - ai, y2 + 3, D / 2], [-w / 2 + ai, y2 + 3, D / 2], o.rm ?? M.TILE, o.rc || C.tile); k.quad([w / 2 - 1, y2 + .3, -d / 2 + 1], [-w / 2 + 1, y2 + .3, -d / 2 + 1], [-w / 2 + ai, y2 + 3, -D / 2], [w / 2 - ai, y2 + 3, -D / 2], o.rm ?? M.TILE, o.rc || C.tile);
  k.quad([w / 2 - 1, y2 + .3, d / 2 - 1], [w / 2 - 1, y2 + .3, -d / 2 + 1], [w / 2 - ai, y2 + 3, -D / 2], [w / 2 - ai, y2 + 3, D / 2], o.rm ?? M.TILE, o.rc || C.tile); k.quad([-w / 2 + 1, y2 + .3, -d / 2 + 1], [-w / 2 + 1, y2 + .3, d / 2 - 1], [-w / 2 + ai, y2 + 3, D / 2], [-w / 2 + ai, y2 + 3, -D / 2], o.rm ?? M.TILE, o.rc || C.tile);
  k.box(0, y2 + 1, 0, W, H - y2 - 1, D, M.ARCHWIN, C.marble, { top: false }); k.box(0, H - .4, 0, W + 1.2, .9, D + 1.2, M.MARBLE, C.white, { bottom: true });
  k.push(0, H + .5, 0, Math.PI / 2); gable(k, 0, 0, 0, D, W, D * .23, { m: o.rm ?? M.TILE, c: o.rc || C.tile, ty: C.red }); k.pop();
}

export function triumphal(k, w, d, h, bays, o = {}) { // bays 1 or 3, passage along z
  const c = o.c || C.marble, at = h * .27, bh = h - at, sp = w / (bays === 3 ? 8.3 : 3.1), ops = bays === 3 ? [{ x: -w * .315, w: sp * 1.02, h: bh * .53 }, { x: 0, w: sp * 1.95, h: bh * .82 }, { x: w * .315, w: sp * 1.02, h: bh * .53 }] : [{ x: 0, w: w * .4, h: bh * .8 }];
  wallOpen(k, w, bh - 1.4, d, ops, M.MARBLE, c, { seg: 12 });
  k.box(0, bh - 1.4, 0, w + .7, .7, d + .7, M.RELIEF, C.white, { bottom: true }); k.box(0, bh - .7, 0, w + 1.5, .7, d + 1.5, M.MARBLE, C.white, { bottom: true });
  k.box(0, bh, 0, w - .6, at - .7, d - .6, M.MARBLE, c); k.box(0, h - .7, 0, w + .5, .7, d + .5, M.MARBLE, C.white, { bottom: true });
  const xs = bays === 3 ? [-w * .465, -w * .17, w * .17, w * .465] : [-w * .45, -w * .26, w * .26, w * .45], z = d / 2 + .85;
  for (const s of [-1, 1]) { for (const x of xs) { k.box(x, 0, s * z, 1.5, h * .14, 1.5, M.RELIEF, C.white); col(k, x, h * .14, s * z, bh * .84 - h * .14 + 1.0, .5, o.cc || C.giallo); k.box(x, bh - 1.6, s * (z - .1), 1.4, 1.6, 1.7, M.MARBLE, C.white); statue(k, x, bh, s * (z - .2), at * .82, o.sc || C.white); }
    k.box(0, bh + .8, s * (d / 2 - .25), w * (bays === 3 ? .32 : .62), at - 2.2, .3, M.RELIEF, '#cdbf9f'); if (bays === 3) for (const x of [-w * .315, w * .315]) { k.box(x, bh + .8, s * (d / 2 - .2), sp * 1.5, at - 2.2, .3, M.RELIEF, C.white); k.box(x, bh * .6, s * (d / 2 + .02), sp * 1.35, bh * .17, .3, M.RELIEF, tint(C.white, .94)); } }
  if (o.quad !== false) quadriga(k, 0, h, 0, w * .13);
}
export function quadriga(k, x, y, z, s) { k.put('quadrigaG', x, y, z, s, s, s, 0); }

// seats, walls, etc. swept along a path of [x,z,nx,nz]; profile [[outward offset, y, mat, colour]...]
export function sweep(k, P, prof, closed) {
  const n = P.length - (closed ? 0 : 1);
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % P.length];
    for (let j = 0; j < prof.length - 1; j++) { const [o0, y0] = prof[j], [o1, y1, m, c] = prof[j + 1]; k.quad([b[0] + b[2] * o0, y0, b[1] + b[3] * o0], [a[0] + a[2] * o0, y0, a[1] + a[3] * o0], [a[0] + a[2] * o1, y1, a[1] + a[3] * o1], [b[0] + b[2] * o1, y1, b[1] + b[3] * o1], m, c); } }
}
export function seatProfile(o0, y0, o1, y1, n, m = M.MARBLE, c = C.white, c2) { const P = [[o0, y0, m, c]]; for (let i = 0; i < n; i++) { const a = lerp(o0, o1, i / n), b = lerp(o0, o1, (i + 1) / n), y = lerp(y0, y1, (i + 1) / n); P.push([a, y, m, tint(c2 || c, .72)], [b, y, m, c]); } return P; }

export function theatre(k, R, H, o = {}) { // curved side toward +z, stage at -z
  const n = Math.round(R * Math.PI / 5.6), L = 2 * R * Math.sin(Math.PI / n / 2), c = o.c || C.trav, st = o.st ?? 3, sh = H / st, prof = [];
  for (let i = 0; i < n; i++) { const a = Math.PI * (i + .5) / n; k.in(Math.cos(a) * R, 0, Math.sin(a) * R, Math.PI / 2 - a, () => {
    for (let s = 0; s < st; s++) { k.push(0, s * sh); if (s < 2) wallOpen(k, L, sh - 1.4, 1.8, [{ x: 0, w: L * .58, h: sh * .7 }], M.ASHLAR, c, { ends: false, seg: 6 }); else k.box(0, 0, 0, L, sh - 1.4, 1.6, M.ARCHWIN, c); k.box(0, sh - 1.4, .2, L + .1, 1.4, 2.6, M.MARBLE, C.trav, { bottom: true }); k.box(-L / 2, 0, 1, .9, sh - 1.4, .7, M.ASHLAR, C.trav); k.pop(); } }); }
  const P = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * i / 40; P.push([0, 0, Math.cos(a), Math.sin(a)]); }
  sweep(k, P, [[R * .3, 0, M.MARBLE, C.white], [R * .32, 1.2, M.MARBLE, C.white], ...seatProfile(R * .33, 1.2, R * .62, H * .42, 14), [R * .62, H * .48, M.MARBLE, C.trav], ...seatProfile(R * .65, H * .48, R * .86, H * .84, 10), [R * .86, H * .98, M.PAINT, C.red], [R + .4, H * 1.0, M.TILE, C.tile]]);
  k.lathe(0, 0, [[R - 5, 0], [R - 5, H * .8]], 40, M.DARK, C.dark, { a0: 0, a1: Math.PI });
  k.lathe(0, 0, [[.01, .15], [R * .3, .15]], 24, M.PAVE, C.rosa, { a0: 0, a1: Math.PI, flip: true }); k.box(0, -3, -R * .1, R * 2, 3.1, R * .3, M.PAVE, C.pave);
  k.box(0, 0, -R * .16, R * 1.3, 1.5, R * .16, M.WOOD, C.wood); mass(k, 0, -R * .34, R * 2.05, R * .2, H * .82, { wm: M.ARCHWIN, wc: C.stucco, roof: 'gx' });
  for (const [y, h] of [[1.5, H * .3], [H * .37, H * .26]]) { colLine(k, -R * .62, -R * .22, R * .62, -R * .22, y, h, h / 18, 13, C.rosa); k.box(0, y + h, -R * .225, R * 1.3, 1, 1.8, M.MARBLE, C.white, { bottom: true }); }
  for (const s of [-1, 1]) mass(k, s * R * .92, -R * .3, R * .32, R * .36, H * .95, { wm: M.ARCHWIN, wc: C.trav });
}

export function baths(k, w, d, o = {}) { // imperial bath block inside a walled garden; caldarium toward +z
  const rnd = rng(w | 0), s = (o.s ?? 1), bw = o.bw ?? w * .62, bd = o.bd ?? d * .32, bz = o.bz ?? -d * .06, h = o.h ?? 17 * s, G = M.PAVE;
  k.box(0, -3, 0, w, 3.05, d, M.GRASS, C.grass); for (const q of [-1, 0, 1]) { k.box(q * w * .3, 0, 0, 7 * s, .12, d - 26 * s, M.SAND, '#cbb48a'); } k.box(0, 0, d * .3, w - 30 * s, .13, 7 * s, M.SAND, '#cbb48a');
  // precinct: ring of rooms and porticoes, exedrae on the flanks
  const rd = 13 * s; for (const q of [-1, 1]) { mass(k, 0, q * (d / 2 - rd / 2), w, rd, 9 * s, { wc: C.stucco, roof: 'gx' }); mass(k, q * (w / 2 - rd / 2), 0, rd, d - rd * 2, 9 * s, { wc: C.stucco, roof: 'gz' });
    portico(k, q > 0 ? w / 2 - rd - 4 : -w / 2 + rd + 4, q > 0 ? d / 2 - rd * 1.2 : -d / 2 + rd * 1.2, q > 0 ? w / 2 - rd - 4 : -w / 2 + rd + 4, q > 0 ? -d / 2 + rd * 1.2 : d / 2 - rd * 1.2, 7, 6.5 * s, { sp: 5 });
    k.lathe(q * w / 2, d * .12, [[34 * s, -3], [34 * s, 11 * s], [35 * s, 11 * s]], 20, M.WALL, C.stucco, { a0: q > 0 ? -Math.PI / 2 : Math.PI / 2, a1: q > 0 ? Math.PI / 2 : Math.PI * 1.5 }); k.lathe(q * w / 2, d * .12, [[35 * s, 11 * s], [22 * s, 16 * s], [21 * s, 15 * s]], 20, M.TILE, C.tile, { a0: q > 0 ? -Math.PI / 2 : Math.PI / 2, a1: q > 0 ? Math.PI / 2 : Math.PI * 1.5 }); }
  k.push(0, 0, bz); k.box(0, -2, 0, bw + 14, 2.5, bd + 14, G, C.pave);
  const tall = (x, z, W, D, HH) => mass(k, x, z, W, D, HH, { wm: M.ARCHWIN, wc: '#dfc9a0', roof: W > D ? 'gx' : 'gz' });
  // frigidarium: three cross-vaulted bays standing above everything
  const fw = bw * .3, fd = bd * .24, H = o.H ?? h * 1.95; k.box(0, 0, 0, fw, H - 4, fd, M.ARCHWIN, '#e0c99e', { top: false });
  for (const i of [-1, 0, 1]) { const b = fw / 3; k.push(i * b, H - 4 - b * .1, 0); vault(k, 0, 0, 0, b * .96, fd + 4, M.TILE, C.tile, { f: .72, ec: '#8f7a58' }); k.pop(); k.push(i * b, H - 4 - b * .1, 0); for (const q of [-1, 1]) k.box(0, 0, q * (fd / 2 + 2.05), .8, b * .36, .3, M.MARBLE, C.white); k.pop(); }
  k.push(0, H - 4 - fw / 30, 0, Math.PI / 2); vault(k, 0, 0, 0, fd * .8, fw, M.TILE, C.tile, { f: .72, ec: '#8f7a58' }); k.pop();
  for (const q of [-1, 1]) for (let i = 0; i < 4; i++) k.box(-fw / 2 + fw * i / 3, 0, q * (fd / 2 + 3), 3, H - 5, 6, M.PAINT, '#d9bf90');
  tall(0, -bd * .36, fw * 1.02, 2.5, h * 1.35); k.box(0, .3, -bd * .24, fw, .5, bd * .19, M.POOL, C.pool);
  // tepidarium and domed caldarium
  tall(0, bd * .25, fw * .5, bd * .16, h * 1.2); const R = o.R ?? bd * .165, cz = bd * .5 - R * .1;
  k.lathe(0, cz, [[R + 2, -2], [R + 2, h * 1.5], [R + 3, h * 1.5], [R + 3, h * 1.55], [R + 1, h * 1.55]], 36, M.ARCHWIN, '#e0c99e'); const dm = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * 1.45; dm.push([Math.cos(a) * (R + 1.2), h * 1.55 + Math.sin(a) * (R + 1.2) * .62]); } k.lathe(0, cz, dm, 36, o.gold ? M.GOLD : M.TILE, o.gold ? C.gold : C.tile); k.cyl(0, h * 1.55 + R * .6, cz, 2.6, 2.2, 1.6, 12, M.MARBLE, C.white);
  // wings: palaestra courts and room blocks
  for (const q of [-1, 1]) {
    k.in(q * bw * .33, 0, -bd * .02, 0, () => cloister(k, bw * .24, bd * .5, 7 * s, 8 * s, { floor: C.sand, H: 12 * s, wm: M.WALL }));
    mass(k, q * bw * .33, -bd * .39, bw * .28, bd * .2, h, { wm: M.ARCHWIN, wc: C.stucco, roof: 'gx' }); mass(k, q * bw * .3, bd * .37, bw * .34, bd * .22, h * .85, { wm: M.ARCHWIN, wc: C.stucco, roof: 'gx' }); mass(k, q * bw * .475, -bd * .02, bw * .05, bd * .56, h * .8, { wm: M.ARCHWIN, wc: C.stucco, roof: 'gz' });
    mass(k, q * bw * .18, -bd * .02, bw * .06, bd * .5, h * 1.02, { wm: M.ARCHWIN, wc: C.stucco, roof: 'gz' }); for (let i = 0; i < 2; i++) k.put('smoke', q * bw * .12, h * 1.2, bd * .3 + i * 6, 1, 1, 1);
  }
  k.pop();
  const free = (x, z) => Math.abs(x) > bw / 2 + 12 || Math.abs(z - bz) > bd / 2 + R + 6, nT = o.trees ?? 90;
  for (let i = 0; i < nT; i++) { const x = (rnd() - .5) * (w - rd * 2 - 26), z = (rnd() - .5) * (d - rd * 2 - 20); if (free(x, z)) tree(k, rnd.pick(['cypress', 'pine', 'tree', 'tree']), x, 0, z, rnd.r(.7, 1.1)); }
}

export function bridge(k, a, b, w, o = {}) { // a,b ends [x,z]; y deck height
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = o.n ?? Math.max(1, Math.round(L / 24)), y = o.y ?? 15, yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), c = o.c || C.trav, s = L / n;
  k.in((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, yaw, () => {
    if (o.wood) { for (let i = 0; i <= n * 2; i++) for (const q of [-1, 1]) k.box(-L / 2 + L * i / n / 2, -1, q * w * .4, .9, y, .9, M.WOOD, C.wood); k.box(0, y - .8, 0, L + 16, .8, w, M.WOOD, C.wood, { bottom: true }); for (const q of [-1, 1]) k.box(0, y, q * (w / 2 - .2), L + 16, 1.1, .25, M.WOOD, C.wood); return; }
    const w0 = Math.min(s - 5, (y - WATER_ - .8) * 2.2), ops = []; for (let i = 0; i < n; i++) ops.push({ x: -L / 2 + s * (i + .5), w: Math.min(w0, s - 5), h: y - 1.6 }); wallOpen(k, L + 24, y - .4, w, ops, M.ASHLAR, c, { y0: -1, seg: 14 });
    for (let i = 1; i < n; i++) for (const q of [-1, 1]) { k.lathe(-L / 2 + s * i, q * w / 2, [[2.8, -1], [2.8, y * .62], [.3, y * .78]], 10, M.ASHLAR, c); }
    k.box(0, y - .4, 0, L + 25, .5, w + 1, M.ASHLAR, C.marble, { tm: M.PAVE, bottom: true }); for (const q of [-1, 1]) { k.box(0, y, q * (w / 2 + .1), L + 25, 1.1, .45, M.MARBLE, C.marble); if (o.statues) for (let i = 0; i <= n * 2; i++) { k.box(-L / 2 + L * i / n / 2, y, q * (w / 2 + .1), 1.1, 1.6, 1.1, M.MARBLE, C.white); statue(k, -L / 2 + L * i / n / 2, y + 1.6, q * (w / 2 + .1), 3, C.gold); } } });
}
const WATER_ = 7;

export function aqueduct(k, P, top, ground, o = {}) { // arcade following a polyline, piers reach down to the ground
  const c = o.c || C.brick, W = o.w ?? 3.4, bay = o.bay ?? 9, tiers = o.tiers;
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / bay)), s = L / n, yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let j = 0; j < n; j++) { const t = (j + .5) / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), g = ground(x, z), T = typeof top === 'function' ? top(x, z) : top; if (T - g < 1.5) continue;
      k.in(x, 0, z, yaw, () => { const w = s * .66, H = T - 3; if (H - g < 5) k.box(0, g - 2, 0, s, H - g + 2, W, M.BRICK, c, { top: false }); else { const op = [{ x: 0, w, h: H - .9 }]; wallOpen(k, s, H, W, op, M.BRICK, c, { y0: g - 2, ends: false, seg: 7, ic: tint(c, .85) }); if (tiers && H - g > 19) wallOpen(k, s, g + (H - g) * .52, W * 1.02, [{ x: 0, w, h: g + (H - g) * .46 }], M.BRICK, c, { y0: g + (H - g) * .46 - w / 2 - .1, ends: false, seg: 6 }); }
        k.box(0, H, 0, s + .05, .5, W + .8, M.ASHLAR, C.trav, { bottom: true }); k.box(0, H + .5, 0, s, 2, W - .5, M.BRICK, c); k.box(0, H + 2.5, 0, s, .5, W + .3, M.ASHLAR, C.trav, { bottom: true }); }); } }
}
