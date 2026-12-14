"use strict";
/* Parameter tanah dari SPT dan sondir (CPT). Terjemahan langsung dari korelasi.py.
   Prioritas: isian pengguna > uji lab di zona pengaruh > korelasi SPT / CPT.
   Satuan: kPa, kN/m3, m; qc dan fs masukan dalam kg/cm2. */
const Korelasi = (() => {
  const M = typeof Mesin !== "undefined" ? Mesin : require("./mesin.js");
  const PA = 100.0, KGCM2 = 98.0665, G = 9.81;
  const BAWAAN = { eta_H: 60, d_bor: 73, Nk: 18, alpha_Es: 10, agregasi: "terlemah",
    pilih: "terkecil", phi_spt: "peck" };
  const PILIHAN = { agregasi: ["terlemah", "rata-rata"], pilih: ["terkecil", "spt", "cpt", "rata-rata"],
    phi_spt: ["peck", "schmertmann", "hatanaka"] };
  const IP_KAKU = [[1.0, 0.82], [1.5, 1.07], [2.0, 1.21], [3.0, 1.42], [5.0, 1.60], [10.0, 2.00]];
  const GAMMA_N70 = [[4.5, 16.0], [7.0, 16.0], [17.5, 18.5], [35.5, 19.5], [50.0, 21.5]];
  const ada = x => x !== undefined && x !== null && x !== "";
  const deg = r => r * 180 / Math.PI;
  const bulat = (x, n) => Number(x.toFixed(n));   // sama dengan round() Python
  const fx = (x, n = 0) => x.toFixed(n).replace(".", ",");
  const gx = x => String(+x.toPrecision(6)).replace(".", ",");

  function interp(x, t) {
    if (x <= t[0][0]) return t[0][1];
    for (let i = 1; i < t.length; i++) {
      const [a, fa] = t[i - 1], [b, fb] = t[i];
      if (x <= b) return b === a ? fb : fa + (fb - fa) * (x - a) / (b - a);
    }
    return t[t.length - 1][1];
  }

  /* ---------- SPT ---------- */
  const etaBatang = z => z <= 4 ? 0.75 : z <= 6 ? 0.85 : z <= 10 ? 0.95 : 1.0;
  const etaBor = d => d <= 120 ? 1.0 : d <= 150 ? 1.05 : 1.15;
  const n60 = (N, z, etaH = 60, d = 73) => N * etaH * etaBor(d) * etaBatang(z) / 60;
  const cn = se => Math.min(Math.sqrt(PA / Math.max(se, 1e-6)), 2.0);
  const phiPeck = n => 27.1 + 0.3 * n - 0.00054 * n ** 2;
  const phiSchmertmann = (n, se) => deg(Math.atan((n / (12.2 + 20.3 * se / PA)) ** 0.34));
  const phiHatanaka = n => Math.sqrt(15.4 * n) + 20;
  const esSptPasir = (n, alpha = 10) => alpha * PA * n;
  const esSptLanau = n55 => 300 * (n55 + 6);
  const suSpt = n => 0.24 * n ** 0.72 * PA;
  const gammaSpt = n70 => interp(n70, GAMMA_N70);

  /* ---------- CPT ---------- */
  const phiCpt = (qc, se) => deg(Math.atan(0.1 + 0.38 * Math.log10(qc / se)));
  const esCptPasir = (qc, rasio = 1) => (2.5 + Math.min(Math.max((rasio - 1) / 9, 0), 1)) * qc;
  const suCpt = (qc, sv, Nk = 18) => (qc - sv) / Nk;
  function gammaCpt(qc, fs, Gs = 2.65) {
    const rf = Math.min(Math.max(100 * fs / qc, 0.1), 10);
    const g = G * (0.27 * Math.log10(rf) + 0.36 * Math.log10(qc / PA) + 1.236) * Gs / 2.65;
    return Math.min(Math.max(g, 14), 22);
  }
  function icRobertson(qc, fs, sv, se) {
    const qt = Math.max((qc - sv) / se, 1.0);
    const fr = Math.min(Math.max(100 * fs / Math.max(qc - sv, 1.0), 0.1), 10);
    return Math.hypot(3.47 - Math.log10(qt), Math.log10(fr) + 1.22);
  }

  /* ---------- Empiris ---------- */
  function qaMeyerhof(N55, B, Df, s = 25) {
    const kd = Math.min(1 + 0.33 * Df / B, 1.33);
    const q = B <= 1.2 ? N55 / 0.05 * kd : N55 / 0.08 * ((B + 0.3) / B) ** 2 * kd;
    return q * s / 25;
  }
  const ipKaku = (bentuk, rasio) => bentuk === "lingkaran" ? 0.79 : bentuk === "menerus" ? 2.0 : interp(rasio, IP_KAKU);

  /* ---------- Profil ---------- */
  function rataZona(z, v, z1, z2, n = 400) {
    const pas = z.map((x, i) => [x, v[i]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let total = 0;
    for (let i = 0; i < n; i++) total += interp(z1 + (i + 0.5) * (z2 - z1) / n, pas);
    return total / n;
  }
  function kelompok(rows) {
    const out = new Map();
    for (const r of rows) {
      const k = String(r.titik).trim();
      if (!out.has(k)) out.set(k, []);
      out.get(k).push(r);
    }
    for (const v of out.values()) v.sort((a, b) => a.z - b.z);
    return out;
  }
  function perilakuDariTeks(teks) {
    const kata = String(teks || "").trim().toLowerCase().split(/\s+/)[0];
    if (!kata) return null;
    if (kata.startsWith("lempung") || kata.startsWith("clay")) return "lempung";
    if (kata.startsWith("lanau") || kata.startsWith("silt")) return "lanau";
    if (["pasir", "kerikil", "sand", "gravel"].some(x => kata.startsWith(x))) return "pasir";
    return null;
  }
  function komposisiZona(lapisan, z1, z2) {
    const tebal = new Map();
    for (const l of lapisan) {
      const j = perilakuDariTeks(l.jenis) || perilakuDariTeks(l.nama);
      const h = Math.min(l.z_bawah, z2) - Math.max(l.z_atas, z1);
      if (j && h > 0) tebal.set(j, (tebal.get(j) || 0) + h);
    }
    return tebal;
  }
  function tegangan(z, ga, gb, zBatas, dw) {
    const sv = ga * Math.min(z, zBatas) + gb * Math.max(z - zBatas, 0);
    const u = dw === null || z <= dw ? 0 : G * (z - dw);
    return [sv, u, sv - u];
  }
  function periksaData(spt, cpt, lab) {
    for (const r of spt) if (!(r.z > 0) || !(r.N >= 0)) throw new Error("SPT: tiap baris perlu kedalaman > 0 dan N ≥ 0");
    for (const r of cpt) if (!(r.z >= 0) || !(r.qc >= 0) || !((r.fs || 0) >= 0)) throw new Error("Sondir: kedalaman, qc, dan fs tidak boleh negatif atau kosong");
    for (const r of lab) if (ada(r.phi) && !(r.phi >= 0 && r.phi <= 50)) throw new Error("Lab: φ harus 0..50 derajat");
  }

  /* isian: nilai yang diisi pengguna. Kembalikan {nilai, rinci}. */
  function turunkan(isian, fondasi, mukaAir, lapisan, spt, cpt, lab = [], atur = {}, sIzinMm = null, bebanV = null, tahun = 10) {
    const a = { ...BAWAAN };
    for (const [k, v] of Object.entries(atur || {})) if (ada(v)) a[k] = v;
    for (const [k, boleh] of Object.entries(PILIHAN)) {
      a[k] = String(a[k]).trim().toLowerCase();
      if (!boleh.includes(a[k])) throw new Error(`pengaturan ${k}: ${boleh.join(" | ")}`);
    }
    for (const k of ["eta_H", "d_bor", "Nk", "alpha_Es"]) {
      a[k] = Number(a[k]);
      if (!(a[k] > 0)) throw new Error(`pengaturan ${k} harus > 0`);
    }
    periksaData(spt, cpt, lab);
    if (!spt.length && !cpt.length) throw new Error("tidak ada data SPT atau sondir");
    const bentuk = fondasi.bentuk, B = fondasi.B, Df = fondasi.Df;
    const L = ada(fondasi.L) ? fondasi.L : B;
    const rasio = bentuk === "menerus" ? 10 : bentuk === "lingkaran" ? 1 : L / B;
    const z1 = Math.max(0, Df - 0.5 * B), z2 = Df + 2 * B;
    const dw = ada(mukaAir) ? mukaAir : null, warn = [];
    const sptT = kelompok(spt), cptT = kelompok(cpt.filter(r => r.qc > 0));
    for (const [nama, rows] of [...sptT, ...cptT]) if (rows[rows.length - 1].z < z2 - 0.25)
      warn.push(`Data ${nama} hanya sampai ${gx(rows[rows.length - 1].z)} m, lebih dangkal dari zona pengaruh ${gx(z2)} m.`);

    let tebal = komposisiZona(lapisan, Df, z2);
    const tambah = j => tebal.set(j, (tebal.get(j) || 0) + 1);
    if (!tebal.size) for (const rows of sptT.values()) for (const r of rows) {
      const j = perilakuDariTeks(r.jenis);
      if (j && r.z >= z1 && r.z <= z2 + 1) tambah(j);
    }
    if (!tebal.size) for (const rows of cptT.values()) for (const r of rows) if (r.z >= Df && r.z <= z2 && r.z > 0) {
      const [sv, , se] = tegangan(r.z, 17, 17, Df, dw);
      tambah(icRobertson(r.qc * KGCM2, (r.fs || 0) * KGCM2, sv, se) > 2.6 ? "lempung" : "pasir");
    }
    if (!tebal.size) throw new Error("jenis tanah tidak diketahui: isi profil tanah (pasir / lanau / lempung)");
    let perilaku = null, terbesar = -1, jumlah = 0;
    for (const [j, h] of tebal) { jumlah += h; if (h > terbesar) { terbesar = h; perilaku = j; } }
    const lain = 1 - tebal.get(perilaku) / jumlah;
    if (lain > 0.25) warn.push(`Zona pengaruh berisi campuran jenis tanah (${fx(lain * 100)}% bukan ${perilaku}): satu lapisan setara bisa menyesatkan, pertimbangkan analisis berlapis.`);

    const zg = Df + B, titikSpt = [], titikCpt = [];
    for (const [nama, rows] of sptT) {
      const z = rows.map(r => r.z), nl = rows.map(r => r.N), n6 = rows.map(r => n60(r.N, r.z, a.eta_H, a.d_bor));
      const a6 = rataZona(z, n6, z1, z2);
      titikSpt.push({ titik: nama, N: bulat(rataZona(z, nl, z1, z2), 2), N60: bulat(a6, 2), N55: bulat(a6 * 60 / 55, 2),
        N70: bulat(a6 * 60 / 70, 2), N70g: bulat(rataZona(z, n6, 0, zg) * 60 / 70, 2) });
    }
    for (const [nama, rows] of cptT) {
      const z = rows.map(r => r.z), q = rows.map(r => r.qc), s = rows.map(r => r.fs || 0);
      const qc = rataZona(z, q, z1, z2), fs = rataZona(z, s, z1, z2);
      titikCpt.push({ titik: nama, qc: bulat(qc, 2), fs: bulat(fs, 3), Rf: bulat(100 * fs / qc, 2),
        gamma: bulat(gammaCpt(rataZona(z, q, 0, zg) * KGCM2, rataZona(z, s, 0, zg) * KGCM2), 2) });
    }
    const pilihTitik = (daftar, k) => {
      if (!daftar.length) return null;
      if (a.agregasi === "terlemah") return daftar.reduce((p, q) => q[k] < p[k] ? q : p);
      const r = { titik: "rata-rata" };
      for (const kk of Object.keys(daftar[0])) if (kk !== "titik") r[kk] = bulat(daftar.reduce((s, x) => s + x[kk], 0) / daftar.length, 3);
      return r;
    };
    const ts = pilihTitik(titikSpt, "N60"), tc = pilihTitik(titikCpt, "qc");
    const gSpt = ts ? gammaSpt(ts.N70g) : null, gCpt = tc ? tc.gamma : null;
    const labPakai = lab.filter(r => r.z >= z1 && r.z <= z2), labLain = lab.filter(r => !(r.z >= z1 && r.z <= z2));
    const labRata = (k, faktor) => {
      const v = labPakai.filter(r => ada(r[k])).map(r => r[k] * faktor);
      return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null;
    };

    const tabel = [], nilai = {};
    function putuskan(kunci, lambang, satuan, o = {}) {
      const spt_ = o.spt === undefined ? null : o.spt, cpt_ = o.cpt === undefined ? null : o.cpt;
      const lab_ = o.lab === undefined ? null : o.lab, asumsi = o.asumsi === undefined ? null : o.asumsi;
      const aturan = o.aturan || a.pilih, man = isian[kunci];
      const kandidat = [spt_, cpt_].filter(x => x !== null);
      let pakai, asal;
      if (ada(man)) [pakai, asal] = [Number(man), "isian perencana"];
      else if (lab_ !== null) [pakai, asal] = [lab_, "uji laboratorium di zona pengaruh"];
      else if (asumsi !== null && !kandidat.length) [pakai, asal] = [asumsi, o.ket || ""];
      else if (!kandidat.length) return null;
      else if (aturan === "spt" && spt_ !== null) [pakai, asal] = [spt_, "SPT: " + o.asalSpt];
      else if (aturan === "cpt" && cpt_ !== null) [pakai, asal] = [cpt_, "CPT: " + o.asalCpt];
      else if (kandidat.length === 1) [pakai, asal] = [kandidat[0], spt_ !== null ? "SPT: " + o.asalSpt : "CPT: " + o.asalCpt];
      else if (aturan === "rata-rata") [pakai, asal] = [(spt_ + cpt_) / 2, `rata-rata SPT (${o.asalSpt}) dan CPT (${o.asalCpt})`];
      else [pakai, asal] = [Math.min(spt_, cpt_), "terkecil; " + (spt_ <= cpt_ ? "SPT: " + o.asalSpt : "CPT: " + o.asalCpt)];
      nilai[kunci] = bulat(pakai, pakai < 1 ? 3 : 2);
      tabel.push({ kunci, lambang, satuan, spt: spt_, cpt: cpt_, lab: lab_, isian: ada(man) ? Number(man) : null, pakai: nilai[kunci], asal });
      return nilai[kunci];
    }

    putuskan("gamma", "γ", "kN/m³", { spt: gSpt, cpt: gCpt, lab: labRata("gamma_b", G), aturan: "rata-rata", asalSpt: "Bowles Tabel 3-4", asalCpt: "Robertson hlm. 39" });
    const g = nilai.gamma;
    putuskan("gamma_sat", "γ sat", "kN/m³", { asumsi: bulat(g + 1, 2), ket: "asumsi: berat isi di atas muka air + 1 kN/m³" });
    const gs = nilai.gamma_sat;
    const zMid = (z1 + z2) / 2;
    const [sv, u, se] = tegangan(zMid, g, gs, dw !== null ? dw : zMid + 1, dw);
    const nu = perilaku === "pasir" ? 0.3 : 0.35;
    const antara = { CN: null, N160: null, phiAlt: {} };
    if (ts && perilaku === "pasir") {
      const c = cn(se), n160 = c * ts.N60;
      Object.assign(antara, { CN: bulat(c, 3), N160: bulat(n160, 2), phiAlt: { peck: bulat(phiPeck(n160), 2),
        schmertmann: bulat(phiSchmertmann(ts.N60, se), 2), hatanaka: bulat(phiHatanaka(n160), 2) } });
    }
    const qc = tc ? tc.qc * KGCM2 : null;
    if (perilaku === "pasir") {
      const label = { peck: "Das Pers. 3.29 (Peck)", schmertmann: "Das Pers. 3.30 (Schmertmann)", hatanaka: "Das Pers. 3.31b (Hatanaka-Uchida)" }[a.phi_spt];
      putuskan("phi", "φ′", "°", { spt: ts ? Math.min(antara.phiAlt[a.phi_spt], 45) : null, cpt: tc ? Math.min(phiCpt(qc, se), 45) : null, lab: labRata("phi", 1), asalSpt: label, asalCpt: "Das Pers. 3.52 (Kulhawy-Mayne)" });
      putuskan("c", "c′", "kPa", { lab: labRata("c", KGCM2), asumsi: 0, ket: "pasir: kohesi efektif diabaikan" });
      putuskan("Es", "Es", "kPa", { spt: ts ? esSptPasir(ts.N60, a.alpha_Es) : null, cpt: tc ? esCptPasir(qc, rasio) : null, asalSpt: `Das Pers. 3.32, alpha = ${gx(a.alpha_Es)}`, asalCpt: "Das Pers. 9.35-9.36 (Schmertmann)" });
    } else {
      const kali = perilaku === "lanau" ? 1 : 3;
      putuskan("su", "su", "kPa", { spt: ts ? suSpt(ts.N60) : null, cpt: tc ? suCpt(qc, sv, a.Nk) : null, asalSpt: "Das Pers. 3.8b (Hara)", asalCpt: `Das Pers. 3.56, Nk = ${gx(a.Nk)}` });
      putuskan("phi", "φ′", "°", { lab: labRata("phi", 1), asumsi: perilaku === "lanau" ? 30 : 26, ket: `asumsi Robertson hlm. 54 untuk ${perilaku}` });
      putuskan("c", "c′", "kPa", { lab: labRata("c", KGCM2), asumsi: 0, ket: "asumsi c′ = 0" });
      putuskan("Es", "Es", "kPa", { spt: ts ? esSptLanau(ts.N55) : null, cpt: tc ? kali * qc : null, asalSpt: "Bowles Tabel 5-6 (lanau)", asalCpt: `Bowles Tabel 5-6, ${kali} qc` });
      if (perilaku === "lempung" && ts) warn.push("Es lempung dari SPT memakai persamaan lanau Bowles: sangat kasar.");
    }
    putuskan("nu", "ν", "–", { asumsi: nu, ket: "asumsi perencana" });
    putuskan("Ip", "Ip", "–", { asumsi: bulat(ipKaku(bentuk, rasio), 2), ket: "Das Tabel 9.2, fondasi kaku" });

    for (const t of tabel) if (t.spt && t.cpt && Math.max(t.spt, t.cpt) > 1.5 * Math.min(t.spt, t.cpt))
      warn.push(`${t.lambang}: hasil SPT (${fx(t.spt)}) dan CPT (${fx(t.cpt)}) berbeda lebih dari 1,5 kali.`);
    for (const [daftar, k, label] of [[titikSpt, "N60", "N60"], [titikCpt, "qc", "qc"]]) {
      const v = daftar.map(x => x[k]);
      if (v.length && Math.max(...v) > 1.5 * Math.min(...v)) warn.push(`${label} rata-rata antar titik berkisar ${fx(Math.min(...v), 1)} sampai ${fx(Math.max(...v), 1)}: tanah tidak seragam.`);
    }
    if (tc) {
      const dekat = [];
      for (const [n, rows] of cptT) for (const r of rows) if (r.z >= Df - 1e-6 && r.z <= Df + B) dekat.push([r.qc, n, r.z]);
      if (dekat.length) {
        const [qMin, n, z] = dekat.reduce((p, q) => q[0] < p[0] || (q[0] === p[0] && (q[1] < p[1] || (q[1] === p[1] && q[2] < p[2]))) ? q : p);
        if (qMin < 0.6 * tc.qc) warn.push(`Ada lapisan lemah dekat dasar fondasi: qc = ${gx(qMin)} kg/cm² (${n}, ${gx(z)} m), hanya ${fx(qMin / tc.qc * 100)}% dari rata-rata zona. Rata-rata zona bisa tidak konservatif.`);
      }
    }
    if (!ts) warn.push("Tidak ada data SPT: parameter hanya dari CPT.");
    if (!tc) warn.push("Tidak ada data sondir: parameter hanya dari SPT.");
    if (ts && a.eta_H === BAWAAN.eta_H) warn.push("Efisiensi energi palu SPT dianggap 60 % (tidak diukur): N60 bisa berbeda.");
    if (labLain.length) {
      const ked = [...new Set(labLain.map(r => r.z))].sort((p, q) => p - q).map(gx).join(", ");
      warn.push(`Contoh laboratorium pada ${ked} m di luar zona pengaruh ${gx(z1)}-${gx(z2)} m: tidak dipakai.`);
    }
    const rendah = [];
    for (const r of lab) {
      const j = (sptT.get(String(r.titik || "").trim()) || []).filter(x => Math.abs(x.z - r.z) <= 1);
      if (j.length && ada(r.phi)) {
        const [, , s] = tegangan(r.z, g, gs, dw !== null ? dw : r.z + 1, dw);
        const ph = phiPeck(cn(s) * n60(j[0].N, r.z, a.eta_H, a.d_bor));
        if (ph - r.phi > 8) rendah.push([r.phi, ph]);
      }
    }
    if (rendah.length) {
      const x = rendah.map(v => v[0]), y = rendah.map(v => v[1]);
      warn.push(`${rendah.length} uji geser langsung memberi φ ${fx(Math.min(...x))} sampai ${fx(Math.max(...x))} derajat, jauh di bawah korelasi SPT pada kedalaman yang sama (${fx(Math.min(...y))} sampai ${fx(Math.max(...y))}): periksa mutu contoh dan cara ujinya.`);
    }
    if (perilaku !== "pasir") warn.push("Konsolidasi tidak bisa diturunkan dari SPT/CPT (perlu e0, Cc, Cr dari uji oedometer); penurunan hanya elastik.");

    const empiris = [];
    if (perilaku === "pasir") for (const [sumber, N55] of [["SPT", ts ? ts.N55 : null], ["CPT, N55 = qc/4", tc ? tc.qc / 4 : null]]) {
      if (N55 === null) continue;
      const e = { sumber, N55: bulat(N55, 2), qa25: bulat(qaMeyerhof(N55, B, Df), 1) };
      if (sIzinMm) e.qa_izin = bulat(qaMeyerhof(N55, B, Df, sIzinMm), 1);
      empiris.push(e);
    }
    const rinci = { zona: [z1, z2], zMid, sv: bulat(sv, 2), u: bulat(u, 2), se: bulat(se, 2), perilaku, atur: a,
      sptTitik: titikSpt, cptTitik: titikCpt, sptPakai: ts, cptPakai: tc, tabel, antara, empiris,
      labDipakai: labPakai, labDiabaikan: labLain, peringatan: warn, Df, B, mukaAir: dw, spt, cpt, lab };
    if (perilaku === "pasir" && tc && bebanV && bentuk !== "menerus")
      rinci.schmertmann = schmertmannCpt(fondasi, cptT, tc.titik, g, gs, dw, bebanV / (B * (bentuk !== "lingkaran" ? L : B)), tahun);
    return { nilai, rinci };
  }

  function schmertmannCpt(fondasi, cptT, titik, g, gs, dw, q, tahun) {
    const Df = fondasi.Df;
    let nama = titik;
    if (!cptT.has(titik)) nama = [...cptT.keys()].reduce((p, k) => {
      const s = n => cptT.get(n).reduce((t, r) => t + r.qc, 0);
      return s(k) < s(p) ? k : p;
    });
    const pas = cptT.get(nama).map(r => [r.z, r.qc * KGCM2]);
    const akhir = pas[pas.length - 1][0], lapisan = [];
    let z = Df;
    while (z < akhir - 1e-6) {
      const h = Math.min(0.2, akhir - z);
      lapisan.push({ tebal: bulat(h, 4), qc: interp(z + h / 2, pas) });
      z += h;
    }
    const d = { fondasi: { ...fondasi }, tanah: { gamma: g, gamma_sat: gs }, penurunan: { schmertmann: { tahun, lapisan } } };
    if (dw !== null) d.muka_air = dw;
    try {
      return { titik: nama, q: bulat(q, 1), tahun, S_mm: bulat(M.schmertmann(d, q) * 1000, 1) };
    } catch (e) { return { titik: nama, gagal: e.message }; }
  }

  const ATUR = ["eta_H", "d_bor", "Nk", "alpha_Es", "agregasi", "pilih", "phi_spt"];
  const adaUji = p => Boolean((p.spt && p.spt.length) || (p.sondir && p.sondir.length));

  /* Isian aplikasi -> isian lengkap. Nilai kosong diisi dari lab/SPT/sondir; isian pengguna tetap. */
  function lengkapi(p) {
    const q = JSON.parse(JSON.stringify(p));
    if (!adaUji(p)) return { q, rinci: null, turunan: [], sumber: { ...(p.sumber || {}) } };
    if (!(p.B > 0) || !(p.Df >= 0)) throw new Error("isi B > 0 dan Df ≥ 0");
    const fond = { bentuk: p.bentuk, B: p.B, Df: p.Df };
    if (ada(p.L)) fond.L = p.L;
    let atas = 0;
    const lapisan = (p.profil || []).filter(l => l.z_bawah > 0).sort((a, b) => a.z_bawah - b.z_bawah).map(l => {
      const x = { nama: l.nama, z_atas: atas, z_bawah: l.z_bawah, jenis: l.jenis };
      atas = l.z_bawah;
      return x;
    });
    const atur = Object.fromEntries(ATUR.map(k => [k, p[k]]));
    const { rinci } = turunkan(p, fond, ada(p.muka_air) ? p.muka_air : null, lapisan,
      (p.spt || []).filter(r => ada(r.z) && ada(r.N)), (p.sondir || []).filter(r => ada(r.z) && ada(r.qc)),
      (p.lab || []).filter(r => ada(r.z)), atur, p.s_izin_mm, p.V);
    const turunan = [], sumber = { ...(p.sumber || {}) };
    for (const t of rinci.tabel) if (!ada(p[t.kunci])) { q[t.kunci] = t.pakai; turunan.push(t.kunci); sumber[t.kunci] = t.asal; }
    if (!ada(p.zi_penyelidikan)) {
      q.zi_penyelidikan = Math.max(...(p.spt || []).concat(p.sondir || []).map(r => r.z));
      turunan.push("zi_penyelidikan"); sumber.zi = "kedalaman uji terdalam";
    }
    return { q, rinci, turunan, sumber };
  }

  /* pembanding dengan saran laporan penyelidikan tanah */
  function peringatanLaporan(q) {
    if (!ada(q.q_laporan) || !ada(q.V)) return null;
    const B = q.B, L = ada(q.L) ? q.L : null;
    const luas = q.bentuk === "persegi" ? B * (L || B) : q.bentuk === "lingkaran" ? Math.PI * B * B / 4 : B * (L || 1);
    const qk = q.V / luas;
    return qk > q.q_laporan ? `q kerja ${fx(qk)} kPa MELEBIHI saran laporan penyelidikan tanah ${gx(q.q_laporan)} kPa. Selesaikan perbedaan ini sebelum dipakai.` : null;
  }

  return { lengkapi, peringatanLaporan, adaUji, ATUR, PA, KGCM2, BAWAAN, PILIHAN, interp, n60, cn, etaBatang, etaBor, phiPeck, phiSchmertmann, phiHatanaka, esSptPasir, esSptLanau, suSpt, gammaSpt,
    phiCpt, esCptPasir, suCpt, gammaCpt, icRobertson, qaMeyerhof, ipKaku, rataZona, kelompok, perilakuDariTeks, turunkan };
})();
if (typeof module !== "undefined") module.exports = Korelasi;
