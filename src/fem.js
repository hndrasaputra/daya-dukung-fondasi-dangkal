"use strict";
/* Solver elemen hingga: segitiga 15 titik, sumbu simetri / regangan bidang, Mohr-Coulomb
   (Tresca bila phi = 0) dan konsolidasi oedometrik. Regangan kecil, tarik positif, y ke atas,
   dasar fondasi di y = 0. Pasangan JavaScript dari fem.py (jaring di sini terstruktur). */
const Fem = (() => {
  const M = typeof Mesin !== "undefined" ? Mesin : require("./mesin.js");
  const rad = d => d * Math.PI / 180;
  const LATIS = [];
  for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4 - j; i++) LATIS.push([i, j]);
  const NN = LATIS.length, ND = 2 * NN;

  /* ---------- Fungsi bentuk dan kuadratur ---------- */
  const monom = (x, y) => [LATIS.map(([i, j]) => x ** i * y ** j),
    LATIS.map(([i, j]) => i * x ** Math.max(i - 1, 0) * y ** j),
    LATIS.map(([i, j]) => j * x ** i * y ** Math.max(j - 1, 0))];

  function balik(A) {
    const n = A.length, a = A.map((r, i) => r.concat(r.map((_, j) => +(i === j))));
    for (let k = 0; k < n; k++) {
      let p = k;
      for (let i = k + 1; i < n; i++) if (Math.abs(a[i][k]) > Math.abs(a[p][k])) p = i;
      [a[k], a[p]] = [a[p], a[k]];
      const d = a[k][k];
      for (let j = 0; j < 2 * n; j++) a[k][j] /= d;
      for (let i = 0; i < n; i++) {
        if (i === k) continue;
        const f = a[i][k];
        if (f) for (let j = 0; j < 2 * n; j++) a[i][j] -= f * a[k][j];
      }
    }
    return a.map(r => r.slice(n));
  }
  const INV = balik(LATIS.map(([i, j]) => monom(i / 4, j / 4)[0]));
  const bentuk = (x, y) => monom(x, y).map(v =>
    INV[0].map((_, a) => v.reduce((s, vk, k) => s + vk * INV[k][a], 0)));

  const GAUSS = (() => {
    const t = [], w = [];
    for (const [bw, a, b] of [[0.116786275726379, 0.501426509658179, 0.249286745170910],
      [0.050844906370207, 0.873821971016996, 0.063089014491502]]) {
      t.push([b, b], [a, b], [b, a]); w.push(bw, bw, bw);
    }
    const a = 0.053145049844817, b = 0.310352451033784, c = 0.636502499121399;
    t.push([a, b], [b, a], [a, c], [c, a], [b, c], [c, b]);
    for (let i = 0; i < 6; i++) w.push(0.082851075618374);
    return { t, w };
  })();
  const NG = GAUSS.w.length;

  /* ---------- Jaring terstruktur, rapat di tepi telapak ---------- */
  function garis(p0, p1, h) {
    const n = 2000, L = Math.abs(p1 - p0), t = [], kum = [0];
    let lalu = L / h(p0);
    t.push(0);
    for (let i = 1; i <= n; i++) {
      const s = i / n, r = L / h(p0 + s * (p1 - p0));
      kum.push(kum[i - 1] + (r + lalu) / 2 / n); t.push(s); lalu = r;
    }
    const m = Math.max(Math.round(kum[n]), 1), hasil = [];
    let k = 0;
    for (let i = 0; i <= m; i++) {
      const u = kum[n] * i / m;
      while (k < n - 1 && kum[k + 1] < u) k++;
      const f = (u - kum[k]) / (kum[k + 1] - kum[k] || 1);
      hasil.push(p0 + (t[k] + f * (t[k + 1] - t[k])) * (p1 - p0));
    }
    hasil[0] = p0; hasil[m] = p1;
    return hasil;
  }

  const TINGKAT = { kasar: [0.14, 0.18, 4.0, 0.55], sedang: [0.08, 0.11, 3.0, 0.4],
    halus: [0.012, 0.06, 2.5, 0.38] };

  function jaring(geo, tingkat) {
    const [tepi, dasar, maks, g] = TINGKAT[tingkat], a = geo.a;
    const hx = x => Math.min(maks * a, tepi * a + g * Math.abs(x - a));
    const hy = y => Math.min(maks * a, dasar * a + g * Math.abs(y));
    const X = geo.W > a + 1e-9 ? garis(0, a, hx).concat(garis(a, geo.W, hx).slice(1)) : garis(0, a, hx);
    const Y = garis(0, -geo.H, hy).reverse();             // dari alas ke muka
    const sudut = [], tri = [], nx = X.length, ny = Y.length, id = (i, j) => i * ny + j;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) sudut.push([X[i], Y[j]]);
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) {
      const p = id(i, j), q = id(i + 1, j), r = id(i + 1, j + 1), s = id(i, j + 1);
      if ((i + j) % 2) tri.push([p, q, s], [q, r, s]);
      else tri.push([p, q, r], [p, r, s]);
    }
    return { sudut, tri };
  }

  class Model {
    constructor(jr, aks) {
      this.aks = aks; this.sudut = jr.sudut; this.tri = jr.tri;
      const ne = jr.tri.length, peta = new Map(), X = [], sambung = [];
      for (let e = 0; e < ne; e++) {
        const [p0, p1, p2] = jr.tri[e].map(k => jr.sudut[k]);
        for (const [i, j] of LATIS) {
          const x = p0[0] + (p1[0] - p0[0]) * i / 4 + (p2[0] - p0[0]) * j / 4;
          const y = p0[1] + (p1[1] - p0[1]) * i / 4 + (p2[1] - p0[1]) * j / 4;
          const kunci = Math.round(x * 1e7) + "," + Math.round(y * 1e7);
          let n = peta.get(kunci);
          if (n === undefined) { n = X.length; X.push([x, y]); peta.set(kunci, n); }
          sambung.push(n);
        }
      }
      /* nomor ulang: urut x lalu y supaya profil matriks sempit */
      const coba = k => {
        const urut = X.map((_, i) => i).sort((p, q) => (X[p][k] - X[q][k]) || (X[p][1 - k] - X[q][1 - k]));
        const baru = new Int32Array(X.length);
        urut.forEach((lama, n) => { baru[lama] = n; });
        const awal = new Int32Array(X.length).map((_, i) => i);
        for (let e = 0; e < ne; e++) {
          let min = X.length;
          for (let a = 0; a < NN; a++) min = Math.min(min, baru[sambung[e * NN + a]]);
          for (let a = 0; a < NN; a++) {
            const n = baru[sambung[e * NN + a]];
            awal[n] = Math.min(awal[n], min);
          }
        }
        let biaya = 0;
        awal.forEach((m, i) => { biaya += (i - m) ** 2; });
        return { urut, baru, biaya };
      };
      const p0 = coba(0), p1 = coba(1), { urut, baru } = p0.biaya <= p1.biaya ? p0 : p1;
      this.X = urut.map(i => X[i]);
      this.conn = Int32Array.from(sambung, n => baru[n]);
      this.ne = ne; this.nn = X.length; this.np = ne * NG; this.ndof = 2 * this.nn;
      const bg = GAUSS.t.map(([x, y]) => bentuk(x, y));
      this.Nx = new Float64Array(this.np * NN); this.Ny = new Float64Array(this.np * NN);
      this.Nr = new Float64Array(this.np * NN); this.W = new Float64Array(this.np);
      this.r = new Float64Array(this.np); this.y = new Float64Array(this.np);
      for (let e = 0; e < ne; e++) {
        const [p0, p1, p2] = jr.tri[e].map(k => jr.sudut[k]);
        const j11 = p1[0] - p0[0], j12 = p2[0] - p0[0], j21 = p1[1] - p0[1], j22 = p2[1] - p0[1];
        const det = j11 * j22 - j12 * j21;
        for (let g = 0; g < NG; g++) {
          const [N, dxi, deta] = bg[g], k = e * NG + g;
          let r = 0, y = 0;
          for (let a = 0; a < NN; a++) {
            const n = this.conn[e * NN + a];
            r += N[a] * this.X[n][0]; y += N[a] * this.X[n][1];
          }
          this.r[k] = r; this.y[k] = y;
          this.W[k] = 0.5 * GAUSS.w[g] * Math.abs(det) * (aks ? r : 1);
          for (let a = 0; a < NN; a++) {
            this.Nx[k * NN + a] = (j22 * dxi[a] - j21 * deta[a]) / det;
            this.Ny[k * NN + a] = (-j12 * dxi[a] + j11 * deta[a]) / det;
            this.Nr[k * NN + a] = aks ? N[a] / r : 0;
          }
        }
      }
    }
    regangan(u, out) {
      const { conn, Nx, Ny, Nr } = this;
      for (let e = 0; e < this.ne; e++) for (let g = 0; g < NG; g++) {
        const k = e * NG + g;
        let exx = 0, eyy = 0, ett = 0, gxy = 0;
        for (let a = 0; a < NN; a++) {
          const n = conn[e * NN + a], ux = u[2 * n], uy = u[2 * n + 1], o = k * NN + a;
          exx += Nx[o] * ux; eyy += Ny[o] * uy; ett += Nr[o] * ux;
          gxy += Ny[o] * ux + Nx[o] * uy;
        }
        out[4 * k] = exx; out[4 * k + 1] = eyy; out[4 * k + 2] = ett; out[4 * k + 3] = gxy;
      }
      return out;
    }
    gayaDalam(sig) {
      const F = new Float64Array(this.ndof), { conn, Nx, Ny, Nr, W } = this;
      for (let e = 0; e < this.ne; e++) for (let g = 0; g < NG; g++) {
        const k = e * NG + g, w = W[k];
        const sx = sig[4 * k] * w, sy = sig[4 * k + 1] * w, st = sig[4 * k + 2] * w,
          t = sig[4 * k + 3] * w;
        for (let a = 0; a < NN; a++) {
          const n = conn[e * NN + a], o = k * NN + a;
          F[2 * n] += Nx[o] * sx + Nr[o] * st + Ny[o] * t;
          F[2 * n + 1] += Ny[o] * sy + Nx[o] * t;
        }
      }
      return F;
    }
  }

  /* ---------- Matriks profil (skyline) dan LDLT ---------- */
  class Profil {
    constructor(m, nomor, n) {
      this.n = n; this.m = m; this.nomor = nomor;
      const awal = new Int32Array(n).map((_, i) => i);
      for (let e = 0; e < m.ne; e++) {
        let min = n;
        for (let a = 0; a < NN; a++) for (let c = 0; c < 2; c++) {
          const i = nomor[2 * m.conn[e * NN + a] + c];
          if (i >= 0 && i < min) min = i;
        }
        for (let a = 0; a < NN; a++) for (let c = 0; c < 2; c++) {
          const i = nomor[2 * m.conn[e * NN + a] + c];
          if (i >= 0 && min < awal[i]) awal[i] = min;
        }
      }
      this.awal = awal;
      this.ptr = new Int32Array(n + 1);
      for (let j = 0; j < n; j++) this.ptr[j + 1] = this.ptr[j] + (j - awal[j] + 1);
      this.a = new Float64Array(this.ptr[n]);
    }
    /* rakit K = sum B' D B W; D: (np,16) tak perlu simetris (disimetriskan) */
    rakit(D) {
      const m = this.m, { conn, Nx, Ny, Nr, W } = m, { a, awal, ptr, nomor } = this;
      a.fill(0);
      const Ke = new Float64Array(ND * ND), B = new Float64Array(4 * ND),
        DB = new Float64Array(4 * ND), Ds = new Float64Array(16);
      for (let e = 0; e < m.ne; e++) {
        Ke.fill(0);
        for (let g = 0; g < NG; g++) {
          const k = e * NG + g, w = W[k];
          for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
            Ds[4 * i + j] = 0.5 * (D[16 * k + 4 * i + j] + D[16 * k + 4 * j + i]);
          for (let n = 0; n < NN; n++) {
            const o = k * NN + n, c = 2 * n;
            B[c] = Nx[o]; B[c + 1] = 0; B[ND + c] = 0; B[ND + c + 1] = Ny[o];
            B[2 * ND + c] = Nr[o]; B[2 * ND + c + 1] = 0;
            B[3 * ND + c] = Ny[o]; B[3 * ND + c + 1] = Nx[o];
          }
          for (let i = 0; i < 4; i++) for (let c = 0; c < ND; c++)
            DB[i * ND + c] = (Ds[4 * i] * B[c] + Ds[4 * i + 1] * B[ND + c] +
              Ds[4 * i + 2] * B[2 * ND + c] + Ds[4 * i + 3] * B[3 * ND + c]) * w;
          for (let p = 0; p < ND; p++) {
            const b0 = B[p], b1 = B[ND + p], b2 = B[2 * ND + p], b3 = B[3 * ND + p];
            for (let q = p; q < ND; q++)
              Ke[p * ND + q] += b0 * DB[q] + b1 * DB[ND + q] + b2 * DB[2 * ND + q] +
                b3 * DB[3 * ND + q];
          }
        }
        for (let p = 0; p < ND; p++) {
          const i = nomor[2 * conn[e * NN + (p >> 1)] + (p & 1)];
          if (i < 0) continue;
          for (let q = p; q < ND; q++) {
            const j = nomor[2 * conn[e * NN + (q >> 1)] + (q & 1)];
            if (j < 0) continue;
            const r = i < j ? i : j, c = i < j ? j : i;
            a[ptr[c] + r - awal[c]] += Ke[p * ND + q];
          }
        }
      }
    }
    faktor() {
      const { a, awal, ptr, n } = this;
      const diag = new Float64Array(n), inv = new Float64Array(n);
      for (let j = 0; j < n; j++) {
        const sj = awal[j], pj = ptr[j] - sj;
        for (let i = sj + 1; i < j; i++) {
          const si = awal[i], k0 = si > sj ? si : sj;
          a[pj + i] -= titik(a, ptr[i] - si + k0, a, pj + k0, i - k0);
        }
        let d = a[pj + j];
        for (let i = sj; i < j; i++) {
          const u = a[pj + i], l = u * inv[i];
          a[pj + i] = l;
          d -= l * u;
        }
        if (!(Math.abs(d) > 1e-12)) d = 1e-12;
        diag[j] = d; inv[j] = 1 / d;
      }
      this.diag = diag; this.inv = inv;
    }
    selesaikan(b) {
      const { a, awal, ptr, n, inv } = this, x = Float64Array.from(b);
      for (let j = 0; j < n; j++) {
        const s = awal[j];
        x[j] -= titik(a, ptr[j], x, s, j - s);
      }
      for (let j = 0; j < n; j++) x[j] *= inv[j];
      for (let j = n - 1; j >= 0; j--) {
        const s = awal[j], pj = ptr[j] - s, v = x[j];
        let i = s;
        for (; i + 3 < j; i += 4) {
          x[i] -= a[pj + i] * v; x[i + 1] -= a[pj + i + 1] * v;
          x[i + 2] -= a[pj + i + 2] * v; x[i + 3] -= a[pj + i + 3] * v;
        }
        for (; i < j; i++) x[i] -= a[pj + i] * v;
      }
      return x;
    }
  }

  /* hasil kali titik, dibuka 4 lipat */
  function titik(p, i, q, j, n) {
    let s0 = 0, s1 = 0, s2 = 0, s3 = 0, k = 0;
    for (; k + 3 < n; k += 4) {
      s0 += p[i + k] * q[j + k]; s1 += p[i + k + 1] * q[j + k + 1];
      s2 += p[i + k + 2] * q[j + k + 2]; s3 += p[i + k + 3] * q[j + k + 3];
    }
    for (; k < n; k++) s0 += p[i + k] * q[j + k];
    return s0 + s1 + s2 + s3;
  }

  /* ---------- Material ---------- */
  function elastikD(K, G, D, o) {
    for (let i = 0; i < 16; i++) D[o + i] = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
      D[o + 4 * i + j] = K - 2 * G / 3 + (i === j ? 2 * G : 0);
    D[o + 15] = G;
  }

  /* return mapping Mohr-Coulomb di ruang tegangan utama; st = [sx, sy, st, t] diubah di tempat */
  function kembaliMC(st, K, G, c, sf, cf, sp) {
    const cx = (st[0] + st[1]) / 2, dx = (st[0] - st[1]) / 2, t = st[3];
    const R = Math.hypot(dx, t);
    const P = [cx + R, cx - R, st[2]];
    let i0 = 0, i1 = 1, i2 = 2, tmp;
    if (P[i1] > P[i0]) { tmp = i0; i0 = i1; i1 = tmp; }
    if (P[i2] > P[i0]) { tmp = i2; i2 = i1; i1 = i0; i0 = tmp; }
    else if (P[i2] > P[i1]) { tmp = i1; i1 = i2; i2 = tmp; }
    const s1 = P[i0], s2 = P[i1], s3 = P[i2];
    const f = s1 - s3 + (s1 + s3) * sf - 2 * c * cf;
    if (f <= 1e-8) return false;
    const lam = K - 2 * G / 3, G2 = 2 * G;
    const n1 = [1 + sf, 0, -(1 - sf)];
    const kali = m => { const tr = lam * (m[0] + m[1] + m[2]);
      return [tr + G2 * m[0], tr + G2 * m[1], tr + G2 * m[2]]; };
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const Dm1 = kali([1 + sp, 0, -(1 - sp)]);
    const g = f / dot(Dm1, n1);
    let S = [s1 - g * Dm1[0], s2 - g * Dm1[1], s3 - g * Dm1[2]];
    if (!(S[0] >= S[1] - 1e-7 && S[1] >= S[2] - 1e-7)) {
      const kanan = (1 - sp) * s1 - 2 * s2 + (1 + sp) * s3 > 0;
      const n2 = kanan ? [1 + sf, -(1 - sf), 0] : [0, 1 + sf, -(1 - sf)];
      const m2 = kanan ? [1 + sp, -(1 - sp), 0] : [0, 1 + sp, -(1 - sp)];
      const f2 = (kanan ? s1 - s2 + (s1 + s2) * sf : s2 - s3 + (s2 + s3) * sf) - 2 * c * cf;
      const Db = kali(m2);
      const a11 = dot(Dm1, n1), a12 = dot(Db, n1), a21 = dot(Dm1, n2), a22 = dot(Db, n2);
      const det = a11 * a22 - a12 * a21;
      const g1 = (a22 * f - a12 * f2) / det, g2 = (a11 * f2 - a21 * f) / det;
      S = [s1 - g1 * Dm1[0] - g2 * Db[0], s2 - g1 * Dm1[1] - g2 * Db[1],
        s3 - g1 * Dm1[2] - g2 * Db[2]];
      const ok = g1 >= -1e-12 && g2 >= -1e-12 && S[0] >= S[1] - 1e-6 && S[1] >= S[2] - 1e-6;
      if (!ok && sf > 0) S = [c * cf / sf, c * cf / sf, c * cf / sf];
    }
    const Q = [0, 0, 0];
    Q[i0] = S[0]; Q[i1] = S[1]; Q[i2] = S[2];
    const cos2 = R > 1e-12 ? dx / R : 1, sin2 = R > 1e-12 ? t / R : 0;
    const a = Q[0], b = Q[1];
    st[0] = (a + b) / 2 + (a - b) / 2 * cos2;
    st[1] = (a + b) / 2 - (a - b) / 2 * cos2;
    st[2] = Q[2];
    st[3] = (a - b) / 2 * sin2;
    return true;
  }

  class MohrCoulomb {
    constructor(E, nu, c, phi, psi = 0) {
      this.K = E / (3 * (1 - 2 * nu)); this.G = E / (2 * (1 + nu));
      this.c = c; this.sf = Math.sin(rad(phi)); this.cf = Math.cos(rad(phi));
      this.sp = Math.sin(rad(psi));
      this.De = new Float64Array(16);
      elastikD(this.K, this.G, this.De, 0);
    }
    awal() { return null; }
    perbarui(sig, deps, hist, out, D) {
      const De = this.De, s = [0, 0, 0, 0], s2 = [0, 0, 0, 0], tr = [0, 0, 0, 0];
      for (let k = 0; k < sig.length / 4; k++) {
        for (let i = 0; i < 4; i++)
          tr[i] = s[i] = sig[4 * k + i] + De[4 * i] * deps[4 * k] + De[4 * i + 1] * deps[4 * k + 1] +
            De[4 * i + 2] * deps[4 * k + 2] + De[4 * i + 3] * deps[4 * k + 3];
        const pl = kembaliMC(s, this.K, this.G, this.c, this.sf, this.cf, this.sp);
        for (let i = 0; i < 4; i++) out[4 * k + i] = s[i];
        if (!D) continue;
        for (let i = 0; i < 16; i++) D[16 * k + i] = De[i];
        if (!pl) continue;
        const h = 1e-7;
        for (let j = 0; j < 4; j++) {
          for (let i = 0; i < 4; i++) s2[i] = tr[i] + h * De[4 * i + j];
          kembaliMC(s2, this.K, this.G, this.c, this.sf, this.cf, this.sp);
          for (let i = 0; i < 4; i++) D[16 * k + 4 * i + j] = (s2[i] - s[i]) / h + 1e-5 * De[4 * i + j];
        }
      }
      return null;
    }
    elastikKini(D, sig) {
      for (let k = 0; k < sig.length / 4; k++) for (let i = 0; i < 16; i++) D[16 * k + i] = this.De[i];
    }
  }

  class Oedometrik {
    constructor(e0, Cc, Cr, sp, nu, mc = null) {
      Object.assign(this, { e0, Cc, Cr, sp, nu });
      this.mc = mc ? { c: mc.c, sf: Math.sin(rad(mc.phi)), cf: Math.cos(rad(mc.phi)), sp: Math.sin(rad(mc.phi)) } : null;
    }
    awal(sig) {
      return Float64Array.from({ length: sig.length / 4 }, (_, k) => Math.max(-sig[4 * k + 1], this.sp[k]));
    }
    moduli(k, sv, C) {
      const Mo = Math.LN10 * (1 + this.e0[k]) * Math.max(sv, 5) / C, nu = this.nu;
      return [Mo * (1 + nu) / (3 * (1 - nu)), Mo * (1 - 2 * nu) / (2 * (1 - nu))];
    }
    perbarui(sig, deps, hist, out, D) {
      const Dr = new Float64Array(16), baris = (K, G, k) => {
        const l = K - 2 * G / 3;                     // baris sigma_y dari matriks elastik
        return l * (deps[4 * k] + deps[4 * k + 1] + deps[4 * k + 2]) + 2 * G * deps[4 * k + 1];
      };
      const hBaru = new Float64Array(sig.length / 4);
      for (let k = 0; k < sig.length / 4; k++) {
        const sv = -sig[4 * k + 1], h = hist[k], Cr = this.Cr[k], Cc = this.Cc[k];
        let [Kr, Gr] = this.moduli(k, sv, Cr);
        const sr = -baris(Kr, Gr, k);
        [Kr, Gr] = this.moduli(k, Math.min(Math.max(sv + sr / 2, 0), h), Cr);
        const naik = -baris(Kr, Gr, k), lewat = sv + naik > h;
        const alfa = lewat ? Math.min(Math.max((h - sv) / naik, 0), 1) : 1;
        let [Kc, Gc] = this.moduli(k, Math.max(sv, h), Cc);
        const sc = -baris(Kc, Gc, k) * (1 - alfa);
        [Kc, Gc] = this.moduli(k, Math.max(sv, h) + Math.max(sc, 0) / 2, Cc);
        const K = alfa * Kr + (1 - alfa) * Kc, G = alfa * Gr + (1 - alfa) * Gc;
        elastikD(K, G, Dr, 0);
        const tr = [0, 0, 0, 0];
        for (let i = 0; i < 4; i++)
          tr[i] = out[4 * k + i] = sig[4 * k + i] + Dr[4 * i] * deps[4 * k] + Dr[4 * i + 1] * deps[4 * k + 1] +
            Dr[4 * i + 2] * deps[4 * k + 2] + Dr[4 * i + 3] * deps[4 * k + 3];
        if (D) D.set(Dr, 16 * k);
        const mc = this.mc;
        if (mc) {
          const st = tr.slice();
          if (kembaliMC(st, K, G, mc.c, mc.sf, mc.cf, mc.sp)) {
            for (let i = 0; i < 4; i++) out[4 * k + i] = st[i];
            if (D) for (let j = 0; j < 4; j++) {
              const s2 = tr.slice(), h2 = 1e-7;
              for (let i = 0; i < 4; i++) s2[i] += h2 * Dr[4 * i + j];
              kembaliMC(s2, K, G, mc.c, mc.sf, mc.cf, mc.sp);
              for (let i = 0; i < 4; i++) D[16 * k + 4 * i + j] = (s2[i] - st[i]) / h2 + 1e-5 * Dr[4 * i + j];
            }
          }
        }
        hBaru[k] = Math.max(h, -out[4 * k + 1]);
      }
      return hBaru;
    }
    elastikKini(D, sig, hist) {
      for (let k = 0; k < sig.length / 4; k++) {
        const sv = -sig[4 * k + 1];
        const [K, G] = this.moduli(k, sv, sv >= hist[k] * (1 - 1e-6) ? this.Cc[k] : this.Cr[k]);
        elastikD(K, G, D, 16 * k);
      }
    }
  }

  /* ---------- Telapak kaku yang didorong ---------- */
  const norma = v => Math.sqrt(v.reduce((s, x) => s + x * x, 0));

  class Fondasi {
    constructor(m, mat, sig0, a, q0, tol = 2e-3, licin = false) {
      Object.assign(this, { m, mat, a, q0, tol, batasBagi: 5, batasMacet: 40 });
      let W = 0, H = 0;
      for (const [x, y] of m.X) { W = Math.max(W, x); H = Math.max(H, -y); }
      const tetap = new Uint8Array(m.ndof), fy = [];
      m.X.forEach(([x, y], n) => {
        const tapak = Math.abs(y) < 1e-7 && x <= a + 1e-7;
        const alas = Math.abs(y + H) < 1e-7;
        if (Math.abs(x) < 1e-7 || Math.abs(x - W) < 1e-7 || alas || (tapak && !licin)) tetap[2 * n] = 1;
        if (alas || tapak) tetap[2 * n + 1] = 1;
        if (tapak) fy.push(2 * n + 1);
      });
      this.fy = fy;
      this.nomor = new Int32Array(m.ndof).fill(-1);
      const bebas = [];
      for (let i = 0; i < m.ndof; i++) if (!tetap[i]) { this.nomor[i] = bebas.length; bebas.push(i); }
      this.bebas = Int32Array.from(bebas);
      this.K = new Profil(m, this.nomor, bebas.length);
      this.u = new Float64Array(m.ndof);
      this.sig = Float64Array.from(sig0);
      this.hist = mat.awal(this.sig);
      this.F0 = m.gayaDalam(this.sig);
      this.luas = m.aks ? a * a / 2 : a;
      this.s = 0;
      this.kurva = [[0, q0]];
      this.riwayat = [this.u.slice()];
      this.D = new Float64Array(16 * m.np);
      mat.perbarui(this.sig, new Float64Array(this.sig.length), this.hist, this.sig.slice(), this.D);
      this.perluFaktor = true;
      this.deps = new Float64Array(4 * m.np);
      this.coba = new Float64Array(4 * m.np);
    }
    faktorkan() {
      const De = new Float64Array(this.D.length);
      this.mat.elastikKini(De, this.sig, this.hist);
      for (let i = 0; i < De.length; i++) De[i] = 0.9 * this.D[i] + 0.1 * De[i];
      this.K.rakit(De);
      this.K.faktor();
      this.perluFaktor = false;
    }
    langkah(ds, maks, memori = 12) {
      const { m, bebas } = this, n = bebas.length, du = new Float64Array(m.ndof);
      for (const i of this.fy) du[i] = -ds;
      /* tebakan awal: kekakuan kali perpindahan telapak */
      m.regangan(du, this.deps);
      const s1 = new Float64Array(this.sig.length);
      for (let k = 0; k < m.np; k++) for (let i = 0; i < 4; i++) {
        let v = this.sig[4 * k + i];
        for (let j = 0; j < 4; j++) v += this.D[16 * k + 4 * i + j] * this.deps[4 * k + j];
        s1[4 * k + i] = v;
      }
      const F1 = m.gayaDalam(s1);
      let r = new Float64Array(n);
      for (let i = 0; i < n; i++) r[i] = this.F0[bebas[i]] - F1[bebas[i]];
      let x = this.K.selesaikan(r);
      const X = [], G = [];
      let terbaik = Infinity, macet = 0;
      for (let it = 0; it < maks; it++) {
        for (let i = 0; i < n; i++) du[bebas[i]] = x[i];
        const hist = this.mat.perbarui(this.sig, m.regangan(du, this.deps), this.hist, this.coba, null);
        const F = m.gayaDalam(this.coba);
        for (let i = 0; i < n; i++) r[i] = this.F0[bebas[i]] - F[bebas[i]];
        let acuan = 0;
        for (const i of this.fy) acuan += (F[i] - this.F0[i]) ** 2;
        const sisa = norma(r) / Math.max(Math.sqrt(acuan), 1e-3);
        if (sisa < this.tol) {
          for (let i = 0; i < m.ndof; i++) this.u[i] += du[i];
          this.mat.perbarui(this.sig, this.deps, this.hist, this.coba, null);
          this.sig.set(this.coba);
          this.hist = hist;
          this.mat.perbarui(this.sig, new Float64Array(this.sig.length), this.hist,
            new Float64Array(this.sig.length), this.D);
          this.perluFaktor = it > 18;
          return true;
        }
        if (!isFinite(sisa) || sisa > 50) return false;
        if (sisa < 0.9 * terbaik) { terbaik = sisa; macet = 0; } else if (++macet > this.batasMacet) return false;
        const g = this.K.selesaikan(r);
        X.push(x.slice()); G.push(g);
        if (X.length > memori) { X.shift(); G.shift(); }
        const baru = x.slice();
        for (let i = 0; i < n; i++) baru[i] += g[i];
        if (G.length > 1) {                      // percepatan Anderson (QR Gram-Schmidt)
          const Q = [], R = [], pakai = [];
          for (let j = 1; j < G.length; j++) {
            const v = new Float64Array(n);
            for (let i = 0; i < n; i++) v[i] = G[j][i] - G[j - 1][i];
            const awalN = norma(v), kol = [];
            for (let q = 0; q < Q.length; q++) {
              let s = 0;
              for (let i = 0; i < n; i++) s += Q[q][i] * v[i];
              for (let i = 0; i < n; i++) v[i] -= s * Q[q][i];
              kol.push(s);
            }
            const nv = norma(v);
            if (!(nv > 1e-8 * awalN) || !(nv > 0)) continue;
            for (let i = 0; i < n; i++) v[i] /= nv;
            kol.push(nv); Q.push(v); R.push(kol); pakai.push(j);
          }
          const c = Q.map(q => { let s = 0; for (let i = 0; i < n; i++) s += q[i] * g[i]; return s; });
          for (let q = Q.length - 1; q >= 0; q--) {
            for (let p = q + 1; p < Q.length; p++) c[q] -= R[p][q] * c[p];
            c[q] /= R[q][q];
          }
          pakai.forEach((j, q) => {
            for (let i = 0; i < n; i++) baru[i] -= (X[j][i] - X[j - 1][i] + G[j][i] - G[j - 1][i]) * c[q];
          });
        }
        x = baru;
      }
      return false;
    }
    dorong(sTarget, bagi = 0) {
      const ds = sTarget - this.s, baru = this.perluFaktor;
      if (baru) this.faktorkan();
      let ok = this.langkah(ds, baru ? 200 : 60);
      if (!ok && !baru) { this.faktorkan(); ok = this.langkah(ds, 200); }
      if (ok) {
        this.s = sTarget;
        const F = this.m.gayaDalam(this.sig);
        let R = 0;
        for (const i of this.fy) R += F[i] - this.F0[i];
        this.kurva.push([sTarget, this.q0 - R / this.luas]);
        this.riwayat.push(this.u.slice());
        return;
      }
      this.perluFaktor = true;
      if (bagi >= this.batasBagi) throw new Error(`tidak konvergen pada penurunan ${sTarget.toFixed(4)} m`);
      const tengah = this.s + ds / 2;
      this.dorong(tengah, bagi + 1);
      this.dorong(sTarget, bagi + 1);
    }
    jalankan(ds, sMaks, qHenti = Infinity, percepat = 2.5, lapor = null) {
      let s = this.s;
      try {
        while (s < sMaks - 1e-9 && this.kurva[this.kurva.length - 1][1] < qHenti) {
          s = Math.min(s + (s < 10 * ds ? ds : ds * percepat), sMaks);
          this.dorong(s);
          if (lapor) lapor(Math.min(this.s / sMaks, 1));
        }
      } catch (e) { if (!/konvergen/.test(e.message)) throw e; return false; }
      return true;
    }
    penurunanPada(q) {
      const k = this.kurva;
      let i = k.findIndex(p => p[1] >= q);
      if (i < 0) return null;
      i = Math.max(i, 1);
      const [s0, q0] = k[i - 1], [s1, q1] = k[i];
      return s0 + (q - q0) / (q1 - q0) * (s1 - s0);
    }
    uPada(q) {
      const s = this.penurunanPada(q);
      if (s === null) return null;
      const k = this.kurva;
      let i = k.findIndex(p => p[0] >= s);
      i = Math.min(Math.max(i, 1), k.length - 1);
      const f = (s - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
      return this.riwayat[i - 1].map((v, j) => (1 - f) * v + f * this.riwayat[i][j]);
    }
  }

  /* ---------- Penyiapan kasus ---------- */
  function geometriModel(d, o = {}) {
    const f = d.fondasi, B = f.B, Df = f.Df, L = f.L || B;
    let aks, a;
    if (f.bentuk === "menerus") [aks, a] = [false, B / 2];
    else if (f.bentuk === "lingkaran") [aks, a] = [true, B / 2];
    else if (L / B <= 1.5) [aks, a] = [true, Math.sqrt(B * L / Math.PI)];
    else throw new Error("FEM: L/B > 1,5 belum didukung (pilih bentuk menerus untuk fondasi panjang)");
    const kons = (d.penurunan || {}).konsolidasi;
    const H = o.tebal_model || (kons && kons.length
      ? Math.max(...kons.map(x => x.z_atas + x.tebal))
      : Math.max((d.zi_penyelidikan || 0) - Df, 5 * B));
    const W = o.lebar_model || Math.max(2 * H, 10 * a);
    return { aks, a, B, L, Df, H, W, bentuk: f.bentuk,
      dw: d.muka_air === undefined ? Infinity : d.muka_air };
  }

  function tegangan(d, geo, y, total) {
    const z = Math.min(Math.max(-y, 0), geo.H), kedalaman = geo.Df + z;
    let s = M.teganganAwal(d, kedalaman);
    if (total) s += M.GW * Math.max(kedalaman - geo.dw, 0);
    return s;
  }

  function keadaanAwal(d, geo, m, K0, total) {
    const sig = new Float64Array(4 * m.np);
    for (let k = 0; k < m.np; k++) {
      const sv = -tegangan(d, geo, m.y[k], total);
      sig[4 * k] = sig[4 * k + 2] = K0 * sv;
      sig[4 * k + 1] = sv;
    }
    return { sig, q0: tegangan(d, geo, 0, total) };
  }

  function ringkas(f, qNilai, runtuh) {
    const r = { kurva: f.kurva };
    r.s = qNilai.map(q => f.penurunanPada(q));
    r.u = qNilai.map(q => f.uPada(q));
    if (runtuh) {
      const k = f.kurva, akhir = k[k.length - 1][0];
      let i = k.findIndex(p => p[0] >= 0.85 * akhir);
      i = Math.min(i, k.length - 2);
      const u0 = f.riwayat[i], u1 = f.riwayat[f.riwayat.length - 1];
      r.uRuntuh = u1.map((v, j) => v - u0[j]);
      r.qult = Math.max(...k.map(p => p[1]));
      const ekor = k.filter(p => p[0] >= 0.8 * akhir);
      r.datar = ekor.length > 1 && ekor[ekor.length - 1][1] - ekor[0][1] < 0.02 * r.qult;
    }
    return r;
  }

  function jalanElastik(d, geo, m, qNilai, E, nu) {
    const { sig, q0 } = keadaanAwal(d, geo, m, 0.5);
    const f = new Fondasi(m, new MohrCoulomb(E, nu, 1e12, 0), sig, geo.a, q0);
    f.dorong(0.02);
    const k = (f.kurva[1][1] - q0) / 0.02, qn = k * 0.02;
    /* tambahan tegangan vertikal (tekan positif) per satuan tekanan neto, titik Gauss */
    const ds = Float64Array.from({ length: m.np }, (_, i) => -(f.sig[4 * i + 1] - sig[4 * i + 1]) / qn);
    return { k, q0, s: qNilai.map(q => (q - q0) / k), u: qNilai.map(q => f.u.map(v => v * (q - q0) / k / 0.02)), ds };
  }

  function jalanTakTerdrainase(tak, geo, m, qNilai, E, lapor) {
    const { sig, q0 } = keadaanAwal(tak, geo, m, 1.0, true);
    const f = new Fondasi(m, new MohrCoulomb(E, 0.495, tak.tanah.c, 0), sig, geo.a, q0);
    f.jalankan(0.004 * geo.a / 1.128, 0.135 * geo.a, Infinity, 2.5, lapor);
    return ringkas(f, qNilai, true);
  }

  function jalanTerdrainase(ter, geo, m, qNilai, E, nu, psi, lapor, o = {}) {
    const phi = ter.tanah.phi;
    const { sig, q0 } = keadaanAwal(ter, geo, m, 1 - Math.sin(rad(phi)));
    const f = new Fondasi(m, new MohrCoulomb(E, nu, ter.tanah.c, phi, psi), sig, geo.a, q0, o.tol || 5e-3);
    if (o.maksBagi) f.batasBagi = o.maksBagi;
    if (o.maksMacet) f.batasMacet = o.maksMacet;
    const selesai = f.jalankan(0.008 * geo.a, Math.min((psi > 0 ? 0.45 : 0.62) * geo.a, o.sMaks || Infinity), Infinity, 2.5, lapor);
    const r = ringkas(f, qNilai, true);
    r.terhenti = !selesai && !r.datar;      // iterasi tidak konvergen: q_ult belum tentu tercapai
    return r;
  }

  function jalanKonsolidasi(d, geo, m, qNilai, nu, phi, mc, qKerja, lapor) {
    const pen = d.penurunan;
    const { sig, q0 } = keadaanAwal(d, geo, m, phi ? 1 - Math.sin(rad(phi)) : 0.5);
    const lap = pen.konsolidasi.slice().sort((p, q) => p.z_atas - q.z_atas);
    const par = k => Float64Array.from({ length: m.np }, (_, i) => {
      let v = 0;
      for (const x of lap) if (-m.y[i] >= x.z_atas - 1e-9) {
        v = x[k];
        if (k === "Cr" && (v === undefined || v === null)) v = x.Cc / 5;
        if (k === "sigma_c" && (v === undefined || v === null)) v = 0;
      }
      return v;
    });
    const mat = new Oedometrik(par("e0"), par("Cc"), par("Cr"), par("sigma_c"), nu, mc);
    if (mat.Cc.some(v => !(v > 0))) throw new Error("lapisan konsolidasi harus mulai dari z = 0");
    const f = new Fondasi(m, mat, sig, geo.a, q0, 5e-3);
    f.jalankan(0.008 * geo.a, 0.6 * geo.a, Math.max(...qNilai) * 1.02, 2.5,
      () => lapor(Math.min((f.kurva[f.kurva.length - 1][1] - q0) / (qKerja - q0), 1)));
    return ringkas(f, qNilai, false);
  }

  /* tambahan tegangan vertikal di titik simpul (untuk isobar) dan di bawah pusat */
  function sebaranTegangan(m, geo, ds) {
    const jml = new Float64Array(m.nn), bobot = new Float64Array(m.nn), a = geo.a;
    const gx = new Float64Array(m.np);
    for (let e = 0; e < m.ne; e++) {
      const [p0, p1, p2] = m.tri[e].map(k => m.sudut[k]);
      for (let g = 0; g < NG; g++) {
        const [s, t] = GAUSS.t[g];
        gx[e * NG + g] = p0[0] + (p1[0] - p0[0]) * s + (p2[0] - p0[0]) * t;
      }
      for (let p = 0; p < NN; p++) {
        const n = m.conn[e * NN + p], [x, y] = m.X[n];
        for (let g = 0; g < NG; g++) {
          const k = e * NG + g, w = 1 / ((gx[k] - x) ** 2 + (m.y[k] - y) ** 2 + 1e-9) ** 1;
          jml[n] += w * ds[k]; bobot[n] += w;
        }
      }
    }
    const nil = jml.map((v, n) => v / bobot[n]);
    const zmaks = Math.min(geo.H, 6 * a), sumbu = [];
    for (let i = 0; i < 200; i++) {
      const z = 0.02 + i * (zmaks - 0.02) / 199, dekat = [];
      for (let k = 0; k < m.np; k++) {
        const d2 = (gx[k] - 0.08 * a) ** 2 + (m.y[k] + z) ** 2;
        if (dekat.length < 4 || d2 < dekat[3][0]) {
          dekat.push([d2, ds[k]]); dekat.sort((p, q) => p[0] - q[0]);
          if (dekat.length > 4) dekat.pop();
        }
      }
      sumbu.push([z, dekat.reduce((s, v) => s + v[1], 0) / dekat.length]);
    }
    return { nil, sumbu };
  }

  /* ---------- Telapak persegi kaku 3D elastik: heksahedron 27 titik ---------- */
  const lagrange = x => [[x * (x - 1) / 2, 1 - x * x, x * (x + 1) / 2], [x - 0.5, -2 * x, x + 0.5]];

  function persegi3d(E, nu, a, b, sisiX, sisiY, dalam, lapor = () => {}) {
    const perhalus = v => v.concat(v.slice(1).map((x, i) => (x + v[i]) / 2)).sort((p, q) => p - q);
    const z = dalam.slice().reverse().map(v => 0 - v);
    const X = perhalus(sisiX), Y = perhalus(sisiY), Z = perhalus(z);
    const nx = X.length, ny = Y.length, nz = Z.length, ndof = 3 * nx * ny * nz, H = -Z[0];
    const G = E / (2 * (1 + nu)), lam = E / (3 * (1 - 2 * nu)) - 2 * G / 3;
    /* M[k][l][a][b] = integral dNa/dxi_k dNb/dxi_l pada elemen acuan */
    const gp = [-Math.sqrt(0.6), 0, Math.sqrt(0.6)], gw = [5 / 9, 8 / 9, 5 / 9];
    const M9 = Array.from({ length: 9 }, () => new Float64Array(729));
    for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) for (let r = 0; r < 3; r++) {
      const [Np, dp] = lagrange(gp[p]), [Nq, dq] = lagrange(gp[q]), [Nr, dr] = lagrange(gp[r]), w = gw[p] * gw[q] * gw[r];
      const d = [[], [], []];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) {
        d[0].push(dp[i] * Nq[j] * Nr[k]); d[1].push(Np[i] * dq[j] * Nr[k]); d[2].push(Np[i] * Nq[j] * dr[k]);
      }
      for (let k = 0; k < 3; k++) for (let l = 0; l < 3; l++) {
        const M = M9[3 * k + l];
        for (let i = 0; i < 27; i++) for (let j = 0; j < 27; j++) M[27 * i + j] += w * d[k][i] * d[l][j];
      }
    }
    const nid = (i, j, k) => (i * ny + j) * nz + k;
    const elemen = [];
    for (let i = 0; i < sisiX.length - 1; i++) for (let j = 0; j < sisiY.length - 1; j++) for (let k = 0; k < z.length - 1; k++) {
      const h = [sisiX[i + 1] - sisiX[i], sisiY[j + 1] - sisiY[j], z[k + 1] - z[k]];
      const det = h[0] * h[1] * h[2] / 8, Ke = new Float64Array(6561), dofs = new Int32Array(81);
      let n = 0;
      for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) for (let r = 0; r < 3; r++) {
        const s = nid(2 * i + p, 2 * j + q, 2 * k + r);
        dofs[n++] = 3 * s; dofs[n++] = 3 * s + 1; dofs[n++] = 3 * s + 2;
      }
      const f = [0, 1, 2].map(c => [0, 1, 2].map(e => det * 4 / (h[c] * h[e])));
      for (let p = 0; p < 27; p++) for (let q = 0; q < 27; q++) {
        const t = 27 * p + q;
        const P = [0, 1, 2].map(c => [0, 1, 2].map(e => f[c][e] * M9[3 * c + e][t]));
        const jejak = P[0][0] + P[1][1] + P[2][2];
        for (let c = 0; c < 3; c++) for (let e = 0; e < 3; e++)
          Ke[81 * (3 * p + c) + 3 * q + e] = lam * P[c][e] + G * P[e][c] + (c === e ? G * jejak : 0);
      }
      elemen.push({ Ke, dofs });
    }
    const tetap = new Uint8Array(ndof), tapak = [], u = new Float64Array(ndof);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
      const n = nid(i, j, k), alas = Math.abs(Z[k] + H) < 1e-9;
      const t = Math.abs(Z[k]) < 1e-9 && X[i] <= a + 1e-9 && Y[j] <= b + 1e-9;
      if (X[i] < 1e-9 || X[i] > X[nx - 1] - 1e-9 || alas || t) tetap[3 * n] = 1;
      if (Y[j] < 1e-9 || Y[j] > Y[ny - 1] - 1e-9 || alas || t) tetap[3 * n + 1] = 1;
      if (alas || t) tetap[3 * n + 2] = 1;
      if (t) { u[3 * n + 2] = -1; tapak.push(3 * n + 2); }
    }
    const kali = (v, out) => {
      out.fill(0);
      const lokal = new Float64Array(81);
      for (const { Ke, dofs } of elemen) {
        for (let i = 0; i < 81; i++) lokal[i] = v[dofs[i]];
        for (let i = 0; i < 81; i++) {
          let s = 0;
          const o = 81 * i;
          for (let j = 0; j < 81; j += 3) s += Ke[o + j] * lokal[j] + Ke[o + j + 1] * lokal[j + 1] + Ke[o + j + 2] * lokal[j + 2];
          out[dofs[i]] += s;
        }
      }
      return out;
    };
    /* prakondisi blok Jacobi 3x3 per titik */
    const blok = new Float64Array(3 * ndof);
    for (const { Ke, dofs } of elemen) for (let p = 0; p < 27; p++) {
      const n = dofs[3 * p] / 3;
      for (let c = 0; c < 3; c++) for (let e = 0; e < 3; e++) blok[9 * n + 3 * c + e] += Ke[81 * (3 * p + c) + 3 * p + e];
    }
    const inv = new Float64Array(3 * ndof);
    for (let n = 0; n < ndof / 3; n++) {
      const B = Array.from(blok.subarray(9 * n, 9 * n + 9));
      for (let c = 0; c < 3; c++) if (tetap[3 * n + c]) for (let e = 0; e < 3; e++) { B[3 * c + e] = B[3 * e + c] = c === e ? 1 : 0; }
      const [p, q, r, s, t, v, w, x, y] = B;
      const det = p * (t * y - v * x) - q * (s * y - v * w) + r * (s * x - t * w);
      inv.set([(t * y - v * x) / det, (r * x - q * y) / det, (q * v - r * t) / det, (v * w - s * y) / det, (p * y - r * w) / det, (r * s - p * v) / det,
        (s * x - t * w) / det, (q * w - p * x) / det, (p * t - q * s) / det], 9 * n);
    }
    const pra = (r, out) => {
      for (let n = 0; n < ndof / 3; n++) {
        const o = 9 * n, a0 = r[3 * n], a1 = r[3 * n + 1], a2 = r[3 * n + 2];
        for (let c = 0; c < 3; c++) out[3 * n + c] = tetap[3 * n + c] ? 0 : inv[o + 3 * c] * a0 + inv[o + 3 * c + 1] * a1 + inv[o + 3 * c + 2] * a2;
      }
      return out;
    };
    const Ku = kali(u, new Float64Array(ndof));
    const r = Ku.map((v, i) => tetap[i] ? 0 : -v), y = pra(r, new Float64Array(ndof)), p = y.slice(), Ap = new Float64Array(ndof);
    const dot = (p, q) => { let s = 0; for (let i = 0; i < ndof; i++) s += p[i] * q[i]; return s; };
    const r0 = Math.sqrt(dot(r, r));
    let ry = dot(r, y), sisa = 1, it = 0;
    while (it < 6000 && sisa > 1e-6) {
      kali(p, Ap);
      for (let i = 0; i < ndof; i++) if (tetap[i]) Ap[i] = 0;
      const alfa = ry / dot(p, Ap);
      for (let i = 0; i < ndof; i++) { u[i] += alfa * p[i]; r[i] -= alfa * Ap[i]; }
      pra(r, y);
      const baru = dot(r, y), beta = baru / ry;
      ry = baru;
      for (let i = 0; i < ndof; i++) p[i] = y[i] + beta * p[i];
      sisa = Math.sqrt(dot(r, r)) / r0;
      if (++it % 25 === 0) lapor(Math.min(Math.log10(1 / sisa) / 6, 1));
    }
    if (sisa > 1e-4) throw new Error("model 3D tidak konvergen");
    kali(u, Ku);
    let gaya = 0;
    for (const i of tapak) gaya += Ku[i];
    return { X, Y, Z, u, kekakuan: -4 * gaya, ndof, a, b, ne: elemen.length, iterasi: it };
  }

  function tigaDimensi(d, geo, qBersih, lapor) {
    const e = d.penurunan.elastik, a = geo.B / 2, b = geo.L / 2;
    const faktor = [0, .45, .75, .92, 1, 1.12, 1.4, 1.9, 3, 5, 9, 16];
    const dalam = [0, .02, .045, .08, .13, .2, .3, .45, .68, 1.0].map(v => v * geo.H);
    const r = persegi3d(e.Es, e.nu, a, b, faktor.map(v => v * a), faktor.map(v => v * b), dalam, lapor);
    r.s = qBersih * geo.B * geo.L / r.kekakuan;
    return r;
  }

  /* kasus: hasil Mesin.susunKasus; opsi: {tingkat, psi: null|angka|"keduanya", konvergensi, tiga, tebal_model, lebar_model} */
  function analisis(kasus, opsi = {}, lapor = () => {}) {
    const tak = kasus.find(d => d.analisis === "tak_terdrainase");
    const ter = kasus.find(d => d.analisis !== "tak_terdrainase");
    const d = ter || tak, pen = d.penurunan || {};
    if (!pen.elastik) throw new Error("FEM memerlukan Es, nu, dan Ip");
    const E = pen.elastik.Es, nu = pen.elastik.nu;
    const r0 = M.hitung(kasus[0]);
    const qKerja = r0.tekanan_untuk_penurunan || r0.q_kerja;
    if (!qKerja) throw new Error("FEM memerlukan beban V");
    const geo = geometriModel(d, opsi);
    const qRata = d.beban.V / (geo.bentuk !== "menerus" ? Math.PI * geo.a ** 2 : geo.B);
    const qNilai = [...new Set([+qRata.toFixed(1), +qKerja.toFixed(1)])].sort((p, q) => p - q);
    const iq = qNilai.indexOf(+qKerja.toFixed(1));
    const tingkat = opsi.tingkat || "sedang";
    const m = new Model(jaring(geo, tingkat), geo.aks);
    const R = { geo, E, nu, qKerja: +qKerja.toFixed(1), qRata: +qRata.toFixed(1), qNilai, iq, tingkat,
      ne: m.ne, nn: m.nn };
    const lap = nama => p => lapor(nama, p);

    lapor("elastik linear", 0);
    R.elastik = jalanElastik(d, geo, m, qNilai, E, nu);
    R.tegangan = sebaranTegangan(m, geo, R.elastik.ds);
    delete R.elastik.ds;
    if (tak) {
      lapor("tak terdrainase (Tresca)", 0);
      R.tt = jalanTakTerdrainase(tak, geo, m, qNilai, E, lap("tak terdrainase (Tresca)"));
    }
    const phi = ter ? ter.tanah.phi : null;
    if (ter && phi > 0) {
      const dua = opsi.psi === "keduanya";
      const psi = dua || opsi.psi === undefined || opsi.psi === null ? phi : opsi.psi;
      R.psi = psi;
      lapor("terdrainase (Mohr-Coulomb)", 0);
      R.tr = jalanTerdrainase(ter, geo, m, qNilai, E, nu, psi, lap("terdrainase (Mohr-Coulomb)"));
      if (dua) {
        /* aliran tak terasosiasi konvergen lambat: jaring kasar, cukup sampai rentang layan 200 mm */
        lapor("terdrainase, ψ = 0", 0);
        const kasar = new Model(jaring(geo, "kasar"), geo.aks);
        R.trn = jalanTerdrainase(ter, geo, kasar, qNilai, E, nu, 0, lap("terdrainase, ψ = 0"), { tol: 1e-2, sMaks: 0.2, maksBagi: 6, maksMacet: 80 });
        delete R.trn.u; delete R.trn.uRuntuh;
      }
    }
    if (pen.konsolidasi && pen.konsolidasi.length) {
      lapor("konsolidasi", 0);
      R.kons = jalanKonsolidasi(d, geo, m, qNilai, nu, phi, null, qKerja, lap("konsolidasi"));
      if (ter && phi > 0) {
        lapor("konsolidasi + Mohr-Coulomb", 0);
        const kasar = new Model(jaring(geo, "kasar"), geo.aks);
        R.konsmc = jalanKonsolidasi(d, geo, kasar, qNilai, nu, phi, { c: ter.tanah.c, phi }, qKerja, lap("konsolidasi + Mohr-Coulomb"));
        delete R.konsmc.u;
      }
    }
    if (opsi.tiga !== false && (geo.bentuk === "persegi" || geo.bentuk === "rakit")) {
      lapor("model 3D elastik", 0);
      R.d3 = tigaDimensi(d, geo, qKerja - R.elastik.q0, lap("model 3D elastik"));
    }
    if (opsi.konvergensi) {
      R.konvergensi = [];
      for (const t of ["kasar", "sedang", "halus"]) {
        const nama = "uji jaring " + t;
        lapor(nama, 0);
        const sama = t === tingkat, mm = sama ? m : new Model(jaring(geo, t), geo.aks);
        const el = sama ? R.elastik : jalanElastik(d, geo, mm, qNilai, E, nu);
        const baris = { tingkat: t, ne: mm.ne, nn: mm.nn, s: el.s[iq] };
        if (tak) baris.qult = (sama ? R.tt : jalanTakTerdrainase(tak, geo, mm, qNilai, E, lap(nama))).qult;
        if (R.tr) baris.qultTr = (sama && R.psi === phi ? R.tr : jalanTerdrainase(ter, geo, mm, qNilai, E, nu, phi, lap(nama))).qult;
        R.konvergensi.push(baris);
      }
    }

    /* besaran untuk digambar */
    const geser = du => {
      const jml = new Float64Array(m.nn), nb = new Float64Array(m.nn);
      const titik = LATIS.map(([i, j]) => bentuk(i / 4, j / 4));
      for (let e = 0; e < m.ne; e++) {
        const [p0, p1, p2] = m.tri[e].map(k => m.sudut[k]);
        const j11 = p1[0] - p0[0], j12 = p2[0] - p0[0], j21 = p1[1] - p0[1], j22 = p2[1] - p0[1];
        const det = j11 * j22 - j12 * j21;
        for (let p = 0; p < NN; p++) {
          const [N, dxi, deta] = titik[p];
          let exx = 0, eyy = 0, gxy = 0, ux0 = 0, x = 0, dux = 0;
          for (let a = 0; a < NN; a++) {
            const n = m.conn[e * NN + a], nx = (j22 * dxi[a] - j21 * deta[a]) / det,
              ny = (-j12 * dxi[a] + j11 * deta[a]) / det;
            exx += nx * du[2 * n]; eyy += ny * du[2 * n + 1];
            gxy += ny * du[2 * n] + nx * du[2 * n + 1];
            ux0 += N[a] * du[2 * n]; x += N[a] * m.X[n][0]; dux += nx * du[2 * n];
          }
          const ett = m.aks ? (x > 1e-9 ? ux0 / x : dux) : 0;
          const c = (exx + eyy) / 2, R2 = Math.hypot((exx - eyy) / 2, gxy / 2);
          const n = m.conn[e * NN + p];
          jml[n] += Math.max(c + R2, c - R2, ett) - Math.min(c + R2, c - R2, ett);
          nb[n] += 1;
        }
      }
      return jml.map((v, n) => v / nb[n]);
    };
    if (R.tt) R.tt.gamma = geser(R.tt.uRuntuh);
    if (R.tr) R.tr.gamma = geser(R.tr.uRuntuh);
    const sub = [], idx = new Map(LATIS.map(([i, j], k) => [i + "," + j, k]));
    const id = (i, j) => idx.get(i + "," + j);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - j; i++) {
      sub.push([id(i, j), id(i + 1, j), id(i, j + 1)]);
      if (i + j < 3) sub.push([id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]);
    }
    const tri = [];
    for (let e = 0; e < m.ne; e++) for (const t of sub) tri.push(t.map(k => m.conn[e * NN + k]));
    R.gambar = { X: m.X, tri, sudut: m.sudut, elemen: m.tri };
    return R;
  }

  /* ---------- Uji terhadap solusi eksak ---------- */
  function verifikasi(lapor = () => {}) {
    const a = 1, E = 10000, hasil = [];
    const fondasi = (W, H, mat, aks, q0, K0, tingkat, tol, licin) => {
      const m = new Model(jaring({ a, W, H }, tingkat), aks);
      const sig = new Float64Array(4 * m.np);
      for (let k = 0; k < m.np; k++) {
        sig[4 * k] = sig[4 * k + 2] = -K0 * q0;
        sig[4 * k + 1] = -q0;
      }
      return new Fondasi(m, mat, sig, a, q0, tol, licin);
    };
    const maks = f => Math.max(...f.kurva.map(p => p[1]));
    let f;
    lapor("uji solver: elastik");
    f = fondasi(60, 60, new MohrCoulomb(E, 0.3, 1e12, 0), true, 0, 1, "sedang", 2e-3, true);
    f.dorong(0.01);
    hasil.push(["Telapak bundar kaku licin, setengah-ruang elastik: penurunan (mm)",
      Math.PI * f.kurva[1][1] * a * (1 - 0.3 ** 2) / (2 * E) * 1000, 10]);
    for (const [nama, aks, Nc, licin] of [["Lingkaran kasar, φ = 0: Nc", true, 6.05, false],
      ["Lingkaran licin, φ = 0: Nc", true, 5.69, true],
      ["Lajur (Prandtl), φ = 0: Nc = π + 2", false, Math.PI + 2, false]]) {
      lapor("uji solver: " + nama);
      f = fondasi(12, 6, new MohrCoulomb(E, 0.495, 50, 0), aks, 0, 1, aks && !licin ? "halus" : "sedang", 2e-3, licin);
      f.jalankan(0.004, 0.3);
      hasil.push([nama, Nc, maks(f) / 50]);
    }
    lapor("Prandtl-Reissner");
    const nq = Math.exp(Math.PI * Math.tan(rad(25))) * Math.tan(rad(57.5)) ** 2;
    const nc = (nq - 1) / Math.tan(rad(25));
    f = fondasi(20, 10, new MohrCoulomb(15000, 0.3, 5, 25, 25), false, 32, 0.6, "sedang", 5e-3);
    f.jalankan(0.008, 0.6);
    hasil.push(["Lajur tanpa berat, c = 5, φ = 25°, q = 32: q ult (kPa)", 5 * nc + 32 * nq, maks(f)]);
    lapor("oedometer");
    const m = new Model(jaring({ a: 1, W: 1, H: 4 }, "kasar"), false);
    const sig = new Float64Array(4 * m.np);
    for (let k = 0; k < m.np; k++) { sig[4 * k] = sig[4 * k + 2] = -30; sig[4 * k + 1] = -60; }
    const penuh = v => Float64Array.from({ length: m.np }, () => v);
    f = new Fondasi(m, new Oedometrik(penuh(1), penuh(0.3), penuh(0.05), penuh(120), 0.3), sig, 1, 60, 1e-4);
    f.jalankan(0.004, 0.6, 320, 1.0);
    const eksak = 4 / 2 * (0.05 * Math.log10(120 / 60) + 0.3 * Math.log10(300 / 120));
    hasil.push(["Kolom oedometer 4 m, 60 → 300 kPa: penurunan (mm)", eksak * 1000,
      f.penurunanPada(300) * 1000]);
    return hasil;
  }

  return { TINGKAT, analisis, verifikasi, persegi3d, geometriModel, jaring, Model, Fondasi, MohrCoulomb, Oedometrik };
})();
if (typeof module !== "undefined") module.exports = Fem;
