/* Finds the receipt in a photo: a bright piece of paper with four sides. Takes a small copy of the photo (RGBA pixels) and gives the
   frame around it as fractions, or null when it isn't sure. Then the whole photo is kept, so nothing is ever cut by a wild guess. */
const Paper = (() => {
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function hull(p) { p = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = l => { const o = []; for (const q of l) { while (o.length > 1 && cross(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q) } o.pop(); return o }; return [...half(p), ...half([...p].reverse())] }
  /* the smallest box around it at any angle: paper fills it, a plate or a hand doesn't */
  function boxArea(h) { let best = Infinity; for (let i = 0; i < h.length; i++) { const [a, b] = [h[i], h[(i + 1) % h.length]], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]; let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity; for (const q of h) { const x = q[0] * u[0] + q[1] * u[1], y = q[1] * u[0] - q[0] * u[1]; x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y) } best = Math.min(best, (x2 - x1 + 1) * (y2 - y1 + 1)) } return best }

  const value = (px, N) => { const v = new Float32Array(N); for (let i = 0; i < N; i++) { const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2]; v[i] = .3 * r + .59 * g + .11 * b - .7 * (Math.max(r, g, b) - Math.min(r, g, b)) } return v }; // white paper is bright and has no color
  /* a screenshot has areas of exactly one color, which a photo never has */
  function screen(px, w, h) { const N = w * h, v = value(px, N); let flat = 0; for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) if (Math.abs(v[y * w + x] - v[y * w + x - 1]) < .05) flat++; return flat > N * .4 }

  function find(px, w, h) {
    if (screen(px, w, h)) return null; const N = w * h, v = value(px, N);
    const near = (src, pick) => { const o = new Float32Array(N); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = src[y * w + x]; for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) m = pick(m, src[j * w + i]); o[y * w + x] = m } return o };
    let s = v; for (const f of [Math.max, Math.max, Math.min, Math.min, Math.min, Math.min, Math.max, Math.max]) s = near(s, f); // print and thin bridges disappear
    const sorted = [...s].sort((a, b) => a - b); let best = null; const seen = new Set();
    for (let q = .08; q < .95; q += .06) {
      const cut = Math.round((sorted[Math.floor(q * (N - 1))] + 4)); if (seen.has(cut)) continue; seen.add(cut); const id = new Int32Array(N);
      for (let start = 0, k = 0; start < N; start++) {
        if (id[start] || s[start] < cut) continue; k++; const at = [start]; id[start] = k; for (let i = 0; i < at.length; i++) { const p = at[i], x = p % w; for (const n of [x && p - 1, x < w - 1 && p + 1, p - w, p + w]) if (n !== false && n >= 0 && n < N && !id[n] && s[n] >= cut) { id[n] = k; at.push(n) } }
        if (at.length < N * .07 || at.length > N * .93) continue;
        const rim = [], edge = []; for (const p of at) { const x = p % w, y = (p - x) / w; if (!x || !y || x === w - 1 || y === h - 1 || id[p - 1] !== k || id[p + 1] !== k || id[p - w] !== k || id[p + w] !== k) rim.push([x, y]) }
        const hu = hull(rim); if (hu.length < 4) continue; const fill = at.length / boxArea(hu); if (fill < .84) continue;
        for (const [x, y] of rim) for (const [i, j] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) { const a = x + i, b = y + j, c = x - i, d = y - j; if (a >= 0 && b >= 0 && a < w && b < h && c >= 0 && d >= 0 && c < w && d < h && id[b * w + a] !== k && id[d * w + c] === k) edge.push(s[d * w + c] - s[b * w + a]) } if (edge.length < 12) continue;
        edge.sort((a, b) => a - b); const step = edge[Math.floor(edge.length * .2)]; if (step < 14) continue; // it drops off sharply on every side, which a change of light doesn't
        const xs = rim.map(p => p[0]), ys = rim.map(p => p[1]), b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], score = fill * fill * Math.min(step, 60) * Math.sqrt(at.length / N); if (!best || score > best.score) best = { score, b };
      }
    }
    if (!best) return null; const [x1, y1, x2, y2] = best.b, pad = .015 * Math.max(w, h) + 1, x = Math.max(0, x1 - pad) / w, y = Math.max(0, y1 - pad) / h, r = { x, y, w: Math.min(w, x2 + 1 + pad) / w - x, h: Math.min(h, y2 + 1 + pad) / h - y };
    return r.w * r.h > .9 ? null : r;
  }
  /* The same from where the text is, on a phone that can read it: lines with their corners, upright, in pixels. Text far away from the
     rest, as on another paper beside it, stays out. The edges are taken when they hold that text, being the nicer cut. */
  function text(lines, w, h, edges) {
    const l = lines.filter(x => x.t?.trim().length > 1 && x.p?.length >= 8).map(({ t, p }) => { const xs = p.filter((_, i) => i < 8 && i % 2 === 0), ys = p.filter((_, i) => i < 8 && i % 2); return { n: t.trim().length, h: Math.hypot(p[6] - p[0], p[7] - p[1]), b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], g: -1 } }); if (l.length < 4) return edges;
    const tall = [...l].sort((a, b) => a.h - b.h)[l.length >> 1].h, near = (a, b) => a.b[0] - 14 * tall < b.b[2] && b.b[0] - 14 * tall < a.b[2] && a.b[1] - 6 * tall < b.b[3] && b.b[1] - 6 * tall < a.b[3], sets = [];
    for (const x of l) { if (x.g >= 0) continue; x.g = sets.length; const at = [x]; for (const a of at) for (const b of l) if (b.g < 0 && near(a, b)) { b.g = x.g; at.push(b) } sets.push(at) }
    const set = sets.sort((a, b) => b.reduce((s, x) => s + x.n, 0) - a.reduce((s, x) => s + x.n, 0))[0]; if (set.length < 4) return edges;
    if (edges) { const inn = set.filter(({ b }) => b[0] > edges.x * w - tall / 2 && b[1] > edges.y * h - tall / 2 && b[2] < (edges.x + edges.w) * w + tall / 2 && b[3] < (edges.y + edges.h) * h + tall / 2).length; if (inn === set.length) return edges }
    const pad = 1.6 * tall, x = Math.max(0, Math.min(...set.map(s => s.b[0])) - pad) / w, y = Math.max(0, Math.min(...set.map(s => s.b[1])) - pad) / h, r = { x, y, w: Math.min(w, Math.max(...set.map(s => s.b[2])) + pad) / w - x, h: Math.min(h, Math.max(...set.map(s => s.b[3])) + pad) / h - y };
    return r.w * r.h > .9 ? null : r;
  }
  return { find, screen, text };
})();
if (typeof module !== 'undefined') module.exports = Paper;
