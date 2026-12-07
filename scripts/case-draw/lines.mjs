// 三维网格 → 平面线稿（案例页的正投影图用，2026-12-07）。
//
// 输入是一组摆好位姿的网格，输出是某个正投影方向上看得见的线：
//   sil  轮廓：一侧是空白
//   out  前后件之间的边：两侧深度差一截或属于不同的件
//   in   件自己的折线
// 只出线，不出明暗（CLAUDE.md「出图原则」：平面、立面、剖面）。
// 做法：按方向光栅化一张深度图，折角大的边、边界边和轮廓边沿线取样比深度，留下看得见的一段；
// 同一处的平行线只留一条（spacing），再首尾接成折线、化简。

/** @typedef {{ id: string, kind: string, pos: Float64Array, idx: ArrayLike<number> }} Part 世界坐标（mm） */

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * @param {Part[]} parts
 * @param {{ right: number[], up: number[] }} view
 * @param {{ scale?: number, crease?: number, gap?: number, spacing?: number, innerSpacing?: number, minLen?: number, minInner?: number, eps?: number, tol?: number }} [o]
 */
export function drawLines(parts, view, o = {}) {
  const { scale = 5, crease = 32, gap = 5, spacing = 0.5, innerSpacing = 1.1, minLen = 1.2, minInner = 2.5, eps = 0.7, tol = 0.12 } = o;
  const R = view.right, U = view.up, D = cross(R, U);
  // 投影
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const proj = parts.map((p) => {
    const n = p.pos.length / 3;
    const q = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]];
      const x = dot(v, R), y = dot(v, U);
      q[i * 3] = x; q[i * 3 + 1] = y; q[i * 3 + 2] = dot(v, D);
    }
    for (const i of p.idx) {
      const x = q[i * 3], y = q[i * 3 + 1];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return q;
  });
  const PAD = 6;
  const W = Math.ceil((x1 - x0 + 2 * PAD) * scale), H = Math.ceil((y1 - y0 + 2 * PAD) * scale);
  const z = new Float32Array(W * H).fill(-Infinity);
  const ids = new Int32Array(W * H).fill(-1);
  const X = (x) => (x - x0 + PAD) * scale, Y = (y) => (y - y0 + PAD) * scale;
  parts.forEach((p, pi) => {
    const q = proj[pi];
    for (let t = 0; t < p.idx.length; t += 3) {
      const a = p.idx[t] * 3, b = p.idx[t + 1] * 3, c = p.idx[t + 2] * 3;
      const ax = X(q[a]), ay = Y(q[a + 1]), bx = X(q[b]), by = Y(q[b + 1]), cx = X(q[c]), cy = Y(q[c + 1]);
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-9) continue;
      const lx = Math.max(0, Math.floor(Math.min(ax, bx, cx))), hx = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const ly = Math.max(0, Math.floor(Math.min(ay, by, cy))), hy = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = ly; y <= hy; y++)
        for (let x = lx; x <= hx; x++) {
          const px = x + 0.5, py = y + 0.5;
          const w0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area;
          const w1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
          const d = w0 * q[a + 2] + w1 * q[b + 2] + w2 * q[c + 2];
          const k = y * W + x;
          if (d > z[k]) { z[k] = d; ids[k] = pi; }
        }
    }
  });

  // 候选边
  const cosC = Math.cos((crease * Math.PI) / 180);
  const cand = [];
  parts.forEach((p, pi) => {
    const q = proj[pi];
    const weld = new Map(), rep = new Int32Array(p.pos.length / 3);
    for (let i = 0; i < rep.length; i++) {
      const k = `${Math.round(p.pos[i * 3] * 40)},${Math.round(p.pos[i * 3 + 1] * 40)},${Math.round(p.pos[i * 3 + 2] * 40)}`;
      if (!weld.has(k)) weld.set(k, i);
      rep[i] = weld.get(k);
    }
    const edges = new Map();
    for (let t = 0; t < p.idx.length; t += 3) {
      const v = [rep[p.idx[t]], rep[p.idx[t + 1]], rep[p.idx[t + 2]]];
      if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
      const P = v.map((i) => [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]]);
      const n = cross([P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]]);
      const l = Math.hypot(...n);
      if (l < 1e-9) continue;
      n[0] /= l; n[1] /= l; n[2] /= l;
      for (let e = 0; e < 3; e++) {
        const a = v[e], b = v[(e + 1) % 3];
        const k = a < b ? a * 4194304 + b : b * 4194304 + a;
        let E = edges.get(k);
        if (!E) edges.set(k, (E = { a, b, n: [] }));
        E.n.push(n);
      }
    }
    for (const { a, b, n } of edges.values()) {
      let ok = n.length === 1;
      if (!ok) {
        const s = n.map((m) => dot(m, D));
        ok = s.some((v) => v > 1e-4) && s.some((v) => v < -1e-4);
        if (!ok) for (let i = 1; i < n.length && !ok; i++) ok = Math.abs(dot(n[0], n[i])) < cosC;
      }
      if (!ok) continue;
      const ax = q[a * 3], ay = q[a * 3 + 1], bx = q[b * 3], by = q[b * 3 + 1];
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.05) continue;
      cand.push({ pi, ax, ay, az: q[a * 3 + 2], bx, by, bz: q[b * 3 + 2], len });
    }
  });

  // 沿边取样：看得见吗、是哪一类
  const at = (px, py) => { const x = Math.floor(px), y = Math.floor(py); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
  const segs = [];
  for (const c of cand) {
    const n = Math.max(2, Math.ceil(c.len * 2.5));
    const nx = -(c.by - c.ay) / c.len, ny = (c.bx - c.ax) / c.len;
    let run = null;
    const flush = (t) => { if (run) { segs.push({ ...run, t1: t, c }); run = null; } };
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = X(c.ax + (c.bx - c.ax) * t), y = Y(c.ay + (c.by - c.ay) * t), d = c.az + (c.bz - c.az) * t;
      const sides = [-1, 1].map((s) => at(x + nx * s * 1.6, y + ny * s * 1.6));
      const zs = sides.map((k) => (k < 0 ? -Infinity : z[k]));
      const vis = Math.min(zs[0], zs[1]) <= d + eps && Math.max(zs[0], zs[1]) >= d - 3;
      if (!vis) { flush(t); continue; }
      const empty = zs.some((v) => v === -Infinity);
      const cls = empty ? 'sil' : Math.abs(zs[0] - zs[1]) > gap || (ids[sides[0]] !== ids[sides[1]] && Math.abs(zs[0] - zs[1]) > gap * 0.35) ? 'out' : 'in';
      if (run && run.cls !== cls) flush(t);
      if (!run) run = { cls, t0: t };
    }
    flush(1);
  }
  const lines = segs
    .map((s) => ({ cls: s.cls, kind: parts[s.c.pi].kind, p: [s.c.ax + (s.c.bx - s.c.ax) * s.t0, s.c.ay + (s.c.by - s.c.ay) * s.t0], q: [s.c.ax + (s.c.bx - s.c.ax) * s.t1, s.c.ay + (s.c.by - s.c.ay) * s.t1] }))
    .map((s) => ({ ...s, len: Math.hypot(s.q[0] - s.p[0], s.q[1] - s.p[1]) }))
    .filter((s) => s.len > 0.08);

  // 首尾接成折线（同一类、同一种件）
  const chains = [];
  const groups = new Map();
  for (const l of lines) { const k = l.cls + '|' + l.kind; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(l); }
  const key = (p) => `${Math.round(p[0] * 5)},${Math.round(p[1] * 5)}`;
  for (const [g, ls] of groups) {
    const ends = new Map();
    const add = (k, i) => { if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); };
    ls.forEach((l, i) => { add(key(l.p), i); add(key(l.q), i); });
    const used = new Uint8Array(ls.length);
    const order = ls.map((_, i) => i).sort((a, b) => ls[b].len - ls[a].len);
    for (const s of order) {
      if (used[s]) continue;
      used[s] = 1;
      const pts = [ls[s].p, ls[s].q];
      for (const dir of [1, 0]) {
        for (;;) {
          const tip = dir ? pts[pts.length - 1] : pts[0], prev = dir ? pts[pts.length - 2] : pts[1];
          const ux = tip[0] - prev[0], uy = tip[1] - prev[1], ul = Math.hypot(ux, uy) || 1;
          let best = -1, bc = 0.35, bp = null;
          for (const i of ends.get(key(tip)) ?? []) {
            if (used[i]) continue;
            const o2 = key(ls[i].p) === key(tip) ? ls[i].q : ls[i].p;
            const vx = o2[0] - tip[0], vy = o2[1] - tip[1], vl = Math.hypot(vx, vy);
            if (vl < 1e-6) { used[i] = 1; continue; }
            const c = (ux * vx + uy * vy) / (ul * vl);
            if (c > bc) { bc = c; best = i; bp = o2; }
          }
          if (best < 0) break;
          used[best] = 1;
          if (dir) pts.push(bp); else pts.unshift(bp);
          if (pts.length > 4000) break;
        }
      }
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const [cls, kind] = g.split('|');
      chains.push({ cls, kind, pts, len });
    }
  }

  // 同一处的平行线只留一条：先画重要的、长的
  const RANK = { sil: 0, out: 1, in: 2 };
  chains.sort((a, b) => RANK[a.cls] - RANK[b.cls] || b.len - a.len);
  const G = 0.25, GW = Math.ceil((x1 - x0 + 2 * PAD) / G), GH = Math.ceil((y1 - y0 + 2 * PAD) / G);
  const occ = new Float32Array(GW * GH).fill(99); // 已画线的方向（0..π），99 = 空
  const out = [];
  for (const c of chains) {
    if (c.len < (c.cls === 'in' ? minInner : minLen)) continue;
    const r = Math.ceil((c.cls === 'in' ? innerSpacing : spacing) / G);
    const keep = [];
    let run = null;
    const marks = [];
    for (let i = 1; i < c.pts.length; i++) {
      const [ax, ay] = c.pts[i - 1], [bx, by] = c.pts[i];
      const l = Math.hypot(bx - ax, by - ay);
      if (l < 1e-6) continue;
      const th = ((Math.atan2(by - ay, bx - ax) % Math.PI) + Math.PI) % Math.PI;
      const n = Math.max(1, Math.ceil(l / 0.4));
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n;
        const gx = Math.round((x - x0 + PAD) / G), gy = Math.round((y - y0 + PAD) / G);
        let hit = false;
        for (let dy = -r; dy <= r && !hit; dy++)
          for (let dx = -r; dx <= r && !hit; dx++) {
            const X2 = gx + dx, Y2 = gy + dy;
            if (X2 < 0 || Y2 < 0 || X2 >= GW || Y2 >= GH) continue;
            const v = occ[Y2 * GW + X2];
            if (v > 9) continue;
            let dth = Math.abs(v - th);
            dth = Math.min(dth, Math.PI - dth);
            if (dth < 0.3) hit = true;
          }
        if (hit) { if (run) { keep.push(run); run = null; } }
        else { if (!run) run = []; run.push([x, y]); marks.push([gx, gy, th]); }
      }
    }
    if (run) keep.push(run);
    for (const [gx, gy, th] of marks) if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) occ[gy * GW + gx] = th;
    for (const k of keep) {
      const s = simplify(k, tol);
      let len = 0;
      for (let i = 1; i < s.length; i++) len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
      if (len >= (c.cls === 'in' ? minInner : minLen)) out.push({ cls: c.cls, kind: c.kind, pts: s });
    }
  }
  return { lines: out, box: [x0, y0, x1, y1], z, ids, W, H, scale, PAD };
}

export function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const l = Math.hypot(bx - ax, by - ay);
    let m = -1, md = tol;
    for (let i = a + 1; i < b; i++) {
      const d = l < 1e-9 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / l;
      if (d > md) { md = d; m = i; }
    }
    if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** 折线 → SVG path 的 d（y 向上翻成向下），相对坐标、一位小数 */
export function pathOf(lines, ox = 0, oy = 0, dec = 1) {
  const f = 10 ** dec, r = (v) => Math.round(v * f);
  const s = (v) => String(v / f).replace(/^(-?)0\./, '$1.');
  let d = '';
  for (const l of lines) {
    let px = r(l.pts[0][0] + ox), py = r(-l.pts[0][1] + oy);
    d += `M${s(px)} ${s(py)}`;
    let seg = '';
    for (let i = 1; i < l.pts.length; i++) {
      const x = r(l.pts[i][0] + ox), y = r(-l.pts[i][1] + oy);
      if (x === px && y === py) continue;
      seg += (seg ? ' ' : 'l') + `${s(x - px)} ${s(y - py)}`;
      px = x; py = y;
    }
    d += seg;
  }
  return d;
}
