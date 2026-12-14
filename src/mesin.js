"use strict";
/* Mesin hitung daya dukung fondasi dangkal. Terjemahan langsung dari daya_dukung.py.
   Satuan: m, kN, kPa, kN/m3, derajat. */
const Mesin = (() => {
  const GW = 9.81, FK_MIN = 3.0;
  const NG_TERZAGHI = [0.0, 0.01, 0.04, 0.06, 0.1, 0.14, 0.2, 0.27, 0.35, 0.44, 0.56, 0.69, 0.85,
    1.04, 1.26, 1.52, 1.82, 2.18, 2.59, 3.07, 3.64, 4.31, 5.09, 6.0, 7.08, 8.34, 9.84, 11.6, 13.7,
    16.18, 19.13, 22.65, 26.87, 31.94, 38.04, 45.41, 54.36, 65.27, 78.61, 95.03, 115.31, 140.51,
    171.99, 211.56, 261.6, 325.34, 407.11, 512.84, 650.87, 831.99, 1072.8];
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const tan = Math.tan, sin = Math.sin, atan = Math.atan, sqrt = Math.sqrt, log10 = Math.log10;
  const bulat = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
  const ada = x => x !== undefined && x !== null && x !== "";

  function faktorTerzaghi(phi) {
    if (phi === 0) return [5.70, 1.0, 0.0];
    const t = tan(rad(phi));
    const nq = Math.exp(2 * (0.75 * Math.PI - rad(phi) / 2) * t) /
      (2 * Math.cos(rad(45 + phi / 2)) ** 2);
    const i = Math.min(Math.floor(phi), 49);
    const ng = NG_TERZAGHI[i] + (phi - i) * (NG_TERZAGHI[i + 1] - NG_TERZAGHI[i]);
    return [(nq - 1) / t, nq, ng];
  }

  function faktorUmum(phi, metode) {
    if (phi === 0) return [Math.PI + 2, 1.0, 0.0];
    const t = tan(rad(phi));
    const nq = Math.exp(Math.PI * t) * tan(rad(45 + phi / 2)) ** 2;
    const nc = (nq - 1) / t;
    const ng = metode === "meyerhof" ? (nq - 1) * tan(rad(1.4 * phi))
      : metode === "hansen" ? 1.5 * (nq - 1) * t : 2 * (nq + 1) * t;
    return [nc, nq, ng];
  }

  function validasi(d) {
    const s = d.tanah, f = d.fondasi, b = d.beban || {};
    const salah = m => { throw new Error(m); };
    if (!["menerus", "persegi", "lingkaran", "rakit"].includes(f.bentuk))
      salah("fondasi.bentuk: menerus | persegi | lingkaran | rakit");
    const B = f.B;
    if (!(B > 0) || !(f.Df >= 0)) salah("B harus > 0 dan Df >= 0");
    if ((f.bentuk === "persegi" || f.bentuk === "rakit") && (ada(f.L) ? f.L : B) < B)
      salah("L adalah sisi panjang: harus >= B");
    if (!(s.phi >= 0 && s.phi <= 50) || !(s.c >= 0)) salah("phi harus 0..50 derajat dan c >= 0");
    if (s.c === 0 && s.phi === 0) salah("c dan phi tidak boleh nol bersamaan");
    if (!(s.gamma > 0) || !((ada(s.gamma_sat) ? s.gamma_sat : s.gamma) > GW))
      salah("gamma > 0 dan gamma_sat > 9,81 kN/m3");
    if (b.H && !b.V) salah("beban.H memerlukan beban.V");
    if (d.lereng_beta && f.bentuk !== "menerus")
      salah("faktor lereng Hansen hanya untuk fondasi menerus di tepi lereng");
  }

  function geometri(d) {
    const f = d.fondasi, b = d.beban || {};
    const B = f.B;
    const L = f.bentuk === "menerus" ? null : f.bentuk === "lingkaran" ? B : (ada(f.L) ? f.L : B);
    const V = b.V || 0;
    const eB = V ? Math.abs(b.MB || 0) / V : (b.eB || 0);
    const eL = V ? Math.abs(b.ML || 0) / V : (b.eL || 0);
    let B1 = B - 2 * Math.abs(eB);
    let L1 = L === null ? null : L - 2 * Math.abs(eL);
    if (B1 <= 0 || (L1 !== null && L1 <= 0)) throw new Error("eksentrisitas di luar tapak");
    if (L1 !== null && L1 < B1) [B1, L1] = [L1, B1];
    return { B, L, B1, L1, eB: Math.abs(eB), eL: Math.abs(eL) };
  }

  function tanahEfektif(d, B) {
    const s = d.tanah, Df = d.fondasi.Df, g = s.gamma;
    let dw = ada(d.muka_air) ? d.muka_air : null;
    if ((d.analisis || "terdrainase") === "tak_terdrainase") {
      const gs = ada(s.gamma_sat) ? s.gamma_sat : g;
      const q = dw === null || dw >= Df ? g * Df : g * dw + gs * (Df - dw);
      return [q, g];
    }
    if (dw === null) return [g * Df, g];
    const ge = (ada(s.gamma_sat) ? s.gamma_sat : g) - GW;
    dw = Math.max(dw, 0.0);
    if (dw <= Df) return [g * dw + ge * (Df - dw), ge];
    if (dw < Df + B) return [g * Df, ge + (dw - Df) / B * (g - ge)];
    return [g * Df, g];
  }

  const salin = o => JSON.parse(JSON.stringify(o));

  function dayaDukung(d, rinci) {
    validasi(d);
    const s = d.tanah, f = d.fondasi, bb = d.beban || {};
    const { B, L, B1, L1 } = geometri(d);
    const Df = f.Df;
    let c = s.c, phi = +s.phi;
    if (d.analisis === "tak_terdrainase" && phi !== 0)
      throw new Error("analisis tak terdrainase memakai phi = 0 dan c = su");
    if (d.geser_lokal) { c = 2 * c / 3; phi = deg(atan(2 / 3 * tan(rad(phi)))); }
    const [q, g] = tanahEfektif(d, B);
    const V = bb.V || 0, H = Math.abs(bb.H || 0), beta = d.lereng_beta || 0;
    const BL = L1 === null ? 0.0 : B1 / L1, t = tan(rad(phi));
    const hasil = {};
    if (rinci) rinci.umum = { c, phi, q, g, B, L, B1, L1, Df, V, H };

    if (!H && !beta) {
      const [nc, nq, ng] = faktorTerzaghi(phi);
      let sc, sg;
      if (f.bentuk === "lingkaran" && B1 === B) [sc, sg] = [1.3, 0.3];
      else if (L1 === null) [sc, sg] = [1.0, 0.5];
      else [sc, sg] = [1 + 0.3 * BL, 0.5 * (1 - 0.2 * BL)];
      hasil.terzaghi = sc * c * nc + q * nq + sg * g * B1 * ng;
      if (rinci) rinci.terzaghi = { nc, nq, ng, sc, sg };
    }
    const k = Df / B, kh = k <= 1 ? k : atan(k);
    const alpha = H ? deg(Math.atan2(H, V)) : 0.0;
    const A = B1 * (L1 !== null ? L1 : 1.0);
    for (const m of ["meyerhof", "hansen", "vesic"]) {
      if (beta && m === "meyerhof") continue;
      let [nc, nq, ng] = faktorUmum(phi, m);
      let ic = 1, iq = 1, ig = 1, sc, sq, sg, dc, dq, dg;
      if (m === "meyerhof") {
        const kp = tan(rad(45 + phi / 2)) ** 2, rk = sqrt(kp), w = Math.min(phi / 10, 1.0);
        sc = 1 + 0.2 * BL * kp;
        sq = sg = 1 + 0.1 * BL * kp * w;
        dc = 1 + 0.2 * k * rk;
        dq = dg = 1 + 0.1 * k * rk * w;
        if (H) {
          ic = iq = (1 - alpha / 90) ** 2;
          ig = phi === 0 || alpha >= phi ? 0.0 : (1 - alpha / phi) ** 2;
        }
      } else {
        sc = 1 + (nq / nc) * BL; sq = 1 + BL * t; sg = 1 - 0.4 * BL;
        dq = 1 + 2 * t * (1 - sin(rad(phi))) ** 2 * kh;
        dg = 1.0;
        dc = phi === 0 ? 1 + 0.4 * kh : dq - (1 - dq) / (nc * t);
        if (H) {
          const penyebut = V + (phi ? A * c / t : 0);
          if (m === "hansen") {
            if (phi === 0) ic = 0.5 + 0.5 * sqrt(Math.max(1 - H / (A * c), 0));
            else {
              iq = Math.max(1 - 0.5 * H / penyebut, 0) ** 5;
              ig = Math.max(1 - 0.7 * H / penyebut, 0) ** 5;
              ic = iq - (1 - iq) / (nq - 1);
            }
          } else {
            const mm = (2 + BL) / (1 + BL);
            if (phi === 0) ic = 1 - mm * H / (A * c * nc);
            else {
              iq = Math.max(1 - H / penyebut, 0) ** mm;
              ig = Math.max(1 - H / penyebut, 0) ** (mm + 1);
              ic = iq - (1 - iq) / (nc * t);
            }
          }
        }
      }
      let gc = 1, gq = 1, gg = 1;
      if (beta) {
        gq = gg = (1 - tan(rad(beta))) ** 2;
        gc = phi === 0 ? 1 - 2 * rad(beta) / (Math.PI + 2) : (nq * gq - 1) / (nq - 1);
        if (phi === 0 && m === "vesic") { ng = -2 * sin(rad(beta)); gg = 1.0; }
      }
      hasil[m] = c * nc * sc * dc * ic * gc + q * nq * sq * dq * iq * gq +
        0.5 * g * B1 * ng * sg * dg * ig * gg;
      if (rinci) rinci[m] = { nc, nq, ng, sc, sq, sg, dc, dq, dg, ic, iq, ig, gc, gq, gg };
    }
    return [hasil, q];
  }

  /* ---------- Penurunan ---------- */
  const deltaSigma = (qn, B, L, z) =>
    L === null ? qn * B / (B + z) : qn * B * L / ((B + z) * (L + z));

  function teganganAwal(d, z) {
    const s = d.tanah, g = s.gamma, gs = ada(s.gamma_sat) ? s.gamma_sat : g;
    const dw = ada(d.muka_air) ? d.muka_air : null;
    if (dw === null || z <= dw) return g * z;
    return g * dw + (gs - GW) * (z - dw);
  }

  function schmertmann(d, qk) {
    const f = d.fondasi, p = d.penurunan.schmertmann, B = f.B, Df = f.Df;
    let rasio, kE;
    if (f.bentuk === "menerus") [rasio, kE] = [10.0, 3.5];
    else {
      rasio = f.bentuk === "lingkaran" ? 1.0 : (f.L || B) / B;
      kE = 2.5 + Math.min(Math.max((rasio - 1) / 9, 0), 1);
    }
    const r = Math.min(rasio, 10.0);
    const zp = B * Math.min(0.5 + 0.0555 * (r - 1), 1.0);
    const zo = B * Math.min(2 + 0.222 * (r - 1), 4.0);
    const q0 = teganganAwal(d, Df), qzp = teganganAwal(d, Df + zp), dq = qk - q0;
    if (dq <= 0) return 0.0;
    const iz0 = Math.min(0.1 + 0.0111 * (r - 1), 0.2), izp = 0.5 + 0.1 * sqrt(dq / qzp);
    let total = 0, z = 0;
    for (const lap of p.lapisan) {
      let sisa = lap.tebal;
      while (sisa > 1e-9 && z < zo - 1e-9) {
        const dz = Math.min(0.05, sisa, zo - z), zm = z + dz / 2;
        const iz = zm <= zp ? iz0 + (izp - iz0) * zm / zp : izp * (zo - zm) / (zo - zp);
        total += iz / (kE * lap.qc) * dz;
        z += dz; sisa -= dz;
      }
    }
    if (z < zo - 1e-6) throw new Error(`profil qc harus sampai ${zo.toFixed(2)} m di bawah dasar`);
    const c1 = Math.max(1 - 0.5 * q0 / dq, 0.5);
    const c2 = 1 + 0.2 * log10(Math.max(p.tahun || 0.1, 0.1) / 0.1);
    return c1 * c2 * dq * total;
  }

  function konsolidasi(d, qk, rinci) {
    const f = d.fondasi, B = f.B, Df = f.Df;
    const L = f.bentuk === "menerus" ? null : (ada(f.L) ? f.L : B);
    const qn = qk - teganganAwal(d, Df);
    if (qn <= 0) return 0.0;
    let total = 0;
    for (const lap of d.penurunan.konsolidasi) {
      const h = lap.tebal / 10;
      for (let i = 0; i < 10; i++) {
        const z = lap.z_atas + (i + 0.5) * h;
        const s0 = ada(lap.sigma0) ? lap.sigma0 : teganganAwal(d, Df + z);
        const s1 = s0 + deltaSigma(qn, B, L, z);
        const sc = Math.max(ada(lap.sigma_c) ? lap.sigma_c : s0, s0);
        const cc = lap.Cc, cr = ada(lap.Cr) ? lap.Cr : lap.Cc / 5;
        const reg = s1 <= sc ? cr * log10(s1 / s0) : cr * log10(sc / s0) + cc * log10(s1 / sc);
        const S = h / (1 + lap.e0) * reg;
        total += S;
        if (rinci) rinci.push({ z, h, s0, ds: s1 - s0, s1, sc, S });
      }
    }
    return total;
  }

  function penurunan(d, qk) {
    const p = d.penurunan || {}, r = {};
    if (p.schmertmann) r.segera_schmertmann = schmertmann(d, qk);
    if (p.elastik) {
      const e = p.elastik, f = d.fondasi;
      const qn = Math.max(qk - teganganAwal(d, f.Df), 0);
      r.segera_elastik = qn * f.B * (1 - e.nu ** 2) * e.Ip / e.Es;
    }
    if (p.konsolidasi && p.konsolidasi.length) r.konsolidasi = konsolidasi(d, qk);
    return r;
  }

  function sIzin(d) {
    const p = d.penurunan || {};
    if (ada(p.s_izin_mm)) return [p.s_izin_mm / 1000, "ditetapkan perencana (9.2.4.3)"];
    if (p.gedung_tinggi) {
      const bcm = p.b_m * 100;
      return [(15 + bcm / 600) / 100, "batas atas 15 cm + b/600, gedung tinggi (9.2.4.3)"];
    }
    return [null, null];
  }

  const jumlah = o => Object.values(o).reduce((a, b) => a + b, 0);

  function qPenurunan(d, batas) {
    let lo = 0, hi = 10000;
    if (jumlah(penurunan(d, hi)) < batas) return null;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (jumlah(penurunan(d, mid)) > batas) hi = mid; else lo = mid;
    }
    return lo;
  }

  function berlapis(d, qt) {
    const l = d.lapisan_bawah, f = d.fondasi;
    const { B, B1, L1 } = geometri(d);
    const BL = L1 === null ? 0.0 : B1 / L1, Hs = l.H, Df = f.Df, g1 = d.tanah.gamma;
    if (ada(d.muka_air) && d.muka_air < Df + Hs + B)
      throw new Error("berlapis: koreksi muka air belum diprogram; hitung manual");
    const [nc, nq, ng] = faktorUmum(l.phi, "meyerhof");
    const kp = tan(rad(45 + l.phi / 2)) ** 2;
    const sc = 1 + 0.2 * BL * kp;
    const sq = 1 + (l.phi >= 10 ? 0.1 * BL * kp : 0), sg = sq;
    validasi({ tanah: { c: l.c, phi: l.phi, gamma: l.gamma }, fondasi: f });
    const qb = l.c * nc * sc + g1 * (Df + Hs) * nq * sq + 0.5 * l.gamma * B1 * ng * sg;
    let qu = qb + (1 + BL) * 2 * (l.ca || 0) * Hs / B1;
    const phi1 = d.tanah.phi;
    if (phi1 > 0 && Hs > 0)
      qu += g1 * Hs ** 2 * (1 + BL) * (1 + 2 * Df / Hs) * l.Ks * tan(rad(phi1)) / B1;
    qu -= g1 * Hs;
    return [Math.min(qu, qt), qb];
  }

  const cek = (nama, fk, minimum, pasal) => ({
    cek: nama, FK: bulat(fk, 3), minimum,
    status: fk >= minimum ? "OK" : "TIDAK MEMENUHI", pasal,
  });

  function stabilitas(d) {
    const st = d.stabilitas || {}, r = [], gempa = d.kondisi === "gempa";
    if (st.geser) {
      const g = st.geser;
      let t = g.V * tan(rad(g.delta)) + (g.ca || 0) * (g.A || 0);
      t += g.pasif_terjamin ? (g.pasif || 0) : 0;
      r.push(cek("geser", t / g.H, gempa ? 1.1 : 1.5, "9.3.3a"));
    }
    if (st.guling) r.push(cek("guling", st.guling.M_penahan / st.guling.M_guling, 2.0, "9.3.3c"));
    if (st.angkat) r.push(cek("pengangkatan", st.angkat.tahanan / st.angkat.gaya, 1.5, "9.3.3b"));
    if (st.buoyancy) {
      const g = st.buoyancy, U = g.gaya_apung;
      r.push(cek("apung (beban mati + angkur izin)",
        (g.beban_mati + (g.angkur_izin || 0)) / U, 1.5, "9.3.4a"));
      r.push(cek("apung (beban mati minimum saja)", g.beban_mati / U, 1.1, "9.3.4b"));
    }
    return r;
  }

  function hitung(d) {
    validasi(d);
    const { B, L, B1, L1, eB, eL } = geometri(d);
    const [hasil, q] = dayaDukung(d);
    let fk = ada(d.FK) ? d.FK : FK_MIN;
    const peringatan = [];
    if (d.kondisi === "gempa") {
      if (!ada(d.FK_gempa)) throw new Error("SNI 8460 tidak menetapkan FK daya dukung gempa " +
        "fondasi dangkal: isi FK gempa beserta acuannya");
      fk = d.FK_gempa;
      peringatan.push(`FK gempa = ${fk} adalah pilihan perencana, bukan angka SNI 8460.`);
    } else if (fk < FK_MIN) peringatan.push(`FK = ${fk} < 3: tidak memenuhi SNI 8460 9.2.3.1.`);
    if (d.likuifaksi_tinggi && !d.sudah_perbaikan_tanah)
      peringatan.push("Potensi likuifaksi tinggi: fondasi dangkal tidak direkomendasikan " +
        "tanpa perbaikan tanah (12.2.4.3).");
    if (eB > B / 6 || (L !== null && eL > L / 6))
      peringatan.push("e > B/6: sebagian dasar fondasi terangkat (praktik umum, bukan pasal SNI).");
    if (d.lereng_beta)
      peringatan.push("Fondasi di tepi lereng: periksa juga stabilitas global (9.6; Pasal 7).");
    if (ada(d.zi_penyelidikan)) {
      const perlu = Math.max(d.fondasi.Df + 3 * B, 6.0);
      if (d.zi_penyelidikan < perlu)
        peringatan.push(`Kedalaman penyelidikan ${d.zi_penyelidikan} m < ${perlu.toFixed(2)} m ` +
          "(Gambar 1a: terdalam dari d+3b dan 6 m).");
    }
    const metode = {};
    for (const [m, v] of Object.entries(hasil))
      metode[m] = { qult: bulat(v), qizin: bulat(v / fk), qizin_neto: bulat((v - q) / fk) };
    const dipilih = d.metode || Object.keys(hasil).reduce((a, b) => hasil[b] < hasil[a] ? b : a);
    if (!(dipilih in hasil)) throw new Error(`metode '${dipilih}' tidak berlaku untuk kasus ini`);
    let qult = hasil[dipilih];
    if (d.lapisan_bawah) {
      if ((d.beban || {}).H || d.lereng_beta)
        throw new Error("berlapis: beban miring / lereng belum diprogram");
      const [qu, qb] = berlapis(d, qult);
      qult = qu;
      metode.berlapis_meyerhof_hanna = { qult: bulat(qu), qb: bulat(qb), qizin: bulat(qu / fk) };
    }
    const qKuat = qult / fk;
    const out = { B_efektif: B1, L_efektif: L1, q_dasar: bulat(q, 2), FK: fk, metode,
      metode_dipakai: dipilih, q_izin_kekuatan: bulat(qKuat) };
    const V = (d.beban || {}).V || 0;
    if (V) {
      const qk = V / (B1 * (L1 !== null ? L1 : 1.0));
      out.q_kerja = bulat(qk);
      out.status_kekuatan = out.q_kerja <= qKuat ? "OK" : "TIDAK MEMENUHI";
    }
    let qIzin = qKuat;
    const [batas, dasar] = sIzin(d);
    const qCek = V ? out.q_kerja : qKuat;
    const s = penurunan(d, qCek), adaS = Object.keys(s).length > 0;
    let total = 0;
    if (adaS) {
      total = jumlah(s);
      out.penurunan_mm = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, bulat(v * 1000)]));
      out.penurunan_total_mm = bulat(total * 1000);
      out.tekanan_untuk_penurunan = bulat(qCek);
    }
    if (adaS && batas !== null) {
      out.s_izin_mm = bulat(batas * 1000);
      out.dasar_s_izin = dasar;
      out.status_penurunan = total <= batas ? "OK" : "TIDAK MEMENUHI";
      const qs = qPenurunan(d, batas);
      if (qs !== null) { out.q_izin_penurunan = bulat(qs); qIzin = Math.min(qIzin, qs); }
    } else peringatan.push("Penurunan belum diperiksa: q izin belum final menurut 9.2.3.");
    out.q_izin_menentukan = bulat(qIzin);
    const p = d.penurunan || {};
    if (ada(p.beda_mm) && p.jarak_kolom_m) {
      const rasio = p.beda_mm / 1000 / p.jarak_kolom_m;
      out.beda_penurunan = { rasio: rasio ? `1/${(1 / rasio).toFixed(0)}` : "0",
        status: rasio <= 1 / 300 ? "OK" : "TIDAK MEMENUHI" };
    }
    out.stabilitas = stabilitas(d);
    out.peringatan = peringatan.concat(d.peringatan_data || []);
    return out;
  }

  /* ---------- Bidang runtuh (Das 2017, Gbr. 2.1) ---------- */
  function bidang(B, Df, phi, alpha, n = 90) {
    const a = rad(alpha), p = rad(45 - phi / 2), t = tan(rad(phi));
    const r0 = B / 2 / Math.cos(a), psi0 = Math.PI - a, theta = psi0 - p, spiral = [];
    for (let i = 0; i <= n; i++) {
      const th = theta * i / n, r = r0 * Math.exp(th * t);
      spiral.push([B / 2 + r * Math.cos(psi0 - th), r * sin(psi0 - th)]);
    }
    const r1 = r0 * Math.exp(theta * t), xg = B / 2 + 2 * r1 * Math.cos(p);
    return { alpha, phi, r0, r1, theta: deg(theta), H_baji: B / 2 * tan(a),
      D: Math.max(...spiral.map(s => s[1])), L: xg - B / 2, xg, xMuka: xg + Df / tan(p), spiral };
  }

  /* ---------- Susun dua kasus (tak terdrainase dan terdrainase) dari satu isian ---------- */
  function susunKasus(p) {
    const dasar = {
      fondasi: { bentuk: p.bentuk, B: p.B, Df: p.Df },
      beban: {},
    };
    if (p.bentuk === "persegi" || p.bentuk === "rakit") dasar.fondasi.L = ada(p.L) ? p.L : p.B;
    for (const k of ["V", "H", "MB", "ML"]) if (ada(p[k])) dasar.beban[k] = p[k];
    for (const k of ["muka_air", "FK", "zi_penyelidikan", "gamma_telapak", "judul"])
      if (ada(p[k])) dasar[k] = p[k];
    const pen = {};
    if (ada(p.s_izin_mm)) pen.s_izin_mm = p.s_izin_mm;
    if (ada(p.Es) && ada(p.nu) && ada(p.Ip)) pen.elastik = { Es: p.Es, nu: p.nu, Ip: p.Ip };
    if (p.konsolidasi && p.konsolidasi.length) pen.konsolidasi = p.konsolidasi;
    if (ada(p.beda_mm) && ada(p.jarak_kolom_m)) {
      pen.beda_mm = p.beda_mm; pen.jarak_kolom_m = p.jarak_kolom_m;
    }
    if (Object.keys(pen).length) dasar.penurunan = pen;
    const kasus = [];
    for (const [an, c, phi] of [["tak_terdrainase", p.su, 0],
      ["terdrainase", ada(p.c) ? p.c : 0, p.phi]]) {
      if ((an === "tak_terdrainase" && !ada(p.su)) || (an === "terdrainase" && !ada(p.phi))) continue;
      const d = salin(dasar);
      d.analisis = an;
      d.tanah = { c, phi, gamma: p.gamma, gamma_sat: p.gamma_sat };
      const b = d.beban, st = {};
      const { B1, L1 } = geometri(d);
      if (b.H) st.geser = an === "tak_terdrainase"
        ? { V: b.V, H: Math.abs(b.H), delta: 0, ca: ada(p.ca) ? p.ca : p.su, A: B1 * (L1 || 1) }
        : { V: b.V, H: Math.abs(b.H), delta: ada(p.delta) ? p.delta : p.phi };
      if (b.MB) st.guling = { M_penahan: b.V * d.fondasi.B / 2, M_guling: Math.abs(b.MB) };
      d.stabilitas = st;
      kasus.push(d);
    }
    if (!kasus.length) throw new Error("isi su atau phi'");
    return kasus;
  }

  function studiLebar(kasus, daftarB) {
    const gt = kasus[0].gamma_telapak, baris = [];
    for (const B of daftarB) {
      try {
        const hasil = kasus.map(d => {
          const e = salin(d), f = e.fondasi;
          const rasio = (ada(f.L) ? f.L : f.B) / f.B;
          f.B = B; f.L = B * rasio;
          if (gt && (e.beban || {}).V) {
            let luas = B * (f.bentuk === "menerus" ? 1 : B * rasio);
            if (f.bentuk === "lingkaran") luas = Math.PI * B * B / 4;
            e.beban.V += gt * luas * f.Df;
          }
          return hitung(e);
        });
        const q = Math.max(...hasil.map(r => r.q_kerja || 0));
        const qa = Math.min(...hasil.map(r => r.q_izin_kekuatan));
        const ss = hasil.filter(r => r.penurunan_total_mm !== undefined);
        const sm = ss.length ? Math.max(...ss.map(r => r.penurunan_total_mm)) : null;
        baris.push({ B, q, qa, s: sm,
          kuat: hasil.every(r => r.status_kekuatan !== "TIDAK MEMENUHI"),
          turun: hasil.every(r => r.status_penurunan !== "TIDAK MEMENUHI") });
      } catch (e) { /* lebar tidak valid: lewati */ }
    }
    return baris;
  }

  return { GW, FK_MIN, faktorTerzaghi, faktorUmum, validasi, geometri, tanahEfektif, dayaDukung,
    deltaSigma, teganganAwal, konsolidasi, schmertmann, penurunan, sIzin, hitung, bidang, susunKasus,
    studiLebar };
})();
if (typeof module !== "undefined") module.exports = Mesin;
