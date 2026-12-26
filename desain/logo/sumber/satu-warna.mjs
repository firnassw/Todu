// Tanda Todu satu warna sebagai satu jalur bersih (tanpa mask dan clip), supaya bisa dipakai di SVG, FigCraft, dan VectorDrawable Android.
// Kanvas 256. Lubang bingkai digambar berlawanan arah, jadi benar untuk aturan nonzero maupun evenodd.
const r = n => +n.toFixed(2);
const batu = (cx, cy, rx, ry, putar, k = 72, n = 2.5) => { const h = []; for (let i = 0; i < k; i++) { const a = 2 * Math.PI * i / k, c = Math.cos(a), s = Math.sin(a); let x = Math.sign(c) * Math.abs(c) ** (2 / n), z = Math.sign(s) * Math.abs(s) ** (2 / n); x += .07 * z * (1 - x * x); z *= 1 - .06 * x; x *= rx; z *= ry; h.push([cx + x * Math.cos(putar) - z * Math.sin(putar), cy - (x * Math.sin(putar) + z * Math.cos(putar))]); } return h; };
const lengkung = h => { const k = h.length, t = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m = t(h[k - 1], h[0]); return `M${r(m[0])} ${r(m[1])}` + h.map((p, i) => { const q = t(p, h[(i + 1) % k]); return ` Q${r(p[0])} ${r(p[1])} ${r(q[0])} ${r(q[1])}`; }).join('') + ' Z'; };
const kubik = (p, a, b, c, n = 60) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [0, 1].map(j => u ** 3 * p[j] + 3 * u * u * t * a[j] + 3 * u * t * t * b[j] + t ** 3 * c[j]); });
const luas = h => h.reduce((s, p, i) => { const q = h[(i + 1) % h.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// Sutherland-Hodgman: potong bentuk apa pun dengan bentuk cembung
const potong = (isi, alat) => { const a = luas(alat) < 0 ? [...alat].reverse() : alat; let out = isi; for (let i = 0; i < a.length; i++) { const [A, B] = [a[i], a[(i + 1) % a.length]], sisi = p => (B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0]), src = out; out = []; for (let j = 0; j < src.length; j++) { const p = src[j], q = src[(j + 1) % src.length], sp = sisi(p), sq = sisi(q); if (sp >= 0) out.push(p); if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } } return out; };
const ringkas = (h, e = .025) => { const f = (a, b) => { let m = 0, k = -1; const [p, q] = [h[a], h[b]], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((q[0] - p[0]) * (p[1] - h[i][1]) - (p[0] - h[i][0]) * (q[1] - p[1])) / L; if (d > m) { m = d; k = i; } } return m > e ? [...f(a, k), ...f(k, b)] : [h[a]]; }; const t = Math.floor(h.length / 2); return [...f(0, t), ...f(t, h.length - 1), h.at(-1)]; };
const poli = h => ringkas(h).map((p, i) => (i ? 'L' : 'M') + r(p[0]) + ' ' + r(p[1])).join(' ') + ' Z';

const LUAR = batu(128, 128, 114, 107, -.08), LUBANG = batu(129, 129, 90, 82.8, .1), DALAM = batu(129, 129, 80, 73.6, .1, 180);
const G = [[40, 164]]; for (const [a, b, c] of [[[73.4, 154], [86, 152], [103, 121]], [[108, 112], [112, 108], [119, 108]], [[125, 108], [131, 108], [137, 108]], [[144, 108], [148, 112], [153, 121]], [[170, 152], [182.6, 154], [216, 164]]]) G.push(...kubik(G.at(-1), a, b, c));
// celah 7,5 antara matahari dan lereng: geser garis lereng keluar sejajar
const S = G.map((p, i) => { const a = G[Math.max(0, i - 1)], b = G[Math.min(G.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] + (b[1] - a[1]) / L * 7.5, p[1] - (b[0] - a[0]) / L * 7.5]; });
const BULAT = Array.from({ length: 240 }, (_, i) => [128 + 47 * Math.cos(i * Math.PI / 120), 112 + 47 * Math.sin(i * Math.PI / 120)]);
const bentuk = [poli(potong([...S, [256, 0], [0, 0]], BULAT)), poli(potong(G, DALAM)), poli(potong([[0, 174], ...kubik([0, 174], [70, 170], [170, 174], [256, 184]), [256, 256], [0, 256]], DALAM))];
export const JALUR = [lengkung(LUAR), lengkung([...LUBANG].reverse()), ...bentuk].join(' ');
export const JARI = Math.max(...LUAR.map(p => Math.hypot(p[0] - 128, p[1] - 128)));
export const mono = f => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><title>Todu, satu warna</title><path fill="${f}" d="${JALUR}"/></svg>`;
// jalur yang sama di ukuran lain, dan kotak pembatasnya [x, y, lebar, tinggi] di kanvas 256
export const jalurSkala = s => JALUR.replace(/-?\d+(\.\d+)?/g, n => +(n * s).toFixed(4));
const X = LUAR.map(p => p[0]), Y = LUAR.map(p => p[1]); export const KOTAK = [Math.min(...X), Math.min(...Y), Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)];
