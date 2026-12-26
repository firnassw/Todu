import type { Kesibukan } from '../aturan/kelas';
import petaPagi from '../aset/batu3d/cahaya.webp';
import petaMalam from '../aset/batu3d/malam-cahaya.webp';
import urlModel from '../aset/batu3d/model.bin?url';
import isiModel from '../aset/batu3d/model.json';

/*
 * Batu yang benar-benar 3D, supaya bisa menoleh. Model dan cahayanya dikeluarkan dari Blender (batu3d.py),
 * jadi hasilnya sama dengan gambar WebP-nya. Hanya digambar saat ada yang bergerak, bukan terus-menerus.
 * Kalau WebGL tidak ada, app tetap memakai gambar WebP yang diam.
 */

type Vek = [number, number, number];
type Bagian = { awal: number; jumlah: number; warna: Vek; jenis: 'polos' | 'tinta' | 'pancar'; pusat?: Vek; atas?: Vek };
type Raut = { warna: [Vek, Vek, Vek]; pipi: Vek; mata: Bagian[]; mulut: Bagian[]; senang: Bagian[]; tunas: Bagian[] };
type Model = { titik: number; segitiga: number; pipi: [Vek, Vek]; badan: { awal: number; jumlah: number }; raut: Record<Kesibukan, Raut> };
const MODEL = isiModel as unknown as Model;

// Kameranya sama dengan siapkan() di batu3d.py: lensa 85, jarak 6,4, dilihat 9 derajat dari atas.
const VERTEKS = `#version 300 es
in vec3 aTitik; in vec3 aArah; uniform mat3 uPutar; uniform vec3 uPusat, uAtas; uniform float uBuka; out vec3 vBenda, vArah;
const vec3 POROS = vec3(0., 0., -.25); const float S = .156434, C = .987688, T = .211765;
void main() {
  vec3 p = aTitik * 4.; p -= uAtas * dot(p - uPusat, uAtas) * (1. - uBuka); vBenda = p;
  vec3 naik = vec3(0., S, C), maju = vec3(0., C, -S), n = uPutar * aArah, v = uPutar * (p - POROS) + POROS - vec3(0., -6.4 * C, 6.4 * S + .1);
  vArah = vec3(n.x, dot(n, naik), -dot(n, maju)); float d = dot(v, maju); gl_Position = vec4(v.x / T, dot(v, naik) / T, (d * 13. - 72.) / 5., d);
}`;
const FRAGMEN = `#version 300 es
precision highp float; in vec3 vBenda, vArah; out vec4 hasil;
uniform sampler2D uCahaya; uniform int uJenis; uniform vec3 uWarna, uPuncak, uTengah, uBawah, uRona, uPipi1, uPipi2;
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 layar(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 peta(vec2 m, float ke) { return lin(texture(uCahaya, vec2((m.x + ke) / 3., m.y)).rgb); }
void main() {
  if (uJenis == 3) { hasil = vec4(1.); return; }
  vec2 m = normalize(vArah).xy * .482 + .5; vec3 w = uWarna;
  if (uJenis == 0) {
    float t = vBenda.z * .62 + .5; w = t < .45 ? mix(uBawah, uTengah, smoothstep(.02, .45, t)) : mix(uTengah, uPuncak, smoothstep(.45, .95, t));
    w = mix(w, uRona, .68 * (1. - smoothstep(0., .25, distance(vBenda, uPipi1)))); w = mix(w, uRona, .68 * (1. - smoothstep(0., .25, distance(vBenda, uPipi2))));
  }
  // Bola pengukur cahayanya abu 50 persen, jadi dikali hampir dua. Angkanya disetel sampai sama dengan render Blender.
  hasil = vec4(layar(min(w * peta(m, 0.) * 1.82 + peta(m, uJenis == 2 ? 2. : 1.), 1.)), 1.);
}`;

type Pose = { toleh: number; dongak: number; miring: number; buka: number; senang: boolean; raut: Raut; warna: [Vek, Vek, Vek]; rona: Vek; malam: boolean };

class Mesin {
  readonly kanvas = document.createElement('canvas');
  private readonly gl: WebGL2RenderingContext;
  private readonly tempat = new Map<string, WebGLUniformLocation | null>();
  private readonly peta: Record<'pagi' | 'malam', WebGLTexture>;

  constructor(data: ArrayBuffer, pagi: HTMLImageElement, malam: HTMLImageElement) {
    // Kanvas bawaan browser berukuran 300 x 150, sedangkan di sini lebar dan tingginya harus selalu sama.
    this.kanvas.width = this.kanvas.height = 1;
    const gl = this.kanvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL tidak tersedia');
    this.gl = gl;
    const p = gl.createProgram()!;
    for (const [jenis, isi] of [[gl.VERTEX_SHADER, VERTEKS], [gl.FRAGMENT_SHADER, FRAGMEN]] as const) { const s = gl.createShader(jenis)!; gl.shaderSource(s, isi); gl.compileShader(s); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, 'aTitik'); gl.bindAttribLocation(p, 1, 'aArah'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'Program WebGL gagal');
    gl.useProgram(p);
    for (const u of ['uPutar', 'uPusat', 'uAtas', 'uBuka', 'uJenis', 'uWarna', 'uPuncak', 'uTengah', 'uBawah', 'uRona', 'uPipi1', 'uPipi2']) this.tempat.set(u, gl.getUniformLocation(p, u));

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, 0, MODEL.titik * 12), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(data, MODEL.titik * 12, MODEL.segitiga * 2), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 8);
    const tekstur = (g: HTMLImageElement) => {
      const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, g);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    this.peta = { pagi: tekstur(pagi), malam: tekstur(malam) };
    gl.uniform3fv(this.u('uPipi1'), MODEL.pipi[0]); gl.uniform3fv(this.u('uPipi2'), MODEL.pipi[1]); gl.enable(gl.DEPTH_TEST);
  }

  private u(nama: string) { return this.tempat.get(nama)!; }

  /** Satu kanvas WebGL dipakai bergantian oleh semua batu, lalu hasilnya disalin ke kanvas masing-masing. */
  gambar(ke: CanvasRenderingContext2D, px: number, pose: Pose) {
    const { gl, kanvas } = this;
    if (kanvas.width < px) kanvas.width = kanvas.height = px;
    gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, this.peta[pose.malam ? 'malam' : 'pagi']);
    const [a, b, c] = [pose.toleh, -pose.dongak, pose.miring], [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
    // Menoleh dulu, lalu mendongak, lalu miring. Disimpan per kolom, sesuai urutan WebGL.
    gl.uniformMatrix3fv(this.u('uPutar'), false, [cc * ca + sc * sb * sa, cb * sa, -sc * ca + cc * sb * sa, -cc * sa + sc * sb * ca, cb * ca, sc * sa + cc * sb * ca, sc * cb, -sb, cc * cb]);
    gl.uniform3fv(this.u('uPuncak'), pose.warna[0]); gl.uniform3fv(this.u('uTengah'), pose.warna[1]); gl.uniform3fv(this.u('uBawah'), pose.warna[2]); gl.uniform3fv(this.u('uRona'), pose.rona);
    const isi = (d: { awal: number; jumlah: number }) => gl.drawElements(gl.TRIANGLES, d.jumlah, gl.UNSIGNED_SHORT, d.awal * 2);
    gl.uniform1f(this.u('uBuka'), 1); gl.uniform1i(this.u('uJenis'), 0); isi(MODEL.badan);
    const r = pose.raut;
    for (const d of [...r.tunas, ...(pose.senang && r.senang.length ? r.senang : [...r.mulut, ...r.mata])]) {
      gl.uniform1i(this.u('uJenis'), { polos: 1, tinta: 2, pancar: 3 }[d.jenis]); gl.uniform3fv(this.u('uWarna'), d.warna);
      gl.uniform1f(this.u('uBuka'), d.atas ? pose.buka : 1); if (d.atas) { gl.uniform3fv(this.u('uPusat'), d.pusat!); gl.uniform3fv(this.u('uAtas'), d.atas); }
      isi(d);
    }
    ke.clearRect(0, 0, px, px); ke.drawImage(kanvas, 0, kanvas.height - px, px, px, 0, 0, px, px);
  }
}

let mesin: Mesin | null = null, janji: Promise<boolean> | null = null;
const semua = new Set<Aktor>();
export const siap3d = () => !!mesin;

const gambarDari = async (url: string) => { const g = new Image(); g.src = url; await g.decode(); return g; };
export function muat3d(): Promise<boolean> {
  janji ??= Promise.all([fetch(urlModel).then(r => r.arrayBuffer()), gambarDari(petaPagi), gambarDari(petaMalam)]).then(([data, pagi, malam]) => {
    mesin = new Mesin(data, pagi, malam);
    // Android bisa mengambil kembali memori grafis app yang lama di latar. Batunya kembali jadi gambar diam sampai layarnya dibuka lagi.
    mesin.kanvas.addEventListener('webglcontextlost', () => { mesin = janji = null; for (const a of [...semua]) a.saatMati(); });
    return true;
  }).catch(e => { console.warn('Batu 3D tidak bisa digambar, memakai gambar diam.', e); return false; });
  return janji;
}

const DERAJAT = Math.PI / 180, PIKSEL_PALING_BESAR = 760;
type Pegas = { nilai: number; laju: number; tujuan: number };
const pegas = (nilai = 0): Pegas => ({ nilai, laju: 0, tujuan: nilai });
/** Pegas yang hampir tidak memantul, supaya tolehannya terasa berat seperti batu tetapi tetap luwes. */
function langkah(p: Pegas, dt: number) {
  p.laju += (70 * (p.tujuan - p.nilai) - 14 * p.laju) * dt; p.nilai += p.laju * dt;
  if (Math.abs(p.tujuan - p.nilai) < 0.0006 && Math.abs(p.laju) < 0.004) { p.nilai = p.tujuan; p.laju = 0; return false; }
  return true;
}
const antara = (a: Vek, b: Vek, t: number) => a.map((x, i) => x + (b[i] - x) * t) as Vek;

/** Satu batu besar di layar: arah pandangnya, kedipannya, dan rautnya. */
export class Aktor {
  private toleh: Pegas; private dongak = pegas(); private bingkai = 0; private lalu = 0; private kedipMulai = 0; private kembaliNanti = 0;
  private dariWarna: { warna: [Vek, Vek, Vek]; rona: Vek; mulai: number } | null = null;
  private senangKah = false; private readonly pantau: ResizeObserver;
  private readonly ke: CanvasRenderingContext2D;

  /** istirahat: arah pandang saat tidak ada yang dilihat, dalam derajat. */
  constructor(private readonly kanvas: HTMLCanvasElement, private jenis: Kesibukan, private readonly istirahat: number, readonly saatMati: () => void) {
    this.toleh = pegas(istirahat * DERAJAT); this.ke = kanvas.getContext('2d')!;
    this.pantau = new ResizeObserver(() => this.gambar()); this.pantau.observe(kanvas); semua.add(this);
  }

  lepas() { semua.delete(this); this.pantau.disconnect(); cancelAnimationFrame(this.bingkai); clearTimeout(this.kembaliNanti); }
  get tidur() { return this.jenis === 'libur'; }
  get kotak() { return this.kanvas.getBoundingClientRect(); }

  /** Melihat ke satu arah dalam derajat (kanan dan atas positif), lalu kembali sendiri setelah beberapa saat. */
  lihat(toleh: number, dongak: number, lama: number) {
    if (this.tidur) return;
    this.toleh.tujuan = toleh * DERAJAT; this.dongak.tujuan = dongak * DERAJAT; clearTimeout(this.kembaliNanti);
    this.kembaliNanti = window.setTimeout(() => { this.toleh.tujuan = this.istirahat * DERAJAT; this.dongak.tujuan = 0; this.jalan(); }, lama);
    this.jalan();
  }

  kedip() { if (!this.tidur) { this.kedipMulai = performance.now(); this.jalan(); } }
  senang(ya: boolean) { this.senangKah = ya; this.gambar(); }

  ganti(jenis: Kesibukan, langsung: boolean) {
    if (jenis === this.jenis) return;
    const { warna, rona } = this.warnaKini(); this.jenis = jenis; this.dariWarna = langsung ? null : { warna, rona, mulai: performance.now() };
    if (this.tidur) { this.toleh.tujuan = this.istirahat * DERAJAT; this.dongak.tujuan = 0; }
    this.jalan();
  }

  private warnaKini() {
    const r = MODEL.raut[this.jenis], d = this.dariWarna, t = d ? Math.min(1, (performance.now() - d.mulai) / 260) : 1;
    if (!d || t >= 1) { this.dariWarna = null; return { warna: r.warna, rona: r.pipi }; }
    return { warna: r.warna.map((w, i) => antara(d.warna[i], w, t)) as [Vek, Vek, Vek], rona: antara(d.rona, r.pipi, t) };
  }

  /** Mata menutup lalu membuka lagi dalam 170 ms. */
  private buka() { const t = (performance.now() - this.kedipMulai) / 170; return t >= 1 ? 1 : 1 - 0.92 * Math.sin(Math.PI * Math.max(0, t)); }

  gambar() {
    const lebar = this.kanvas.clientWidth; if (!mesin || !lebar) return;
    const px = Math.min(PIKSEL_PALING_BESAR, Math.round(lebar * Math.min(devicePixelRatio, 2.5)));
    if (this.kanvas.width !== px) this.kanvas.width = this.kanvas.height = px;
    mesin.gambar(this.ke, px, { toleh: this.toleh.nilai, dongak: this.dongak.nilai, miring: Math.max(-0.07, Math.min(0.07, this.toleh.laju * 0.022)), buka: this.buka(), senang: this.senangKah, raut: MODEL.raut[this.jenis], ...this.warnaKini(), malam: document.documentElement.dataset.todu === 'Malam' });
  }

  private jalan() {
    if (this.bingkai || !mesin) return;
    this.lalu = performance.now();
    const putar = () => {
      const kini = performance.now(), dt = Math.min(1 / 30, (kini - this.lalu) / 1000); this.lalu = kini;
      // Dua langkah kecil tiap bingkai supaya pegasnya tetap halus di layar yang lambat.
      let bergerak = false; for (let i = 0; i < 2; i++) for (const p of [this.toleh, this.dongak]) bergerak = langkah(p, dt / 2) || bergerak;
      this.gambar();
      this.bingkai = bergerak || kini - this.kedipMulai < 190 || this.dariWarna ? requestAnimationFrame(putar) : 0;
    };
    this.bingkai = requestAnimationFrame(putar);
  }

  /** Untuk uji: benar kalau tidak ada yang sedang digambar. */
  get diam() { return !this.bingkai; }
}

const milik = new WeakMap<Element, Aktor>();
export const pasangkan = (batu: Element, a: Aktor) => { milik.set(batu, a); };
export const aktorDari = (batu: Element) => milik.get(batu);
export const semuaAktor = () => [...semua];
/** Untuk uji: kanvas WebGL yang dipakai bersama. */
export const kanvasUji = () => mesin?.kanvas;

// Pagi berganti malam: cahayanya ikut berganti.
if (typeof document !== 'undefined') new MutationObserver(() => { for (const a of semua) a.gambar(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-todu'] });
