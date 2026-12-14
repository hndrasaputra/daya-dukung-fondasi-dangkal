"use strict";
(() => {
  const $ = s => document.querySelector(s);
  const SUMBER = /*SUMBER*/[];
  const KUNCI = "daya-dukung-fondasi-v1";
  const CONTOH = {
    judul: "Contoh: telapak 1,5 x 1,5 m",
    bentuk: "persegi", B: 1.5, L: 1.5, Df: 1.5,
    V: 500, H: 30, MB: 25, ML: 0,
    gamma: 17, gamma_sat: 18.5, muka_air: 1.5, su: 60, c: 10, phi: 28,
    Es: 20000, nu: 0.3, Ip: 0.82, s_izin_mm: 25, beda_mm: 15, jarak_kolom_m: 6,
    konsolidasi: [{ z_atas: 0, tebal: 8, e0: 0.9, Cc: 0.25, Cr: 0.04, sigma_c: 150 }],
    profil: [{ nama: "Urugan", z_bawah: 1.5, jenis: "urugan" },
      { nama: "Lempung", z_bawah: 9.5, jenis: "lempung" }, { nama: "Pasir padat", z_bawah: 15, jenis: "pasir" }],
    zi_penyelidikan: 15, FK: 3, metode: "", gamma_telapak: 20,
  };

  /* Data lapangan FIKTIF (dibuat dengan rumus sederhana) untuk menunjukkan jalur SPT / sondir. */
  function contohLapangan() {
    const spt = [], sondir = [];
    [["BH-1", [5, 9, 11, 14, 16, 19, 24, 29, 34, 38]], ["BH-2", [4, 7, 9, 12, 15, 18, 22, 27, 31, 36]]].forEach(([titik, daftar]) => daftar.forEach((N, i) => {
      const z = 1.5 * (i + 1), N2 = Math.floor(N / 2), N3 = N - N2;
      spt.push({ titik, z, N1: Math.max(1, N2 - 1), N2, N3, N, jenis: z <= 12 ? "pasir kelanauan" : "pasir padat" });
    }));
    ["S-1", "S-2"].forEach((titik, k) => {
      for (let i = 1; i <= 30; i++) {
        const z = +(0.4 * i).toFixed(1), qc = +((22 + 8.5 * z - 6 * k) * (1 + 0.14 * Math.sin(2.3 * z + 2 * k))).toFixed(1);
        sondir.push({ titik, z, qc, fs: +(qc * (0.006 + 0.002 * Math.cos(1.7 * z))).toFixed(2) });
      }
    });
    return {
      judul: "Contoh fiktif: telapak 2 x 2 m di pasir (SPT dan sondir)",
      bentuk: "persegi", B: 2, L: 2, Df: 1.5, V: 420, H: 20, MB: 15, ML: 0, muka_air: 2, s_izin_mm: 25, beda_mm: 15, jarak_kolom_m: 6,
      FK: 3, metode: "", gamma_telapak: 20, q_laporan: 150, konsolidasi: [],
      profil: [{ nama: "Urugan", z_bawah: 1, jenis: "urugan" }, { nama: "Pasir kelanauan", z_bawah: 12, jenis: "pasir" }, { nama: "Pasir padat", z_bawah: 16, jenis: "pasir" }],
      spt, sondir,
      lab: [{ titik: "BH-1", z: 2.5, w: 24, Gs: 2.66, gamma_b: 1.72, gamma_k: 1.39, c: 0.03, phi: 29, lolos200: 22 },
        { titik: "BH-2", z: 4, w: 27, Gs: 2.65, gamma_b: 1.76, gamma_k: 1.39, c: 0.05, phi: 31, lolos200: 18 }],
    };
  }

  const KELOMPOK = [
    ["Fondasi", true, [["bentuk", "Bentuk", "", ["persegi", "menerus", "lingkaran", "rakit"]],
      ["B", "Lebar B (diameter)", "m"], ["L", "Panjang L", "m"], ["Df", "Kedalaman Df", "m"]]],
    ["Beban layan di dasar", true, [["V", "Vertikal V", "kN (kN/m bila menerus)"], ["H", "Horizontal H", "kN"],
      ["MB", "Momen arah B", "kNm"], ["ML", "Momen arah L", "kNm"]]],
    ["Tanah (kosong = dari SPT / sondir)", true, [["gamma", "Berat isi γ", "kN/m³, di atas muka air"], ["gamma_sat", "γ jenuh", "kN/m³"],
      ["muka_air", "Muka air tanah", "m dari muka tanah; kosong = dalam"],
      ["su", "su (tak terdrainase)", "kPa"], ["c", "c′ (terdrainase)", "kPa"], ["phi", "φ′ (terdrainase)", "derajat"]]],
    ["Penurunan", false, [["Es", "Modulus Es", "kPa"], ["nu", "Angka Poisson ν", ""], ["Ip", "Faktor pengaruh Ip", "0,82 = persegi kaku"],
      ["s_izin_mm", "Penurunan izin", "mm"], ["beda_mm", "Beda penurunan", "mm"], ["jarak_kolom_m", "Jarak kolom", "m"]]],
    ["Korelasi SPT dan sondir", false, [["eta_H", "Efisiensi palu SPT", "%, kosong = 60"], ["d_bor", "Diameter lubang bor", "mm, kosong = 73"],
      ["Nk", "Faktor konus Nk", "untuk su, kosong = 18"], ["alpha_Es", "α untuk Es pasir", "5 / 10 / 15, kosong = 10"],
      ["agregasi", "Antar titik uji", "", ["", "terlemah", "rata-rata"]], ["pilih", "Antara SPT dan sondir", "", ["", "terkecil", "spt", "cpt", "rata-rata"]],
      ["phi_spt", "Korelasi φ dari SPT", "", ["", "peck", "schmertmann", "hatanaka"]], ["q_laporan", "Saran laporan tanah", "kPa, pembanding q"]]],
    ["Lain-lain", false, [["FK", "Faktor keamanan", "SNI: ≥ 3"],
      ["metode", "Metode dipakai", "", ["", "terzaghi", "meyerhof", "hansen", "vesic"]],
      ["zi_penyelidikan", "Kedalaman penyelidikan", "m"], ["gamma_telapak", "γ telapak + urugan", "hanya studi lebar B"],
      ["lereng_beta", "Sudut lereng β", "derajat, hanya menerus"], ["ca", "Adhesi dasar", "kPa, kosong = su"], ["delta", "Geser dasar δ", "derajat, kosong = φ′"]]],
  ];
  const BAWAAN_PILIHAN = { metode: "otomatis (terkecil)", agregasi: "bawaan (terlemah)", pilih: "bawaan (terkecil)", phi_spt: "bawaan (peck)" };
  const KONS = [["z_atas", "z atas (m)"], ["tebal", "tebal (m)"], ["e0", "e0"], ["Cc", "Cc"], ["Cr", "Cr"], ["sigma_c", "σ′p (kPa)"]];
  const UJI = {
    spt: { judul: "SPT", kolom: [["titik", "titik"], ["z", "kedalaman (m)"], ["N1", "N1"], ["N2", "N2"], ["N3", "N3"], ["N", "N (N2+N3)"], ["jenis", "deskripsi"]] },
    sondir: { judul: "Sondir (CPT)", kolom: [["titik", "titik"], ["z", "kedalaman (m)"], ["qc", "qc (kg/cm²)"], ["fs", "fs (kg/cm²)"]] },
    lab: { judul: "Laboratorium", kolom: [["titik", "titik"], ["z", "kedalaman (m)"], ["w", "kadar air (%)"], ["Gs", "Gs"], ["gamma_b", "γ basah (g/cm³)"], ["gamma_k", "γ kering (g/cm³)"], ["c", "c (kg/cm²)"], ["phi", "φ (°)"], ["lolos200", "lolos #200 (%)"]] },
  };
  const TEKS_UJI = new Set(["titik", "jenis"]);
  const TAB = [["ringkasan", "Ringkasan"], ["data", "Data lapangan"], ["parameter", "Parameter & perbandingan"], ["hitungan", "Langkah hitungan"],
    ["gambar", "Gambar"], ["lebar", "Pilih lebar B"], ["fem", "Elemen hingga"], ["laporan", "Semua grafik"], ["sumber", "Rumus & sumber"]];
  const NAMA_KASUS = { tak_terdrainase: "Tak terdrainase (jangka pendek)", terdrainase: "Terdrainase (jangka panjang)" };

  const salin = o => JSON.parse(JSON.stringify(o));
  /* p: isian pengguna; Q: isian yang sudah dilengkapi dari data lapangan */
  let p = salin(CONTOH), Q = p, inv = null, hasil = null, femR = null, femKunci = "", ujiSolver = null, pekerja = null, tabAktif = "ringkasan";

  /* ---------- Utilitas ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const f = (x, n = 2) => x === null || x === undefined || !isFinite(x) ? "–"
    : x.toLocaleString("id-ID", { minimumFractionDigits: n, maximumFractionDigits: n });
  const t = (x, n = 2) => isFinite(x) ? x.toFixed(n).replace(".", "{,}") : "\\text{–}";   // angka di rumus
  const tex = s => `<div class="rumus">${window.katex ? katex.renderToString(s, { displayMode: true, throwOnError: false }) : esc(s)}</div>`;
  const status = s => s === "OK" ? '<span class="ok">✓ OK</span>' : '<span class="tidak">✗ TIDAK MEMENUHI</span>';
  const tabel = (kepala, baris) => `<div class="gulung"><table><thead><tr>${kepala.map(k => `<th>${k}</th>`).join("")}</tr></thead><tbody>${baris.map(b => `<tr>${b.map(k => `<td>${k}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const kartu = (judul, isi) => `<div class="kartu"><h2>${judul}</h2>${isi}</div>`;
  const angka = v => { if (v === "" || v === null || v === undefined) return undefined; const n = Number(String(v).replace(",", ".")); return isFinite(n) ? n : v; };
  const nilaiSel = v => v === undefined || v === null ? "" : esc(v);
  /* tambah kartu ke akhir wadah dan kembalikan elemen isinya */
  function blok(wadah, judul, ket = "") {
    const d = document.createElement("div");
    d.className = "kartu";
    d.innerHTML = (judul ? `<h2>${judul}</h2>` : "") + `<div class="isi"></div>` + (ket ? `<p class="catatan">${ket}</p>` : "");
    wadah.appendChild(d);
    return d.querySelector(".isi");
  }
  const sub = (wadah, html = "") => { const d = document.createElement("div"); d.innerHTML = html; wadah.appendChild(d); return d; };
  function unduh(nama, isi, tipe) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([isi], { type: tipe }));
    a.download = nama;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------- Formulir ---------- */
  function formulir() {
    const isi = KELOMPOK.map(([judul, buka, medan]) => `<details class="kel" ${buka ? "open" : ""}><summary>${judul}</summary><div class="isian">${medan.map(([k, lbl, ket, pilihan]) => `<label for="i-${k}">${lbl}<small>${ket}</small></label>${pilihan
      ? `<select id="i-${k}" data-k="${k}">${pilihan.map(o => `<option value="${o}" ${(p[k] || "") === o ? "selected" : ""}>${o || BAWAAN_PILIHAN[k] || "otomatis"}</option>`).join("")}</select>`
      : `<input id="i-${k}" data-k="${k}" inputmode="decimal" value="${nilaiSel(p[k])}">`}`).join("")}</div></details>`).join("");
    const kons = `<details class="kel" ${p.konsolidasi.length ? "open" : ""}><summary>Lapisan konsolidasi (z dari dasar fondasi)</summary><div class="gulung"><table class="edit"><tr>${KONS.map(k => `<th>${k[1]}</th>`).join("")}<th></th></tr>${p.konsolidasi.map((l, i) => `<tr>${KONS.map(([k]) => `<td><input inputmode="decimal" aria-label="${k}" data-kons="${i}" data-k="${k}" value="${nilaiSel(l[k])}"></td>`).join("")}<td><button data-hapus="konsolidasi" data-i="${i}" title="hapus">×</button></td></tr>`).join("")}</table></div><button data-tambah="konsolidasi">+ lapisan</button></details>`;
    const prof = `<details class="kel"><summary>Profil tanah (jenis lapisan)</summary><table class="edit"><tr><th>nama</th><th>sampai (m)</th><th>jenis</th><th></th></tr>${p.profil.map((l, i) => `<tr><td><input aria-label="nama lapisan" data-prof="${i}" data-k="nama" value="${nilaiSel(l.nama)}"></td><td><input aria-label="kedalaman bawah" data-prof="${i}" data-k="z_bawah" value="${nilaiSel(l.z_bawah)}"></td><td><select aria-label="jenis" data-prof="${i}" data-k="jenis">${["urugan", "lempung", "lanau", "pasir", "lain"].map(j => `<option ${l.jenis === j ? "selected" : ""}>${j}</option>`).join("")}</select></td><td><button data-hapus="profil" data-i="${i}" title="hapus">×</button></td></tr>`).join("")}</table><button data-tambah="profil">+ lapisan</button></details>`;
    $("#masukan").innerHTML = isi + kons + prof;
  }

  /* isian kosong yang terisi dari data lapangan ditampilkan sebagai teks bayangan */
  function tandaiTurunan(turunan) {
    for (const [, , medan] of KELOMPOK) for (const [k, , , pil] of medan) {
      const el = $("#i-" + k);
      if (!el || pil) continue;
      const dari = turunan.includes(k);
      el.placeholder = dari ? `${f(Q[k], Q[k] % 1 ? 2 : 0)} (data)` : "";
      el.classList.toggle("turunan", dari);
    }
  }

  function diubah(e) {
    const el = e.target, k = el.dataset.k;
    if (!k) return;
    if (el.dataset.kons !== undefined) p.konsolidasi[+el.dataset.kons][k] = angka(el.value);
    else if (el.dataset.prof !== undefined) p.profil[+el.dataset.prof][k] = k === "z_bawah" ? angka(el.value) : el.value;
    else p[k] = el.tagName === "SELECT" ? el.value : angka(el.value);
    hitung();
  }

  /* ---------- Hitung ---------- */
  function susun() {
    for (const [, , medan] of KELOMPOK) for (const [k, lbl, , pil] of medan)
      if (!pil && typeof p[k] === "string" && p[k] !== "") throw new Error(`${lbl}: "${p[k]}" bukan angka`);
    for (const [jenis, u] of Object.entries(UJI)) (p[jenis] || []).forEach((r, i) => {
      for (const [k, lbl] of u.kolom) if (!TEKS_UJI.has(k) && typeof r[k] === "string" && r[k] !== "")
        throw new Error(`${u.judul} baris ${i + 1}, ${lbl}: "${r[k]}" bukan angka`);
    });
    if (!(p.B > 0) || !(p.Df >= 0)) throw new Error("isi B > 0 dan Df ≥ 0");
    if (p.V < 0) throw new Error("V tidak boleh negatif");
    const L = Korelasi.lengkapi(p), q = L.q;
    if (!(q.gamma > 0)) throw new Error("isi berat isi γ, atau masukkan data SPT / sondir di tab Data lapangan");
    q.konsolidasi = (q.konsolidasi || []).filter(l => l.tebal > 0 && l.e0 >= 0 && l.Cc > 0)
      .map(l => Object.fromEntries(Object.entries(l).filter(([, v]) => v !== undefined && v !== null && v !== "")));
    q.konsolidasi.forEach(l => { if (l.z_atas === undefined) l.z_atas = 0; });
    const kasus = Mesin.susunKasus(q);
    const catatan = [Korelasi.peringatanLaporan(q), ...(L.rinci ? L.rinci.peringatan : [])].filter(Boolean);
    for (const d of kasus) {
      if (q.lereng_beta && q.bentuk === "menerus") d.lereng_beta = q.lereng_beta;
      if (q.metode && !(q.metode === "terzaghi" && (q.H || q.lereng_beta))) d.metode = q.metode;
      d.peringatan_data = catatan;
    }
    return { kasus, q, rinci: L.rinci, turunan: L.turunan };
  }

  function hitung() {
    simpanLokal();
    try {
      const s = susun();
      Q = s.q; inv = s.rinci;
      hasil = s.kasus.map(d => {
        const rinci = {}, h = Mesin.hitung(d);
        Mesin.dayaDukung(d, rinci);
        return { d, h, rinci };
      });
      $("#galat").innerHTML = "";
      tandaiTurunan(s.turunan);
      tampilRingkasan(); tampilHitungan(); tampilParameter(); tampilGambar(); tampilLebar();
      if (femR) tampilFem();
    } catch (e) {
      hasil = null; inv = null;
      $("#galat").innerHTML = `<div class="salah">Tidak bisa dihitung: ${esc(e.message)}</div>`;
      for (const id of ["ringkasan", "parameter", "hitungan", "gambar", "lebar"]) $("#t-" + id).innerHTML = "";
      tandaiTurunan([]);
    }
    tandaiUsang();
    if (tabAktif === "laporan") tampilLaporan(); else laporanUsang = true;
  }

  /* ---------- Ringkasan ---------- */
  function tampilRingkasan() {
    const h = hasil.map(x => x.h), min = k => Math.min(...h.map(r => r[k]));
    const s = h.map(r => r.penurunan_total_mm).filter(v => v !== undefined);
    const stab = hasil.flatMap(x => x.h.stabilitas.map(c => ({ ...c, kasus: x.d.analisis })));
    const semuaOK = h.every(r => r.status_kekuatan !== "TIDAK MEMENUHI" && r.status_penurunan !== "TIDAK MEMENUHI") && stab.every(c => c.status === "OK");
    const qk = h[0].q_kerja;
    const ubin = [
      ["Tekanan kerja q = V/(B′L′)", qk === undefined ? "–" : f(qk, 1), "kPa"],
      ["q izin dari kekuatan (terkecil)", f(min("q_izin_kekuatan"), 1), "kPa"],
      ["q izin menentukan", f(min("q_izin_menentukan"), 1), "kPa"],
      ["Penurunan total", s.length ? f(Math.max(...s), 1) : "–", p.s_izin_mm ? `mm (izin ${f(p.s_izin_mm, 0)})` : "mm"],
    ];
    let isi = `<div class="ubin">${ubin.map(u => `<div><div class="k">${u[0]}</div><div class="v">${u[1]} <small>${u[2]}</small></div></div>`).join("")}<div><div class="k">Kesimpulan</div><div class="v ${semuaOK ? "ok" : "tidak"}" style="font-size:18px">${semuaOK ? "✓ Memenuhi" : "✗ Belum memenuhi"}</div><div class="k">${qk === undefined ? "tanpa beban V" : "semua pemeriksaan di bawah"}</div></div></div>`;
    const peringatan = [...new Set(h.flatMap(r => r.peringatan))];
    isi += peringatan.map(w => `<div class="peringatan">⚠ ${esc(w)}</div>`).join("");
    for (const x of hasil) {
      const r = x.h;
      const baris = Object.entries(r.metode).map(([m, v]) => [m === r.metode_dipakai ? `<b>${m} (dipakai)</b>` : m, f(v.qult, 1), f(v.qizin, 1), v.qizin_neto === undefined ? "–" : f(v.qizin_neto, 1)]);
      isi += kartu(NAMA_KASUS[x.d.analisis], tabel(["Metode", "q ult (kPa)", "q izin (kPa)", "q izin neto (kPa)"], baris) +
        (r.status_kekuatan ? `<p>Daya dukung: q = ${f(r.q_kerja, 1)} ≤ ${f(r.q_izin_kekuatan, 1)} kPa ${status(r.status_kekuatan)}</p>` : "") +
        (r.status_penurunan ? `<p>Penurunan: ${f(r.penurunan_total_mm, 1)} ≤ ${f(r.s_izin_mm, 1)} mm ${status(r.status_penurunan)}${r.q_izin_penurunan !== undefined ? ` — tekanan yang masih memenuhi penurunan: <b>${f(r.q_izin_penurunan, 1)} kPa</b>` : ""}</p>` : "") +
        (r.beda_penurunan ? `<p>Beda penurunan ${r.beda_penurunan.rasio} (batas 1/300) ${status(r.beda_penurunan.status)}</p>` : ""));
    }
    if (stab.length) isi += kartu("Stabilitas", tabel(["Pemeriksaan", "Kasus", "FK", "Minimum", "Pasal", "Status"], stab.map(c => [c.cek, c.kasus.replace("_", " "), f(c.FK), f(c.minimum, 1), c.pasal, status(c.status)])));
    $("#t-ringkasan").innerHTML = isi;
  }

  /* ---------- Langkah hitungan (LaTeX) ---------- */
  function rumusFaktor(m, phi) {
    if (m === "terzaghi") return tex(phi ? String.raw`N_q=\frac{e^{2(3\pi/4-\varphi/2)\tan\varphi}}{2\cos^2(45^\circ+\varphi/2)},\quad N_c=(N_q-1)\cot\varphi,\quad N_\gamma\ \text{dari tabel Terzaghi}` : String.raw`\varphi=0:\ N_c=5{,}70,\ N_q=1,\ N_\gamma=0`)
      + tex(String.raw`q_{ult}=s_c\,cN_c+qN_q+s_\gamma\,\gamma BN_\gamma`);
    let s = tex(phi ? String.raw`N_q=e^{\pi\tan\varphi}\tan^2\!\left(45^\circ+\tfrac{\varphi}{2}\right),\qquad N_c=(N_q-1)\cot\varphi` : String.raw`\varphi=0:\quad N_c=\pi+2=5{,}14,\quad N_q=1,\quad N_\gamma=0`);
    if (phi) s += tex(m === "meyerhof" ? String.raw`N_\gamma=(N_q-1)\tan(1{,}4\varphi)` : m === "hansen" ? String.raw`N_\gamma=1{,}5\,(N_q-1)\tan\varphi` : String.raw`N_\gamma=2\,(N_q+1)\tan\varphi`);
    if (m === "meyerhof") s += tex(String.raw`K_p=\tan^2(45^\circ+\tfrac{\varphi}{2}),\quad s_c=1+0{,}2\tfrac{B'}{L'}K_p,\quad s_q=s_\gamma=1+0{,}1\tfrac{B'}{L'}K_p\ (\varphi\ge10^\circ)`)
      + tex(String.raw`d_c=1+0{,}2\tfrac{D_f}{B}\sqrt{K_p},\quad d_q=d_\gamma=1+0{,}1\tfrac{D_f}{B}\sqrt{K_p},\quad i_c=i_q=\left(1-\tfrac{\alpha}{90^\circ}\right)^{2},\quad i_\gamma=\left(1-\tfrac{\alpha}{\varphi}\right)^{2}`);
    else {
      s += tex(String.raw`s_c=1+\frac{N_q}{N_c}\frac{B'}{L'},\quad s_q=1+\frac{B'}{L'}\tan\varphi,\quad s_\gamma=1-0{,}4\frac{B'}{L'}`)
        + tex(String.raw`d_q=1+2\tan\varphi\,(1-\sin\varphi)^2k,\quad d_c=\begin{cases}1+0{,}4k & \varphi=0\\ d_q-\dfrac{1-d_q}{N_c\tan\varphi}&\varphi>0\end{cases},\quad k=\frac{D_f}{B}\ (\le1;\ \text{selebihnya }\arctan)`);
      s += tex(m === "hansen" ? String.raw`i_q=\left(1-\frac{0{,}5H}{V+Ac\cot\varphi}\right)^{5},\quad i_\gamma=\left(1-\frac{0{,}7H}{V+Ac\cot\varphi}\right)^{5},\quad i_{c,\varphi=0}=0{,}5+0{,}5\sqrt{1-\frac{H}{Ac}}`
        : String.raw`m=\frac{2+B'/L'}{1+B'/L'},\quad i_q=\left(1-\frac{H}{V+Ac\cot\varphi}\right)^{m},\quad i_\gamma=(\cdot)^{m+1},\quad i_{c,\varphi=0}=1-\frac{mH}{AcN_c}`);
    }
    return s + tex(String.raw`q_{ult}=cN_cs_cd_ci_c+qN_qs_qd_qi_q+\tfrac12\gamma B'N_\gamma s_\gamma d_\gamma i_\gamma`);
  }

  function tampilHitungan() {
    let isi = "";
    const b = hasil[0].rinci.umum, q = hasil[0].d;
    const bb = q.beban;
    isi += kartu("1. Dimensi efektif (eksentrisitas)",
      (bb.V ? tex(String.raw`e_B=\frac{|M_B|}{V}=\frac{${t(Math.abs(bb.MB || 0), 1)}}{${t(bb.V, 1)}}=${t(Math.abs(bb.MB || 0) / bb.V, 3)}\ \text{m},\qquad e_L=\frac{|M_L|}{V}=${t(Math.abs(bb.ML || 0) / bb.V, 3)}\ \text{m}`) : "") +
      tex(String.raw`B'=${t(b.B1, 3)}\ \text{m}` + (b.L1 === null ? "" : String.raw`,\qquad L'=${t(b.L1, 3)}\ \text{m}\quad(\text{sisi pendek diambil sebagai }B')`)) +
      (bb.V ? tex(String.raw`q_{kerja}=\frac{V}{B'${b.L1 === null ? "" : "L'"}}=\frac{${t(bb.V, 1)}}{${b.L1 === null ? t(b.B1, 3) : t(b.B1, 3) + String.raw`\times ${t(b.L1, 3)}`}}=${t(bb.V / (b.B1 * (b.L1 === null ? 1 : b.L1)), 1)}\ \text{kPa}`) : ""));
    let no = 2;
    for (const x of hasil) {
      const r = x.h, m = r.metode_dipakai, u = x.rinci.umum, F = x.rinci[m];
      const tak = x.d.analisis === "tak_terdrainase";
      const cs = tak ? "s_u" : "c'";
      let s = `<p class="catatan">Kekuatan: ${tak ? `c = su = ${f(u.c, 1)} kPa, φ = 0` : `c′ = ${f(u.c, 1)} kPa, φ′ = ${f(u.phi, 1)}°`}. Tekanan overburden di dasar ${tak ? "(tegangan total)" : "(efektif; γ pada suku ketiga sudah dikoreksi muka air)"}.</p>`;
      s += tex(String.raw`q=${t(u.q, 2)}\ \text{kPa},\qquad \gamma_{\text{suku ke-3}}=${t(u.g, 2)}\ \text{kN/m}^3,\qquad ${cs}=${t(u.c, 1)}\ \text{kPa}`);
      s += rumusFaktor(m, u.phi);
      if (m === "terzaghi") s += tex(String.raw`q_{ult}=${t(F.sc)}\times${t(u.c, 1)}\times${t(F.nc)}+${t(u.q)}\times${t(F.nq)}+${t(F.sg)}\times${t(u.g)}\times${t(u.B1, 3)}\times${t(F.ng)}=\mathbf{${t(r.metode[m].qult, 1)}}\ \text{kPa}`);
      else {
        s += tabel(["Faktor", "c", "q", "γ"], [["N", f(F.nc, 3), f(F.nq, 3), f(F.ng, 3)], ["bentuk s", f(F.sc, 3), f(F.sq, 3), f(F.sg, 3)], ["kedalaman d", f(F.dc, 3), f(F.dq, 3), f(F.dg, 3)], ["inklinasi i", f(F.ic, 3), f(F.iq, 3), f(F.ig, 3)], ...(x.d.lereng_beta ? [["lereng g", f(F.gc, 3), f(F.gq, 3), f(F.gg, 3)]] : [])]);
        const g = x.d.lereng_beta;
        const s1 = u.c * F.nc * F.sc * F.dc * F.ic * F.gc, s2 = u.q * F.nq * F.sq * F.dq * F.iq * F.gq, s3 = 0.5 * u.g * u.B1 * F.ng * F.sg * F.dg * F.ig * F.gg;
        s += tex(String.raw`q_{ult}=\underbrace{${t(s1, 1)}}_{\text{kohesi}}+\underbrace{${t(s2, 1)}}_{\text{overburden}}+\underbrace{${t(s3, 1)}}_{\text{berat tanah}}${g ? "" : ""}=\mathbf{${t(r.metode[m].qult, 1)}}\ \text{kPa}`);
      }
      s += tex(String.raw`q_{izin}=\frac{q_{ult}}{FK}=\frac{${t(r.metode[m].qult, 1)}}{${t(r.FK, 1)}}=\mathbf{${t(r.q_izin_kekuatan, 1)}}\ \text{kPa}`);
      isi += kartu(`${no++}. Daya dukung — ${NAMA_KASUS[x.d.analisis]}, metode ${m}`, s);
    }
    const d = hasil[0].d, pen = d.penurunan || {}, r = hasil[0].h;
    if (r.penurunan_mm) {
      const qk = r.q_kerja !== undefined ? r.q_kerja : r.q_izin_kekuatan;
      const q0 = Mesin.teganganAwal(d, d.fondasi.Df);
      let s = tex(String.raw`q_n=q-\sigma_{v0}(D_f)=${t(qk, 1)}-${t(q0, 1)}=${t(qk - q0, 1)}\ \text{kPa}`);
      if (pen.elastik) s += tex(String.raw`S_i=\frac{q_n\,B\,(1-\nu^2)\,I_p}{E_s}=\frac{${t(Math.max(qk - q0, 0), 1)}\times${t(d.fondasi.B)}\times(1-${t(pen.elastik.nu)}^2)\times${t(pen.elastik.Ip)}}{${t(pen.elastik.Es, 0)}}=\mathbf{${t(r.penurunan_mm.segera_elastik, 1)}}\ \text{mm}`);
      if (pen.konsolidasi) {
        const baris = [];
        Mesin.konsolidasi(d, qk, baris);
        s += "<h3>Konsolidasi primer (tiap lapisan dibagi 10, sebaran tegangan 2:1)</h3>" +
          tex(String.raw`S_c=\sum\frac{h}{1+e_0}\left[C_r\log\frac{\sigma'_p}{\sigma'_0}+C_c\log\frac{\sigma'_0+\Delta\sigma}{\sigma'_p}\right],\qquad \Delta\sigma=\frac{q_nBL}{(B+z)(L+z)}`) +
          tabel(["z (m)", "h (m)", "σ′0", "Δσ", "σ′1", "σ′p", "Sc (mm)"], baris.map(v => [f(v.z), f(v.h), f(v.s0, 1), f(v.ds, 1), f(v.s1, 1), f(v.sc, 1), f(v.S * 1000, 2)])) +
          tex(String.raw`S_c=\mathbf{${t(r.penurunan_mm.konsolidasi, 1)}}\ \text{mm}`);
      }
      s += tex(String.raw`S_{total}=\mathbf{${t(r.penurunan_total_mm, 1)}}\ \text{mm}` + (r.s_izin_mm !== undefined ? (r.status_penurunan === "OK" ? String.raw`\ \le\ ` : String.raw`\ >\ `) + String.raw`S_{izin}=${t(r.s_izin_mm, 0)}\ \text{mm}` : ""));
      isi += kartu(`${no++}. Penurunan`, s);
    }
    let st = "";
    for (const x of hasil) {
      const g = x.d.stabilitas.geser, gl = x.d.stabilitas.guling;
      if (g) {
        const c = x.h.stabilitas.find(y => y.cek === "geser");
        st += `<h3>Geser — ${NAMA_KASUS[x.d.analisis]}</h3>` + tex(x.d.analisis === "tak_terdrainase"
          ? String.raw`FK=\frac{c_a\,B'L'}{H}=\frac{${t(g.ca, 1)}\times${t(g.A, 3)}}{${t(g.H, 1)}}=${t(c.FK)}\ (\min 1{,}5)`
          : String.raw`FK=\frac{V\tan\delta}{H}=\frac{${t(g.V, 1)}\times\tan ${t(g.delta, 1)}^\circ}{${t(g.H, 1)}}=${t(c.FK)}\ (\min 1{,}5)`);
      }
      if (gl && x === hasil[0]) {
        const c = x.h.stabilitas.find(y => y.cek === "guling");
        st += "<h3>Guling</h3>" + tex(String.raw`FK=\frac{M_{penahan}}{M_{guling}}=\frac{V\,B/2}{|M_B|}=\frac{${t(gl.M_penahan, 1)}}{${t(gl.M_guling, 1)}}=${t(c.FK)}\ (\min 2)`);
      }
    }
    if (st) isi += kartu(`${no++}. Stabilitas`, st);
    $("#t-hitungan").innerHTML = isi;
  }

  /* ---------- Gambar penampang ---------- */
  const garisDim = (x1, y1, x2, y2, teks, tx, ty, jangkar = "middle") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--ink)" stroke-width="1" marker-start="url(#pa)" marker-end="url(#pa)"/><text class="halo" x="${tx}" y="${ty}" text-anchor="${jangkar}">${teks}</text>`;
  const PANAH = `<defs><marker id="pa" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="var(--ink)"/></marker><marker id="pb" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--bad)"/></marker></defs>`;

  /* id penanda panah harus unik: SVG yang sama tampil di beberapa tab, dan penanda di tab tersembunyi tidak tergambar */
  let urutSvg = 0;
  const idUnik = svg => { urutSvg++; return svg.replace(/(id="|url\(#)(p[ab])\b/g, `$1$2-${urutSvg}`); };

  function penampang() {
    const B = Q.B, Df = Q.Df, dalam = Math.max(Df + 2.6 * B, Df + 3), atas = Math.max(1.4, 0.5 * B);
    const kecil = innerWidth <= 600, lebar = kecil ? Math.max(4.6 * B, dalam + atas) : Math.max(4.6 * B, (dalam + atas) * 1.5), W = kecil ? 440 : 800, k = W / lebar, H = (dalam + atas) * k;
    const X = x => W / 2 + x * k, Y = z => (z + atas) * k;
    let s = `<svg viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="Penampang fondasi dan lapisan tanah">${PANAH}`;
    let z = 0;
    const lap = (Q.profil || []).filter(l => l.z_bawah > 0).sort((a, b) => a.z_bawah - b.z_bawah);
    lap.forEach((l, i) => {
      const bawah = i === lap.length - 1 ? Math.max(l.z_bawah, dalam) : Math.min(l.z_bawah, dalam);
      if (bawah <= z) return;
      s += `<rect x="0" y="${Y(z)}" width="${W}" height="${(bawah - z) * k}" fill="var(--${l.jenis})"/><text x="8" y="${Y(z) + 16}">${esc(l.nama)}</text>`;
      z = bawah;
    });
    s += `<line x1="0" y1="${Y(0)}" x2="${W}" y2="${Y(0)}" stroke="var(--ink)" stroke-width="1.5"/>`;
    if (Q.muka_air !== undefined && Q.muka_air < dalam) s += `<line x1="0" y1="${Y(Q.muka_air)}" x2="${W}" y2="${Y(Q.muka_air)}" stroke="var(--air)" stroke-width="1.5" stroke-dasharray="7 4"/><path d="M${W - 60},${Y(Q.muka_air) - 10} h14 l-7,9 z" fill="var(--air)"/><text x="${W - 8}" y="${Y(Q.muka_air) - 5}" text-anchor="end" style="fill:var(--air)">MAT</text>`;
    const tb = Math.min(0.4 * B, 0.6, Math.max(Df, 0.3)), kol = Math.min(0.22 * B, 0.5);
    s += `<rect x="${X(-B / 2)}" y="${Y(Df - tb)}" width="${B * k}" height="${tb * k}" fill="var(--beton)" stroke="var(--ink)"/><rect x="${X(-kol / 2)}" y="${Y(-0.35)}" width="${kol * k}" height="${Math.max((Df - tb + 0.35) * k, 0)}" fill="var(--beton)" stroke="var(--ink)"/>`;
    /* sebaran 2:1 */
    const zb = dalam - Df;
    for (const a of [-1, 1]) s += `<line x1="${X(a * B / 2)}" y1="${Y(Df)}" x2="${X(a * (B / 2 + zb / 2))}" y2="${Y(dalam)}" stroke="var(--ink)" stroke-dasharray="3 5" opacity=".6"/>`;
    s += `<text x="${X(B / 2 + zb / 4) + 8}" y="${Y(Df + zb / 2)}">sebaran 2:1</text>`;
    /* beban */
    s += `<line x1="${X(0)}" y1="${Y(-0.35) - 46}" x2="${X(0)}" y2="${Y(-0.35) - 2}" stroke="var(--bad)" stroke-width="3" marker-end="url(#pb)"/><text x="${X(0) + 10}" y="${Y(-0.35) - 32}">V = ${f(Q.V, 0)} kN</text>`;
    if (Q.H) s += `<line x1="${X(-kol / 2) - 56}" y1="${Y(-0.2)}" x2="${X(-kol / 2) - 2}" y2="${Y(-0.2)}" stroke="var(--bad)" stroke-width="3" marker-end="url(#pb)"/><text x="${X(-kol / 2) - 60}" y="${Y(-0.2) + 4}" text-anchor="end">H = ${f(Q.H, 0)} kN</text>`;
    if (Q.MB) s += `<path d="M${X(kol / 2) + 10},${Y(-0.35) + 2} a14,14 0 1 1 0,22" fill="none" stroke="var(--bad)" stroke-width="2.5" marker-end="url(#pb)"/><text x="${X(kol / 2) + 40}" y="${Y(-0.35) + 17}">M = ${f(Q.MB, 0)} kNm</text>`;
    s += garisDim(X(-B / 2), Y(Df) + 18, X(B / 2), Y(Df) + 18, `B = ${f(B)} m`, X(0), Y(Df) + 34);
    if (Df > 0) s += garisDim(X(-B / 2) - 22, Y(0), X(-B / 2) - 22, Y(Df), `Df = ${f(Df)} m`, X(-B / 2) - 28, Y(Df / 2) + 4, "end");
    return idUnik(s + "</svg>");
  }


  /* ---------- Data lapangan (SPT, sondir, lab) ---------- */
  function barisUji(jenis, r, i) {
    return `<tr>${UJI[jenis].kolom.map(([k, lbl]) => `<td><input ${TEKS_UJI.has(k) ? "" : 'inputmode="decimal"'} class="k-${k}" aria-label="${lbl} baris ${i + 1}" data-uji="${jenis}" data-i="${i}" data-k="${k}" value="${nilaiSel(r[k])}"></td>`).join("")}<td><button data-hapus-uji="${jenis}" data-i="${i}" title="hapus baris">×</button></td></tr>`;
  }
  function tampilData() {
    /* tabel kosong dan petunjuk isian tidak ikut dicetak */
    const tanpaCetak = (html, ya) => ya ? html.replace('class="kartu"', 'class="kartu tak-cetak"') : html;
    const isi = tanpaCetak(kartu("Data penyelidikan lapangan", `<p class="catatan">Isi SPT dan/atau sondir bila tidak ada data laboratorium: φ′, su, γ, Es, ν, Ip diturunkan otomatis (tab <b>Parameter &amp; perbandingan</b>). Isian di panel kiri selalu didahulukan, lalu uji lab di zona pengaruh, lalu korelasi. Cara termudah mengisi banyak data: tombol <b>Unduh template</b>, isi di Excel, lalu <b>Unggah Excel</b>.</p>
      <p class="catatan">${["spt", "sondir", "lab"].map(k => `${UJI[k].judul}: <b>${(p[k] || []).length}</b> baris`).join(" · ")}</p>`), true)
      + Object.entries(UJI).map(([jenis, u]) => {
        const rows = p[jenis] || [];
        return tanpaCetak(kartu(`${u.judul} (${rows.length} baris)`, `<div class="gulung tinggi"><table class="edit"><thead><tr>${u.kolom.map(k => `<th>${k[1]}</th>`).join("")}<th></th></tr></thead><tbody>${rows.map((r, i) => barisUji(jenis, r, i)).join("")}</tbody></table></div>
          <div class="baris tak-cetak"><button data-tambah-uji="${jenis}">+ baris</button><button data-kosong="${jenis}" ${rows.length ? "" : "disabled"}>Kosongkan tabel ini</button></div>
          <details class="tak-cetak"><summary>Tempel dari Excel</summary><p class="catatan">Salin sel-selnya lalu tempel. Urutan kolom: ${u.kolom.map(k => k[1]).join(", ")}.</p><textarea rows="4" aria-label="tempel ${u.judul}" data-isi="${jenis}"></textarea><button data-tempel="${jenis}">Tambahkan baris</button></details>`), !rows.length);
      }).join("");
    $("#t-data").innerHTML = isi;
  }
  function ubahData(e) {
    const el = e.target, jenis = el.dataset.uji;
    if (!jenis) return;
    const r = p[jenis][+el.dataset.i], k = el.dataset.k;
    r[k] = TEKS_UJI.has(k) ? el.value : angka(el.value);
    if (jenis === "spt" && (k === "N2" || k === "N3") && typeof r.N2 === "number" && typeof r.N3 === "number") {
      r.N = r.N2 + r.N3;
      el.closest("tr").querySelector(".k-N").value = r.N;
    }
    hitung();
  }
  function klikData(e) {
    const d = e.target.dataset;
    const jenis = d.tambahUji || d.hapusUji || d.kosong || d.tempel;
    if (!jenis) return;
    const rows = p[jenis] || (p[jenis] = []);
    if (d.tambahUji) {
      const a = rows[rows.length - 1];
      rows.push({ titik: a ? a.titik : jenis === "sondir" ? "S-1" : "BH-1", z: a && typeof a.z === "number" ? +(a.z + (jenis === "sondir" ? 0.2 : 1.5)).toFixed(2) : undefined });
    } else if (d.hapusUji) rows.splice(+d.i, 1);
    else if (d.kosong) rows.length = 0;
    else {
      const teks = $(`#t-data textarea[data-isi="${jenis}"]`).value;
      for (const baris of teks.split(/\r?\n/)) {
        if (!baris.trim()) continue;
        const sel = baris.split(baris.includes("\t") ? "\t" : ";");
        if (!TEKS_UJI.has("z") && !isFinite(Number(String(sel[1]).replace(",", ".")))) continue;   // baris judul
        const r = {};
        UJI[jenis].kolom.forEach(([k], i) => { const v = (sel[i] || "").trim(); if (v !== "") r[k] = TEKS_UJI.has(k) ? v : angka(v); });
        if (jenis === "spt" && r.N === undefined && typeof r.N2 === "number" && typeof r.N3 === "number") r.N = r.N2 + r.N3;
        rows.push(r);
      }
    }
    tampilData(); hitung();
  }

  /* ---------- Parameter & perbandingan sumber ---------- */
  const SATUAN = { "kN/m³": "kN/m³", kPa: "kPa", "°": "°", "–": "" };
  const selP = (x, k) => x === null || x === undefined ? "–" : k === "Es" || k === "su" ? f(x, 0)
    : f(x, Number.isInteger(x) && Math.abs(x) >= 10 ? 0 : Math.abs(x) < 1 ? 3 : 2);
  const desP = k => k === "Es" || k === "su" ? 0 : k === "nu" || k === "Ip" ? 2 : 1;

  function blokBanding(w) {
    blok(w, "Perbandingan sumber parameter", "Dipakai: isian perencana, lalu laboratorium di zona pengaruh, lalu korelasi SPT / sondir.").innerHTML =
      tabel(["Parameter", "SPT", "CPT", "Lab", "Dipakai", "Dasar pilihan"], inv.tabel.map(r => [`${r.lambang}${SATUAN[r.satuan] ? ` (${SATUAN[r.satuan]})` : ""}`,
        selP(r.spt, r.kunci), selP(r.cpt, r.kunci), selP(r.lab, r.kunci), `<b>${selP(r.pakai, r.kunci)}</b>`, `<div class="kiri">${esc(r.asal)}</div>`]));
    const grup = inv.tabel.filter(r => [r.spt, r.cpt, r.lab].some(x => x !== null)).map(r => ({
      judul: r.lambang, satuan: SATUAN[r.satuan] || "-", desimal: desP(r.kunci),
      isi: [["SPT", r.spt], ["CPT (sondir)", r.cpt], ["Laboratorium", r.lab]].filter(x => x[1] !== null).map(([label, nilai]) => ({ label, nilai }))
        .concat([{ label: "Dipakai", nilai: r.pakai, fem: true }]),
    }));
    Gambar.banding(blok(w, "Grafik perbandingan SPT, sondir, laboratorium"), grup, ["hasil tiap sumber", "nilai yang dipakai"]);
  }

  function blokAntarTitik(w) {
    if (inv.sptTitik.length) {
      const el = blok(w, "SPT: perbandingan antar titik bor (rata-rata zona pengaruh)");
      Gambar.batang(sub(el), { judul: "N-SPT antar titik bor", y: "pukulan / 30 cm", desimal: 1, label: inv.sptTitik.map(x => x.titik),
        seri: [["N lapangan", "N", "var(--s1)"], ["N60", "N60", "var(--s2)"], ["N55", "N55", "var(--s3)"]].map(([nama, k, warna]) => ({ nama, warna, nilai: inv.sptTitik.map(x => x[k]) })) });
      sub(el, tabel(["Titik bor", "N", "N60", "N55", "Dipakai"], inv.sptTitik.map(x => [esc(x.titik), f(x.N, 1), f(x.N60, 1), f(x.N55, 1), x.titik === inv.sptPakai.titik ? "✓" : ""])));
    }
    if (inv.cptTitik.length) {
      const el = blok(w, "Sondir: perbandingan antar titik (rata-rata zona pengaruh)");
      Gambar.batang(sub(el), { judul: "qc antar titik sondir", y: "qc (kg/cm²)", desimal: 1, label: inv.cptTitik.map(x => x.titik), H: 260,
        seri: [{ nama: "qc rata-rata", warna: "var(--s1)", nilai: inv.cptTitik.map(x => x.qc) }] });
      sub(el, tabel(["Titik sondir", "qc (kg/cm²)", "fs (kg/cm²)", "Rf (%)", "Dipakai"], inv.cptTitik.map(x => [esc(x.titik), f(x.qc, 1), f(x.fs, 2), f(x.Rf, 2), x.titik === inv.cptPakai.titik ? "✓" : ""])));
    }
    const alt = inv.antara.phiAlt;
    if (alt.peck !== undefined) {
      const baris = [{ label: "SPT: Peck", nilai: alt.peck }, { label: "SPT: Schmertmann", nilai: alt.schmertmann }, { label: "SPT: Hatanaka-Uchida", nilai: alt.hatanaka }];
      const r = inv.tabel.find(x => x.kunci === "phi");
      if (r.cpt !== null) baris.push({ label: "CPT: Kulhawy-Mayne", nilai: r.cpt });
      if (r.lab !== null) baris.push({ label: "Laboratorium", nilai: r.lab });
      baris.push({ label: "Dipakai", nilai: r.pakai, fem: true });
      Gambar.banding(blok(w, "Sudut geser φ′ menurut beberapa korelasi", "Nilai di atas 45° dibatasi 45° saat dipakai."),
        [{ judul: "φ′", satuan: "°", desimal: 1, isi: baris }], ["korelasi / uji", "nilai yang dipakai"]);
    }
  }

  function blokSubstitusi(w) {
    const a = inv.atur, ts = inv.sptPakai, tc = inv.cptPakai, qc = tc ? tc.qc * Korelasi.KGCM2 : null, x = inv.antara;
    let s = `<p class="catatan">Zona pengaruh Df − 0,5B = ${f(inv.zona[0])} m sampai Df + 2B = ${f(inv.zona[1])} m; perilaku tanah: <b>${inv.perilaku}</b>. Titik uji dipakai: ${esc(a.agregasi)}; antara SPT dan sondir: ${esc(a.pilih)}.</p>`
      + tex(String.raw`z_{tengah}=${t(inv.zMid)}\ \text{m},\quad \sigma_v=${t(inv.sv, 1)},\quad u=${t(inv.u, 1)},\quad \sigma'_v=${t(inv.se, 1)}\ \text{kPa},\quad p_a=100\ \text{kPa}`);
    if (ts) s += tex(String.raw`N_{60}=\frac{N\,\eta_H\,\eta_B\,\eta_S\,\eta_R}{60},\quad \eta_H=${t(a.eta_H, 0)}\%,\ \eta_B=${t(Korelasi.etaBor(a.d_bor), 2)},\quad \bar N_{60}\ (\text{${String(ts.titik).replace(/[^\w .-]/g, "")}})=${t(ts.N60)}`);
    if (tc) s += tex(String.raw`\bar q_c=${t(tc.qc, 1)}\ \text{kg/cm}^2=${t(qc, 0)}\ \text{kPa}`);
    if (inv.perilaku === "pasir") {
      if (ts) s += tex(String.raw`C_N=\left(\frac{p_a}{\sigma'_v}\right)^{0{,}5}=${t(x.CN, 3)},\qquad (N_1)_{60}=C_N\bar N_{60}=${t(x.N160)}`)
        + tex(String.raw`\varphi'_{Peck}=27{,}1+0{,}3(N_1)_{60}-0{,}00054(N_1)_{60}^2=${t(x.phiAlt.peck, 1)}^\circ`)
        + tex(String.raw`\varphi'_{Schmertmann}=\tan^{-1}\!\left[\frac{N_{60}}{12{,}2+20{,}3\,\sigma'_v/p_a}\right]^{0{,}34}=${t(x.phiAlt.schmertmann, 1)}^\circ`)
        + tex(String.raw`\varphi'_{Hatanaka}=\sqrt{15{,}4\,(N_1)_{60}}+20=${t(x.phiAlt.hatanaka, 1)}^\circ`)
        + tex(String.raw`E_s=\alpha\,p_a N_{60}=${t(a.alpha_Es, 0)}\times100\times${t(ts.N60)}=${t(Korelasi.esSptPasir(ts.N60, a.alpha_Es), 0)}\ \text{kPa}`);
      if (tc) {
        const es = inv.tabel.find(r => r.kunci === "Es").cpt;
        s += tex(String.raw`\varphi'=\tan^{-1}\!\left[0{,}1+0{,}38\log\frac{q_c}{\sigma'_v}\right]=\tan^{-1}\!\left[0{,}1+0{,}38\log\frac{${t(qc, 0)}}{${t(inv.se, 1)}}\right]=${t(Korelasi.phiCpt(qc, inv.se), 1)}^\circ`)
          + tex(String.raw`E_s=${t(es / qc, 2)}\,q_c=${t(es, 0)}\ \text{kPa}`);
      }
    } else {
      if (ts) s += tex(String.raw`s_u=0{,}24\,p_a N_{60}^{0{,}72}=${t(Korelasi.suSpt(ts.N60), 1)}\ \text{kPa}`)
        + tex(String.raw`E_s=300\,(N_{55}+6)=${t(Korelasi.esSptLanau(ts.N55), 0)}\ \text{kPa}`);
      if (tc) s += tex(String.raw`s_u=\frac{q_c-\sigma_v}{N_k}=\frac{${t(qc, 0)}-${t(inv.sv, 1)}}{${t(a.Nk, 0)}}=${t(Korelasi.suCpt(qc, inv.sv, a.Nk), 1)}\ \text{kPa}`);
    }
    blok(w, "Substitusi korelasi", "Persamaan dan halaman sumbernya ada di tab Rumus & sumber.").innerHTML = s;
  }

  function blokEmpiris(w) {
    const s = inv.schmertmann, el = inv.empiris.length || s ? blok(w, "Pembanding empiris langsung dari data lapangan") : null;
    if (!el) return;
    const qa = Math.min(...hasil.map(x => x.h.q_izin_menentukan));
    if (inv.empiris.length) {
      const izin = Q.s_izin_mm;
      const dua = izin && izin !== 25;
      sub(el, tabel(["Sumber", "N55", "qa (25 mm), kPa", ...(dua ? [`qa (${f(izin, 0)} mm), kPa`] : [])], inv.empiris.map(e => [e.sumber, f(e.N55, 1), f(e.qa25, 0), ...(dua ? [f(e.qa_izin, 0)] : [])])));
      Gambar.banding(sub(el), [{ judul: "Daya dukung izin: empiris Meyerhof-Bowles dan hitungan rasional", satuan: "kPa",
        isi: inv.empiris.map(e => ({ label: e.sumber === "SPT" ? "Meyerhof (SPT)" : "Meyerhof (sondir)", nilai: e.qa_izin === undefined ? e.qa25 : e.qa_izin }))
          .concat([{ label: "q izin rasional", nilai: qa, fem: true }]),
        batas: hasil[0].h.q_kerja ? { y: hasil[0].h.q_kerja, teks: "q kerja" } : null }], ["empiris", "rasional (metode dipakai)"]);
    }
    if (s) {
      if (s.gagal) sub(el, `<p class="catatan">Penurunan Schmertmann dari sondir tidak dihitung: ${esc(s.gagal)}.</p>`);
      else {
        const h = hasil.map(x => x.h).find(h => h.penurunan_mm);
        const elastik = h && h.penurunan_mm.segera_elastik;
        const baris = [{ label: `Schmertmann (${s.titik})`, nilai: s.S_mm }];
        if (elastik !== undefined && elastik !== null) baris.push({ label: "Elastik, Es terpilih", nilai: elastik, fem: true });
        Gambar.banding(sub(el), [{ judul: `Penurunan segera pada q = ${f(s.q, 0)} kPa, t = ${s.tahun} tahun`, satuan: "mm", desimal: 1, isi: baris,
          batas: Q.s_izin_mm ? { y: Q.s_izin_mm, teks: "izin" } : null }], ["Schmertmann dari profil qc", "rumus elastik"]);
      }
    }
  }

  function blokLab(w) {
    if (!inv.lab.length) return;
    const k = ["gamma_b", "c", "phi", "lolos200"];
    blok(w, "Data laboratorium").innerHTML = tabel(["Titik", "z (m)", "γ basah (g/cm³)", "c (kg/cm²)", "φ (°)", "lolos #200 (%)", "Dipakai"],
      inv.lab.map(r => [esc(r.titik || ""), f(r.z, 1), ...k.map(n => f(r[n], 2)), r.z >= inv.zona[0] && r.z <= inv.zona[1] ? "✓" : "di luar zona"]));
  }

  function tampilParameter() {
    const w = $("#t-parameter");
    w.innerHTML = "";
    if (!inv) {
      const baris = [["φ′ (°)", "phi"], ["c′ (kPa)", "c"], ["su (kPa)", "su"], ["γ (kN/m³)", "gamma"], ["γ jenuh (kN/m³)", "gamma_sat"], ["Es (kPa)", "Es"], ["ν", "nu"], ["Ip", "Ip"]]
        .filter(([, k]) => Q[k] !== undefined).map(([l, k]) => [l, f(Q[k], k === "Es" ? 0 : 2), `<div class="kiri">${esc((p.sumber || {})[k] || "isian perencana")}</div>`]);
      blok(w, "Parameter yang dipakai").innerHTML = tabel(["Parameter", "Nilai", "Sumber"], baris)
        + `<p class="catatan">Perbandingan SPT, sondir, dan laboratorium muncul setelah data lapangan diisi (tab Data lapangan, Unggah Excel, atau tombol <b>Contoh SPT–sondir</b>).</p>`;
      return;
    }
    blokBanding(w);
    Gambar.profil(blok(w, "Profil N-SPT dan tahanan konus"), inv);
    blokAntarTitik(w); blokEmpiris(w); blokSubstitusi(w); blokLab(w);
  }

  /* ---------- Bidang runtuh: semua mekanisme ditumpuk ---------- */
  function bidangBanding(phi) {
    const B = Q.B, Df = Q.Df;
    const daftar = (phi > 0 ? [["Terzaghi", phi, "var(--s2)", "7 4"]] : []).concat([["Prandtl / Vesic", 45 + phi / 2, "var(--s1)", ""]])
      .map(([nama, alpha, warna, putus]) => ({ nama, warna, putus, g: Mesin.bidang(B, Df, phi, alpha) }));
    const g = daftar[daftar.length - 1].g;
    const xm = Math.max(...daftar.map(d => d.g.xg), Math.min(g.xMuka, g.xg + 3 * B)) * 1.06, atas = Df + 0.5, bawah = Math.max(...daftar.map(d => d.g.D)) * 1.2 + 0.2;
    const W = innerWidth <= 600 ? 440 : 800, k = W / (2 * xm), H = (atas + bawah) * k, X = x => W / 2 + x * k, Y = z => (z + atas) * k;
    const jalur = a => a.map((q, i) => `${i ? "L" : "M"}${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join("");
    let s = `<svg viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="bidang runtuh">${PANAH}<rect x="0" y="${Y(-Df)}" width="${W}" height="${H - Y(-Df)}" fill="var(--lain)" opacity=".35"/>`;
    for (const a of [1, -1]) {
      const sp = g.spiral.map(q => [a * q[0], q[1]]), E = [a * B / 2, 0], G = [a * g.xg, 0];
      s += `<path d="${jalur([E, ...sp, E])}Z" fill="var(--s1)" opacity=".18"/><path d="${jalur([E, sp[sp.length - 1], G])}Z" fill="var(--s3)" opacity=".22"/>`;
    }
    s += `<path d="${jalur([[-B / 2, 0], [0, g.H_baji], [B / 2, 0]])}Z" fill="var(--s4)" opacity=".3"/>`;
    for (const d of daftar) for (const a of [1, -1]) {
      const sp = d.g.spiral.map(q => [a * q[0], q[1]]), E = [a * B / 2, 0], G = [a * d.g.xg, 0], A = [0, d.g.H_baji];
      s += `<path d="${jalur([A, E])}${jalur([...sp, G])}" fill="none" stroke="${d.warna}" stroke-width="2.4" stroke-dasharray="${d.putus}"/>`;
      s += `<path d="${jalur([E, sp[sp.length - 1]])}" fill="none" stroke="${d.warna}" stroke-width=".8"/>`;
      if (Df > 0 && Math.abs(d.g.xMuka) < xm) s += `<path d="${jalur([G, [a * d.g.xMuka, -Df]])}" fill="none" stroke="${d.warna}" stroke-dasharray="2 4"/>`;
    }
    s += `<line x1="0" y1="${Y(-Df)}" x2="${W}" y2="${Y(-Df)}" stroke="var(--ink)" stroke-width="1.5"/><line x1="0" y1="${Y(0)}" x2="${W}" y2="${Y(0)}" stroke="var(--ink)" stroke-dasharray="2 6" opacity=".5"/>`;
    const tb = Math.max(Math.min(Df, 0.5), 0.3);
    s += `<rect x="${X(-B / 2)}" y="${Y(-tb)}" width="${B * k}" height="${tb * k}" fill="var(--beton)" stroke="var(--ink)"/>`;
    s += `<text x="${X(-B / 8)}" y="${Y(g.H_baji * 0.52)}" text-anchor="middle">I</text><text x="${X(B / 2 + g.r1 * 0.2)}" y="${Y(g.D * 0.55)}" text-anchor="middle">II</text><text x="${X(g.xg - (g.xg - B / 2) * 0.28)}" y="${Y(g.D * 0.2)}" text-anchor="middle">III</text>`;
    s += garisDim(X(0), Y(0), X(0), Y(g.D), `D = ${f(g.D)} m`, X(0) - 8, Y(g.D * 1.12) + 4, "end");
    s += garisDim(X(B / 2), Y(g.D * 1.1), X(g.xg), Y(g.D * 1.1), `L = ${f(g.L)} m`, X((B / 2 + g.xg) / 2), Y(g.D * 1.1) - 5) + "</svg>";
    const legenda = `<div class="legenda">${daftar.map(d => `<span><i style="${d.putus ? `background:repeating-linear-gradient(90deg,${d.warna} 0 5px,transparent 5px 8px)` : `background:${d.warna}`}"></i>${d.nama}</span>`).join("")}</div>`;
    const rinci = [["α (°)", "alpha", 1], ["tinggi baji ½B tan α (m)", "H_baji", 2], ["r0 (m)", "r0", 3], ["θ maks (°)", "theta", 1], ["r1 = r0·e^(θ tan φ) (m)", "r1", 3], ["kedalaman maksimum D (m)", "D", 2], ["jangkauan dari tepi L (m)", "L", 2]];
    return legenda + idUnik(s) + tabel(["Besaran", ...daftar.map(d => d.nama)], rinci.map(([l, k2, n]) => [l, ...daftar.map(d => f(d.g[k2], n))]));
  }

  function kasusBidang() {
    const out = [];
    if (Q.phi > 0) out.push([`Terdrainase, φ′ = ${f(Q.phi, 1)}°`, Q.phi]);
    if (Q.su !== undefined && Q.su !== "") out.push(["Tak terdrainase, φ = 0", 0]);
    return out;
  }
  const KET_BIDANG = "I: baji di bawah telapak · II: geser radial (spiral logaritmik) · III: zona pasif. Terzaghi memakai baji bersudut φ′, Prandtl/Vesic (juga dipakai Meyerhof, Hansen) 45° + φ′/2. Gambar untuk fondasi menerus dengan beban sentris (Das 2017, Gbr. 2.1).";

  function tampilGambar() {
    const w = $("#t-gambar");
    w.innerHTML = kartu("Penampang", penampang()) + kasusBidang().map(([j, phi]) => kartu(`Bidang runtuh teoretis — ${j}`, bidangBanding(phi) + `<p class="catatan">${KET_BIDANG}</p>`)).join("");
    if (inv) Gambar.profil(blok(w, "Profil N-SPT dan tahanan konus"), inv);
  }

  /* ---------- q izin per metode dan kurva penurunan analitik ---------- */
  function figMetode(w) {
    const metode = ["terzaghi", "meyerhof", "hansen", "vesic"].filter(m => hasil.some(x => x.h.metode[m]));
    const h = hasil.map(x => x.h), min = k => { const v = h.map(r => r[k]).filter(x => x !== undefined); return v.length ? Math.min(...v) : null; };
    const acuan = [];
    if (min("q_kerja") !== null) acuan.push({ y: min("q_kerja"), warna: "var(--bad)", teks: `q kerja ${f(min("q_kerja"), 0)} kPa` });
    if (min("q_izin_penurunan") !== null) acuan.push({ y: min("q_izin_penurunan"), warna: "var(--ink)", putus: "8 5", teks: `q izin penurunan ${f(min("q_izin_penurunan"), 0)} kPa` });
    Gambar.batang(w, { judul: "q izin tiap metode", y: "tekanan bruto (kPa)", label: metode.map(m => m[0].toUpperCase() + m.slice(1)), acuan,
      seri: hasil.map((x, i) => ({ nama: `q izin, ${x.d.analisis === "tak_terdrainase" ? "tak terdrainase" : "terdrainase"}`, warna: i ? "var(--s3)" : "var(--s1)", nilai: metode.map(m => x.h.metode[m] ? x.h.metode[m].qizin : null) })) });
  }

  function figPenurunan(w) {
    const x = hasil.find(x => x.h.penurunan_mm);
    if (!x) { w.innerHTML = '<p class="catatan">Penurunan belum diperiksa: isi Es, ν, Ip atau lapisan konsolidasi.</p>'; return; }
    const { d, h } = x, qk = h.tekanan_untuk_penurunan;
    const q = Array.from({ length: 61 }, (_, i) => qk * 1.25 * i / 60), s = q.map(v => Mesin.penurunan(d, v));
    const jml = o => Object.values(o).reduce((a, b) => a + b, 0) * 1000;
    const seri = [{ nama: "total", warna: "var(--s1)", titik: q.map((v, i) => [v, jml(s[i])]) }];
    for (const [k, nama, warna, putus] of [["konsolidasi", "konsolidasi", "var(--s2)", "8 5"], ["segera_elastik", "segera (elastik)", "var(--s3)", "3 4"], ["segera_schmertmann", "segera (Schmertmann)", "var(--s4)", "9 3 2 3"]])
      if (s[60][k] !== undefined) seri.push({ nama, warna, putus, titik: q.map((v, i) => [v, s[i][k] * 1000]) });
    const [batas] = Mesin.sIzin(d);
    Gambar.xy(sub(w, ""), { judul: "penurunan terhadap tekanan kontak", x: "tekanan kontak bruto (kPa)", y: "penurunan (mm)", seri, x0: 0,
      acuan: batas ? [{ y: batas * 1000, teks: `izin ${f(batas * 1000, 0)} mm`, kiri: true }] : [],
      titik: [{ x: qk, y: h.penurunan_total_mm, teks: `q kerja: ${f(h.penurunan_total_mm, 1)} mm`, dx: -40, dy: -28 }] });
    if (!d.penurunan.konsolidasi) sub(w, '<p class="catatan">Tanpa lapisan konsolidasi, garis total berimpit dengan garis penurunan segera (elastik).</p>');
    if (d.penurunan.konsolidasi) {
      const rows = [];
      Mesin.konsolidasi(d, qk, rows);
      sub(w, "<h3>Tegangan di lapisan lempung</h3>");
      Gambar.xy(sub(w), { judul: "tegangan efektif di lapisan konsolidasi", x: "tegangan efektif (kPa)", y: "kedalaman (m)", balik: true, atasX: true, tanpaTip: true, x0: 0, bulatX: true, H: 360,
        seri: [["awal σ′0", "s0", "var(--muted)", "7 4"], ["akhir σ′1", "s1", "var(--s1)", ""], ["prakonsolidasi σ′p", "sc", "var(--s2)", "3 4"]].map(([nama, k, warna, putus]) => ({ nama, warna, putus, titik: rows.map(v => [v[k], d.fondasi.Df + v.z]) })) });
    }
  }

  /* ---------- Studi lebar ---------- */
  function studi() {
    const B0 = Q.B, dari = Math.max(0.5, Math.round(B0 * 0.5 * 4) / 4), sampai = Math.ceil(B0 * 2.5 * 4) / 4;
    const langkah = Math.max(0.25, Math.round((sampai - dari) / 16 * 4) / 4);
    const daftar = [];
    for (let B = dari; B <= sampai + 1e-9; B += langkah) daftar.push(+B.toFixed(3));
    if (!daftar.includes(B0)) daftar.push(B0);
    daftar.sort((a, b) => a - b);
    return Mesin.studiLebar(hasil.map(x => x.d), daftar);
  }
  function figLebar(w, baris = studi()) {
    if (baris.length < 2) { w.innerHTML = '<p class="catatan">Tidak cukup lebar yang valid untuk digambar.</p>'; return; }
    const B0 = Q.B;
    sub(w, "<h3>Tekanan (kPa)</h3>");
    Gambar.xy(sub(w), { judul: "q terhadap B", x: "B (m)", y: "kPa", tegak: [{ x: B0, teks: "desain" }], seri: [{ nama: "q kerja", warna: "var(--s2)", titik: baris.map(b => [b.B, b.q]) }, { nama: "q izin kekuatan", warna: "var(--s1)", putus: "8 5", titik: baris.map(b => [b.B, b.qa]) }] });
    if (baris[0].s !== null) {
      sub(w, "<h3>Penurunan total (mm)</h3>");
      Gambar.xy(sub(w), { judul: "penurunan terhadap B", x: "B (m)", y: "mm", tegak: [{ x: B0, teks: "desain" }], seri: [{ nama: "penurunan total", warna: "var(--s1)", titik: baris.map(b => [b.B, b.s]) }], acuan: Q.s_izin_mm ? [{ y: Q.s_izin_mm, teks: `izin ${f(Q.s_izin_mm, 0)} mm` }] : [] });
    }
  }
  function tampilLebar() {
    const baris = studi(), lulus = baris.find(b => b.kuat && b.turun), w = $("#t-lebar");
    w.innerHTML = "";
    const el = blok(w, "Pengaruh lebar B (L/B dan Df tetap)");
    sub(el, `<p>${lulus ? `Lebar terkecil dalam rentang ini yang memenuhi daya dukung dan penurunan: <b>B = ${f(lulus.B)} m</b>.` : "<b>Tidak ada lebar dalam rentang ini yang memenuhi daya dukung sekaligus penurunan.</b> Pertimbangkan Df lain, perbaikan tanah, rakit, atau fondasi dalam."}</p>`);
    figLebar(sub(el), baris);
    sub(el, tabelLebar(baris) + (Q.gamma_telapak ? `<p class="catatan">Pada studi ini V ditambah berat telapak + urugan (${f(Q.gamma_telapak, 0)} kN/m³ × luas × Df) untuk setiap B, sehingga q pada B = ${f(Q.B)} m lebih besar daripada di Ringkasan. Kosongkan γ telapak bila V sudah mencakupnya.</p>` : "")
      + (inv ? '<p class="catatan">Parameter tanah dari data lapangan dipertahankan seperti pada B desain.</p>' : ""));
  }
  const tabelLebar = baris => tabel(["B (m)", "q kerja (kPa)", "q izin kekuatan (kPa)", "penurunan (mm)", "daya dukung", "penurunan"], baris.map(b => [f(b.B), f(b.q, 1), f(b.qa, 1), b.s === null ? "–" : f(b.s, 1), status(b.kuat ? "OK" : "-"), b.s === null ? "–" : status(b.turun ? "OK" : "-")]));

  /* ---------- FEM ---------- */
  function buatPekerja() {
    const isi = $("#src-mesin").textContent + "\n" + $("#src-fem").textContent + `
      onmessage = e => { try {
        const d = e.data;
        const lapor = (nama, p) => postMessage({ maju: [nama, p] });
        postMessage(d.jenis === "uji" ? { uji: Fem.verifikasi(lapor) } : { hasil: Fem.analisis(d.kasus, d.opsi, lapor) });
      } catch (err) { postMessage({ salah: err.message }); } };`;
    return new Worker(URL.createObjectURL(new Blob([isi], { type: "text/javascript" })));
  }

  const sidik = kasus => JSON.stringify(kasus.map(d => [d.fondasi, d.beban, d.tanah, d.muka_air, d.penurunan]));
  let femPesan = "", femMaju = "";

  function tandaiUsang() {
    const usang = femR && (!hasil || sidik(hasil.map(x => x.d)) !== femKunci);
    $("#fem-usang").innerHTML = usang ? '<div class="peringatan">⚠ Data sudah berubah. Hasil FEM di bawah milik data sebelumnya; jalankan ulang.</div>' : "";
  }
  function tulisStatusFem() {
    document.querySelectorAll(".fem-maju").forEach(el => { el.innerHTML = femMaju || (femPesan ? `<div class="salah">${esc(femPesan)}</div>` : ""); });
    document.querySelectorAll('[data-fem="jalan"], #fem-uji').forEach(b => { b.disabled = !!pekerja; });
    $("#fem-henti").disabled = !pekerja;
  }
  function selesaiPekerja() {
    if (pekerja) pekerja.terminate();
    pekerja = null; femMaju = "";
    tulisStatusFem();
  }

  function jalankan(jenis) {
    if (pekerja || (jenis !== "uji" && !hasil)) return;
    const kasus = jenis === "uji" ? null : hasil.map(x => x.d);
    const psi = $("#fem-psi").value;
    const opsi = { tingkat: $("#fem-jaring").value, psi: psi === "phi" ? null : psi === "0" ? 0 : "keduanya", konvergensi: $("#fem-konv").checked };
    const mulai = Date.now();
    let tahap = "menyiapkan", bagian = 0, jam = null;
    femPesan = "";
    const tulis = () => { femMaju = `<progress max="1" value="${bagian}"></progress> ${tahap} · ${Math.round((Date.now() - mulai) / 1000)} detik`; tulisStatusFem(); };
    const terima = m => {
      if (m.maju) { tahap = m.maju[0]; bagian = m.maju[1] || 0; tulis(); return; }
      clearInterval(jam);
      selesaiPekerja();
      if (m.salah) { femPesan = "FEM gagal: " + m.salah; tulisStatusFem(); return; }
      if (m.uji) ujiSolver = m.uji;
      else { femR = m.hasil; femKunci = sidik(kasus); femR.analisisKasus = kasus; }
      tampilUji(); tampilFem(); tandaiUsang();
      if (tabAktif === "laporan") tampilLaporan(); else laporanUsang = true;
    };
    try {
      pekerja = buatPekerja();
      pekerja.onmessage = e => terima(e.data);
      pekerja.onerror = e => terima({ salah: e.message || "pekerja latar berhenti" });
      pekerja.postMessage({ jenis, kasus, opsi });
      jam = setInterval(() => { if (pekerja) tulis(); else clearInterval(jam); }, 1000);
      tulis();
    } catch (e) {          // peramban menolak pekerja latar: hitung di halaman
      pekerja = null;
      setTimeout(() => {
        try { terima(jenis === "uji" ? { uji: Fem.verifikasi() } : { hasil: Fem.analisis(kasus, opsi) }); }
        catch (err) { terima({ salah: err.message }); }
      }, 50);
    }
  }

  const tabelUjiSolver = () => tabel(["Kasus", "Eksak", "FEM", "Selisih"], ujiSolver.map(([n, e, v]) => [`<div class="kiri">${n}</div>`, f(e, 3), f(v, 3), `${f(Math.round((v / e - 1) * 1000) / 10 || 0, 1)} %`]));
  function tampilUji() {
    $("#fem-uji-hasil").innerHTML = ujiSolver ? kartu("Uji solver terhadap solusi eksak", tabelUjiSolver() + '<p class="catatan">Nc lingkaran kasar 6,05 dari Eason & Shield (1960), dikutip dari sumber sekunder.</p>') : "";
  }

  const namaFem = k => ({ elastik: "elastik linear", tt: "tak terdrainase (Tresca)", tr: `terdrainase (Mohr-Coulomb), ψ = ${f(femR.psi, 0)}°`,
    trn: "terdrainase (Mohr-Coulomb), ψ = 0", kons: "konsolidasi oedometrik", konsmc: "konsolidasi + Mohr-Coulomb" })[k];
  const WARNA_FEM = { elastik: "var(--muted)", tt: "var(--s2)", tr: "var(--s1)", trn: "var(--s5)", kons: "var(--s3)", konsmc: "var(--s6)" };
  const PUTUS_FEM = { elastik: "9 3 2 3", trn: "7 4" };
  const hasilFem = () => femR.analisisKasus.map(d => Mesin.hitung(d));
  const mmFem = k => femR[k] && femR[k].s[femR.iq] !== null && femR[k].s[femR.iq] !== undefined ? femR[k].s[femR.iq] * 1000 : null;

  /* q ult analitik pada kondisi model: sentris, tanpa faktor kedalaman dan inklinasi */
  function setaraFem() {
    const setara = {};
    for (const d of femR.analisisKasus) {
      const e = { ...d, beban: { V: d.beban.V }, stabilitas: {} }, rin = {};
      delete e.metode;
      Mesin.dayaDukung(e, rin);
      const u = rin.umum;
      setara[d.analisis] = ["meyerhof", "hansen", "vesic"].filter(m => rin[m]).map(m => [m, u.c * rin[m].nc * rin[m].sc + u.q * rin[m].nq * rin[m].sq + 0.5 * u.g * u.B1 * rin[m].ng * rin[m].sg]);
    }
    return setara;
  }
  const namaM = m => m[0].toUpperCase() + m.slice(1);

  function barisBanding() {
    const R = femR, setara = setaraFem(), h = hasilFem(), baris = [];
    const sel = (a, b) => a === null || !b ? "–" : `${f((a / b - 1) * 100, 1)} %`;
    for (const [k, an, lbl] of [["tt", "tak_terdrainase", "q ult tak terdrainase"], ["tr", "terdrainase", "q ult terdrainase"]])
      if (R[k]) for (const [m, v] of setara[an]) baris.push([`${lbl}, ${namaM(m)} (kPa)`, f(v, 0), f(R[k].qult, 0) + (R[k].terhenti ? " (iterasi berhenti)" : R[k].datar ? "" : " (belum mendatar)"), sel(R[k].qult, v)]);
    const hp = h.find(x => x.penurunan_mm) || {};
    const si = hp.penurunan_mm && hp.penurunan_mm.segera_elastik, sc = hp.penurunan_mm && hp.penurunan_mm.konsolidasi, st = hp.penurunan_total_mm;
    baris.push(["S segera elastik, 2D (mm)", f(si, 1), f(mmFem("elastik"), 1), sel(mmFem("elastik"), si)]);
    if (R.d3) baris.push(["S segera elastik, 3D persegi (mm)", f(si, 1), f(R.d3.s * 1000, 1), sel(R.d3.s * 1000, si)]);
    if (R.tt) baris.push(["S segera dengan pelelehan, Tresca (mm)", f(si, 1), f(mmFem("tt"), 1), sel(mmFem("tt"), si)]);
    for (const k of ["tr", "trn"]) if (R[k]) baris.push([`S ${namaFem(k)}, Es tetap (mm)`, "–", f(mmFem(k), 1), "–"]);
    for (const k of ["kons", "konsmc"]) if (R[k]) baris.push([`S akhir: ${namaFem(k)} (mm)`, sc ? f(st, 1) + " (total)" : "–", f(mmFem(k), 1), sel(mmFem(k), sc ? st : null)]);
    return baris;
  }
  const tabelBanding = () => tabel(["Besaran", "Analitik", "FEM", "Selisih"], barisBanding());
  const ketBanding = () => `${femR.ne} elemen, ${femR.nn} titik · ${femR.geo.aks ? `sumbu simetri, jari-jari setara a = ${f(femR.geo.a, 3)} m` : `regangan bidang, setengah lebar ${f(femR.geo.a, 3)} m`} · model ${f(femR.geo.W, 1)} × ${f(femR.geo.H, 1)} m · penurunan dibaca pada q = ${f(femR.qKerja, 1)} kPa. q ult analitik di sini sengaja tanpa eksentrisitas, inklinasi, dan faktor kedalaman (sama dengan model). "–" pada FEM berarti q kerja tidak tercapai.`;

  function figBanding(w) {
    const R = femR, setara = setaraFem(), h = hasilFem(), grup = [];
    for (const [k, an, judul] of [["tt", "tak_terdrainase", "Daya dukung ultimit tak terdrainase"], ["tr", "terdrainase", "Daya dukung ultimit terdrainase"]])
      if (R[k] && !R[k].terhenti) grup.push({ judul, satuan: "kPa", isi: setara[an].map(([m, v]) => ({ label: namaM(m), nilai: v })).concat([{ label: R[k].datar ? "FEM" : "FEM (belum datar)", nilai: R[k].qult, fem: true }]), batas: { y: R.qKerja, teks: "q kerja" } });
    const hp = h.find(x => x.penurunan_mm) || {};
    const si = hp.penurunan_mm && hp.penurunan_mm.segera_elastik, sc = hp.penurunan_mm && hp.penurunan_mm.konsolidasi;
    const isi = [];
    if (si !== undefined && si !== null) isi.push({ label: "Analitik Si", nilai: si });
    isi.push({ label: "FEM elastik 2D", nilai: mmFem("elastik"), fem: true });
    if (R.d3) isi.push({ label: "FEM elastik 3D", nilai: R.d3.s * 1000, fem: true });
    for (const [k, l] of [["tt", "FEM Tresca"], ["tr", `FEM MC, ψ = ${f(R.psi, 0)}°`], ["trn", "FEM MC, ψ = 0"]]) if (mmFem(k) !== null) isi.push({ label: l, nilai: mmFem(k), fem: true });
    if (sc) isi.push({ label: "Analitik total", nilai: hp.penurunan_total_mm });
    for (const [k, l] of [["kons", "FEM konsolidasi"], ["konsmc", "FEM kons. + MC"]]) if (mmFem(k) !== null) isi.push({ label: l, nilai: mmFem(k), fem: true });
    grup.push({ judul: "Penurunan pada q kerja", satuan: "mm", desimal: 1, isi: isi.filter(x => x.nilai !== null), batas: Q.s_izin_mm ? { y: Q.s_izin_mm, teks: "izin" } : null });
    Gambar.banding(w, grup);
  }

  function figModel(w) { Gambar.model(w, femR); }
  function figKontur(w, k, i = femR.iq) {
    const R = femR, u = R[k].u[i];
    w.innerHTML = "";
    if (!u) { w.innerHTML = '<p class="catatan">Beban ini tidak tercapai pada analisis tersebut (runtuh lebih dulu).</p>'; return; }
    const nilai = R.gambar.X.map((_, n) => Math.hypot(u[2 * n], u[2 * n + 1]) * 1000);
    const maks = Gambar.kontur(w, R, { nilai, judul: `|u|: ${namaFem(k)}, q = ${f(R.qNilai[i], 1)} kPa`, satuan: "mm" });
    sub(w, `<p class="catatan">Penurunan telapak ${f(R[k].s[i] * 1000, 1)} mm; skala warna sampai ${f(maks, 1)} mm.</p>`);
  }
  const daftarKontur = () => ["elastik", "tt", "tr", "kons"].filter(k => femR[k] && femR[k].u);
  function fig3d(w) { Gambar.tigaDimensi(w, femR.d3); }
  function figIsobar(w) {
    const g = femR.geo;
    Gambar.isobar(w, femR, z => Mesin.deltaSigma(1, g.B, g.aks ? g.L : null, z));
  }

  function figQS(w) {
    const R = femR, q0 = R.elastik.q0, setara = setaraFem();
    const kurva = k => R[k].kurva.map(a => [a[0] * 1000, a[1]]);
    const seri = daftar => daftar.filter(k => R[k]).map(k => ({ nama: namaFem(k), warna: WARNA_FEM[k], putus: PUTUS_FEM[k] || "", titik: k === "elastik" ? [[0, q0], [200, q0 + R.elastik.k * 0.2]] : kurva(k) }));
    w.innerHTML = '<div class="dua"><div><h3>(a) sampai keruntuhan</h3><div></div></div><div><h3>(b) rentang beban layan</h3><div></div></div></div>';
    const [a, b] = [...w.querySelectorAll(".dua>div>div")];
    const vesic = [["tt", "tak_terdrainase"], ["tr", "terdrainase"]].filter(([k]) => R[k] && setara[k === "tt" ? "tak_terdrainase" : "terdrainase"])
      .map(([k, an]) => ({ y: setara[an].find(x => x[0] === "vesic")[1], warna: WARNA_FEM[k], utuh: false, teks: `Vesic ${f(setara[an].find(x => x[0] === "vesic")[1], 0)}` }));
    const atas = seri(["tt", "tr", "trn"]);
    if (atas.length) Gambar.xy(a, { judul: "beban terhadap penurunan sampai runtuh", x: "penurunan s (mm)", y: "tekanan bruto q (kPa)", W: 520, H: 400, x0: 0, seri: atas, nx: 0,
      acuan: vesic.concat([{ y: R.qKerja, warna: "var(--ink)", utuh: true, teks: `q kerja ${f(R.qKerja, 0)}` }]) });
    else a.innerHTML = '<p class="catatan">Tidak ada analisis plastis (isi su atau φ′ &gt; 0).</p>';
    const hp = hasilFem().find(x => x.penurunan_mm) || {}, si = hp.penurunan_mm && hp.penurunan_mm.segera_elastik;
    const titik = [];
    if (si !== undefined && si !== null && si < 200) titik.push({ x: si, y: R.qKerja, kosong: true, teks: `analitik Si = ${f(si, 0)}`, dx: 70, dy: 34 });
    if (hp.penurunan_mm && hp.penurunan_mm.konsolidasi && hp.penurunan_total_mm < 200) titik.push({ x: hp.penurunan_total_mm, y: R.qKerja, bentuk: 1, teks: `analitik total ${f(hp.penurunan_total_mm, 0)}`, dx: 40, dy: 44 });
    const y1 = Math.ceil(Math.max(3 * R.qKerja, q0 * 1.5) / 100) * 100;
    Gambar.xy(b, { judul: "beban terhadap penurunan pada rentang layan", x: "penurunan s (mm)", y: "tekanan bruto q (kPa)", W: 520, H: 400, x0: 0, x1: 200, y1, nx: 0,
      seri: seri(["tt", "tr", "trn", "kons", "konsmc", "elastik"]), titik,
      tegak: Q.s_izin_mm ? [{ x: Q.s_izin_mm, warna: "var(--bad)", teks: `izin ${f(Q.s_izin_mm, 0)} mm` }] : [],
      acuan: [{ y: R.qKerja, warna: "var(--ink)", utuh: true, teks: `q kerja ${f(R.qKerja, 0)}` }] });
    const catatan = [];
    if (R.trn) catatan.push(R.trn.terhenti ? "Iterasi ψ = 0 berhenti sebelum 200 mm: ujung kurvanya bukan beban runtuh." : "Kurva ψ = 0 (jaring kasar) hanya dihitung sampai 200 mm dan tidak dipakai sebagai q ult.");
    for (const k of ["tt", "tr"]) if (R[k] && R[k].terhenti) catatan.push(`Iterasi ${namaFem(k)} berhenti sebelum mendatar: q ult-nya belum tentu tercapai.`);
    if (catatan.length) sub(w, `<p class="catatan">${catatan.join(" ")}</p>`);
  }

  const daftarMek = () => ["tt", "tr"].filter(k => femR[k] && femR[k].gamma);
  function figMek(w, k) {
    const R = femR;
    const phi = k === "tt" ? 0 : R.analisisKasus.find(d => d.analisis === "terdrainase").tanah.phi;
    const g = Mesin.bidang(2 * R.geo.a, 0, phi, 45 + phi / 2);
    Gambar.kontur(w, R, { nilai: R[k].gamma, judul: `Regangan geser saat runtuh: ${namaFem(k)}`, satuan: "γ maks", persentil: 0.95,
      lebar: Math.max(3 * R.geo.a, 1.15 * g.xg), dalam: Math.max(2.5 * R.geo.a, 1.45 * g.D), prandtl: phi });
  }
  const KET_MEK = "Garis putus-putus putih: bidang runtuh Prandtl untuk fondasi lajur selebar 2a. Skala warna dipotong pada persentil ke-95 agar puncak di tepi telapak tidak menutupi pola.";
  const tabelKonvergensi = () => tabel(["Jaring", "Elemen", "Titik", "Si (mm)", "q ult tak terdr. (kPa)", "q ult terdr. (kPa)"],
    femR.konvergensi.map(b => [b.tingkat, b.ne, b.nn, f(b.s === null ? null : b.s * 1000, 2), f(b.qult, 0), f(b.qultTr, 0)]));

  function artiBanding() {
    const R = femR, setara = setaraFem(), h = hasilFem(), arti = [];
    const si = (h.find(x => x.penurunan_mm) || { penurunan_mm: {} }).penurunan_mm.segera_elastik;
    if (R.tt) arti.push(`q ult tak terdrainase FEM ${f(R.tt.qult, 0)} kPa adalah ${f(R.tt.qult / R.qKerja, 2)} × q kerja. Nilai analitik yang lebih tinggi di Ringkasan berasal dari faktor kedalaman, yang mengandalkan kekuatan tanah di atas dasar fondasi.`);
    if (R.tr && setara.terdrainase && R.tr.qult > 1.15 * Math.max(...setara.terdrainase.map(x => x[1]))) arti.push("q ult terdrainase FEM jauh di atas rumus analitik (antara lain karena dilatansi dan bentuk bundar). Jangan dipakai untuk menaikkan q izin.");
    if (R.tt && mmFem("tt") !== null && si && mmFem("tt") > 1.2 * si) arti.push("Penurunan segera naik bila pelelehan tanah diperhitungkan: rumus elastik meremehkannya ketika q kerja sudah dekat q ult.");
    arti.push("Selisih beberapa persen antar tingkat jaring itu wajar; ulangi dengan jaring lebih halus sebelum mengutip angka.");
    arti.push("SNI 8460:2017 pasal 9.2.3.1 menyebut metode analitik dan empiris untuk daya dukung; FEM di sini pembanding, bukan dasar q izin.");
    return `<ul>${arti.map(a => `<li>${a}</li>`).join("")}</ul>`;
  }
  const peringatanFem = () => [femR.tt, femR.tr].some(r => r && r.qult < 3 * femR.qKerja)
    ? `<div class="peringatan">⚠ q ult FEM kurang dari 3 × q kerja (${f(femR.qKerja, 1)} kPa) pada kondisi model (tanpa faktor kedalaman).</div>` : "";

  function tampilFem() {
    const w = $("#fem-hasil");
    w.innerHTML = "";
    if (!femR) return;
    const R = femR;
    sub(w, peringatanFem());
    const b = blok(w, "Perbandingan analitik dan FEM", ketBanding());
    b.innerHTML = tabelBanding();
    figBanding(sub(b));
    blok(w, "Cara membaca selisihnya").innerHTML = artiBanding();
    figQS(blok(w, "Kurva tekanan – penurunan"));
    const k = blok(w, "Kontur perpindahan total |u|");
    const ada = daftarKontur(), awal = R.kons ? "kons" : "elastik";
    const pilih = sub(k, `<div class="baris tak-cetak"><select aria-label="analisis">${ada.map(x => `<option value="${x}" ${x === awal ? "selected" : ""}>${namaFem(x)}</option>`).join("")}</select><select aria-label="beban">${R.qNilai.map((q, i) => `<option value="${i}" ${i === R.iq ? "selected" : ""}>q = ${f(q, 1)} kPa</option>`).join("")}</select></div>`);
    const kv = sub(k);
    const [sa, sq] = pilih.querySelectorAll("select");
    sa.onchange = sq.onchange = () => figKontur(kv, sa.value, +sq.value);
    figKontur(kv, awal);
    if (R.d3) fig3d(blok(w, "Model 3D seperempat: perpindahan total", ket3d()));
    figIsobar(blok(w, "Penyebaran tambahan tegangan vertikal"));
    if (daftarMek().length) { const m = blok(w, "Mekanisme runtuh", KET_MEK); for (const x of daftarMek()) figMek(sub(m), x); }
    figModel(blok(w, "Jaring elemen hingga", `${R.ne} segitiga 15 titik.`));
    if (R.konvergensi) blok(w, "Pengaruh kehalusan jaring").innerHTML = tabelKonvergensi();
  }
  const ket3d = () => `${femR.d3.ne} elemen 27 titik, telapak persegi ${f(femR.geo.B)} × ${f(femR.geo.L)} m, elastik; penurunan ${f(femR.d3.s * 1000, 1)} mm (${femR.d3.iterasi} iterasi PCG).`;

  /* ---------- Semua grafik (urutan seperti laporan) ---------- */
  let laporanUsang = true;
  function tampilLaporan() {
    laporanUsang = false;
    const w = $("#t-laporan");
    w.innerHTML = "";
    if (!hasil) { w.innerHTML = kartu("Semua grafik", '<p class="catatan">Belum ada hasil hitungan: lengkapi isian.</p>'); return; }
    let n = 0, nt = 0;
    const daftar = [];
    const gbr = (judul, ket = "") => {
      const el = blok(w, `Gambar ${++n}. ${judul}`, ket);
      el.parentNode.id = "gbr-" + n;
      daftar.push([n, judul]);
      return el;
    };
    const tbl = (judul, isi, ket = "") => { blok(w, `Tabel ${++nt}. ${judul}`, ket).innerHTML = isi; };
    const atas = blok(w, "Semua grafik dan perbandingan");

    const h = hasil.map(x => x.h), qmin = Math.min(...h.map(r => r.q_izin_menentukan)), qk = h[0].q_kerja;
    tbl("Ringkasan hasil analitik (kPa)", tabel(["Analisis", "q kerja", "q izin kekuatan", "q izin penurunan", "q izin menentukan", "penurunan (mm)"],
      hasil.map(x => [NAMA_KASUS[x.d.analisis], f(x.h.q_kerja, 1), f(x.h.q_izin_kekuatan, 1), f(x.h.q_izin_penurunan, 1), f(x.h.q_izin_menentukan, 1), f(x.h.penurunan_total_mm, 1)])),
      qk === undefined ? "" : `q kerja ${f(qk, 0)} kPa ${qk <= qmin ? "≤" : ">"} q izin ${f(qmin, 0)} kPa.`);
    const peringatan = [...new Set(h.flatMap(r => r.peringatan))];
    if (peringatan.length) sub(w, peringatan.map(x => `<div class="peringatan">⚠ ${esc(x)}</div>`).join(""));

    gbr("Penampang fondasi dan lapisan tanah").innerHTML = penampang();
    if (inv) {
      Gambar.profil(gbr("Profil N-SPT dan tahanan konus", "Pita: zona pengaruh fondasi."), inv);
      const b = w.childElementCount;
      blokBanding(w); blokAntarTitik(w); blokEmpiris(w);
      [...w.children].slice(b).forEach(el => { const j = el.querySelector("h2"), gr = el.querySelector(".isi svg"); if (j) j.textContent = `${gr ? `Gambar ${++n}` : `Tabel ${++nt}`}. ${j.textContent}`; if (gr) { el.id = "gbr-" + n; daftar.push([n, j.textContent.replace(/^Gambar \d+\. /, "")]); } });
      blokSubstitusi(w); blokLab(w);
    }
    for (const [judul, phi] of kasusBidang()) gbr(`Bidang runtuh teoretis — ${judul}`, KET_BIDANG).innerHTML = bidangBanding(phi);
    figMetode(gbr("q izin tiap metode dibanding q kerja"));
    figPenurunan(gbr("Penurunan analitik terhadap tekanan kontak"));
    const lebar = studi();
    figLebar(gbr("Pengaruh lebar fondasi B"), lebar);
    tbl("Studi lebar fondasi", tabelLebar(lebar));

    if (femR) {
      const usang = sidik(hasil.map(x => x.d)) !== femKunci;
      if (usang) sub(w, '<div class="peringatan">⚠ Data sudah berubah sejak FEM dijalankan. Gambar FEM di bawah milik data sebelumnya.</div>');
      sub(w, peringatanFem());
      figModel(gbr("Jaring elemen hingga, syarat batas, dan pembebanan", `${femR.ne} segitiga 15 titik.`));
      for (const k of daftarKontur()) figKontur(gbr(`Perpindahan total: ${namaFem(k)}`), k);
      if (femR.d3) fig3d(gbr("Model 3D seperempat: perpindahan total", ket3d()));
      figIsobar(gbr("Penyebaran tambahan tegangan vertikal"));
      figQS(gbr("Kurva tekanan – penurunan semua analisis"));
      for (const k of daftarMek()) figMek(gbr(`Mekanisme runtuh: ${namaFem(k)}`, KET_MEK), k);
      figBanding(gbr("Perbandingan analitik dan elemen hingga"));
      tbl("Analitik dibanding FEM", tabelBanding(), ketBanding());
      blok(w, "Cara membaca selisihnya").innerHTML = artiBanding();
      if (femR.konvergensi) tbl("Pengaruh kehalusan jaring", tabelKonvergensi());
    } else {
      const b = blok(w, "Grafik elemen hingga (jaring, perpindahan, 3D, tegangan, kurva runtuh, mekanisme, perbandingan)");
      b.innerHTML = '<p>Belum dihitung. Analisis berjalan di perangkat Anda, sekitar 1–3 menit pada jaring sedang.</p><div class="baris tak-cetak"><button class="utama" data-fem="jalan">Jalankan FEM</button><span class="fem-maju" aria-live="polite"></span></div>';
    }
    if (ujiSolver) tbl("Uji solver terhadap solusi eksak", tabelUjiSolver());

    atas.parentNode.classList.add("tak-cetak");
    atas.innerHTML = `<p class="catatan">Semua gambar dan tabel perbandingan dalam urutan laporan. Tombol <b>Cetak / PDF</b> mencetak halaman ini; <b>Unduh Excel</b> menyimpan angka-angkanya.</p>
      <ol class="daftar">${daftar.map(([i, j]) => `<li><a href="#gbr-${i}">${esc(j)}</a></li>`).join("")}</ol>`
      + (femR ? "" : '<p class="catatan">Gambar elemen hingga menyusul setelah FEM dijalankan (tombol di bagian bawah).</p>');
    tulisStatusFem();
  }

  /* ---------- Sumber ---------- */
  function tampilSumber() {
    $("#t-sumber").innerHTML = kartu("Cakupan dan batasan", `<ul>
      <li>Dihitung: Terzaghi, Meyerhof, Hansen, Vesic; eksentrisitas (luas efektif), beban miring, muka air; penurunan elastik dan konsolidasi; geser dan guling; parameter dari SPT dan sondir; FEM 2D dan 3D elastik sebagai pembanding.</li>
      <li>Tidak ada di aplikasi ini: tanah berlapis (Meyerhof-Hanna), gempa, likuifaksi, stabilitas lereng global, angkat/apung, konsolidasi terhadap waktu, fondasi tiang.</li>
      <li>FK daya dukung minimum 3 (SNI 8460:2017, 9.2.3.1). q izin akhir = nilai terkecil dari kekuatan dan batas penurunan.</li>
      <li>Korelasi SPT dan sondir bersifat perkiraan; uji laboratorium tetap diutamakan.</li>
      <li>Alat bantu hitung: parameter tanah, asumsi, dan hasil tetap harus diperiksa oleh ahli geoteknik yang bertanggung jawab.</li></ul>`) +
      kartu("Sumber rumus (halaman PDF, dalam kurung halaman cetak)", tabel(["Isi", "Sumber", "Halaman"], SUMBER.map(r => [`<div class="kiri">${esc(r[0])}</div>`, esc(r[1]), esc(r[2])])));
  }

  /* ---------- Excel ---------- */
  const XLSX_TIPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const sumberRumus = () => SUMBER.map(r => [r[0], r[1], r[2]]);
  const bersihSel = v => typeof v === "number" ? (isFinite(v) ? Math.round(v * 1e4) / 1e4 : null) : v === undefined ? null : typeof v === "string" ? v.replace(/<[^>]+>/g, "") : v;
  const lembar = (nama, baris, lebar) => ({ nama, lebar, baris: baris.map(r => r.map(bersihSel)) });

  function lembarHasil() {
    const out = [];
    const hb = [["Analisis", "Metode", "q ult (kPa)", "q izin (kPa)", "q izin neto (kPa)", "Dipakai"]];
    for (const x of hasil) for (const [m, v] of Object.entries(x.h.metode)) hb.push([NAMA_KASUS[x.d.analisis], m, v.qult, v.qizin, v.qizin_neto, m === x.h.metode_dipakai ? "ya" : ""]);
    hb.push([], ["Analisis", "q kerja (kPa)", "q izin kekuatan (kPa)", "q izin penurunan (kPa)", "q izin menentukan (kPa)", "penurunan total (mm)", "penurunan izin (mm)", "status daya dukung", "status penurunan"]);
    for (const x of hasil) hb.push([NAMA_KASUS[x.d.analisis], x.h.q_kerja, x.h.q_izin_kekuatan, x.h.q_izin_penurunan, x.h.q_izin_menentukan, x.h.penurunan_total_mm, x.h.s_izin_mm, x.h.status_kekuatan, x.h.status_penurunan]);
    hb.push([], ["Stabilitas", "Analisis", "FK", "FK minimum", "Status", "Pasal"]);
    for (const x of hasil) for (const c of x.h.stabilitas) hb.push([c.cek, NAMA_KASUS[x.d.analisis], c.FK, c.minimum, c.status, c.pasal]);
    hb.push([], ["Peringatan"], ...[...new Set(hasil.flatMap(x => x.h.peringatan))].map(w => [w]));
    out.push(lembar("Hasil", hb, [34, 24, 22, 22, 22, 20, 20, 22, 22]));

    const par = [["Parameter", "Nilai dipakai", "Sumber / dasar"]];
    for (const [l, k] of [["c' (kPa)", "c"], ["phi' (derajat)", "phi"], ["su (kPa)", "su"], ["gamma (kN/m3)", "gamma"], ["gamma jenuh (kN/m3)", "gamma_sat"], ["Es (kPa)", "Es"], ["nu", "nu"], ["Ip", "Ip"]])
      if (Q[k] !== undefined) par.push([l, Q[k], ((inv && inv.tabel.find(r => r.kunci === k)) || {}).asal || (p.sumber || {})[k] || "isian"]);
    if (inv) {
      par.push([], ["Perbandingan", "SPT", "CPT", "Lab", "Dipakai", "Dasar"], ...inv.tabel.map(r => [`${r.lambang} (${r.satuan})`, r.spt, r.cpt, r.lab, r.pakai, r.asal]));
      par.push([], ["Titik bor", "N", "N60", "N55"], ...inv.sptTitik.map(x => [x.titik, x.N, x.N60, x.N55]));
      par.push([], ["Titik sondir", "qc (kg/cm2)", "fs (kg/cm2)", "Rf (%)"], ...inv.cptTitik.map(x => [x.titik, x.qc, x.fs, x.Rf]));
      if (inv.empiris.length) par.push([], ["Empiris Meyerhof", "N55", "qa 25 mm (kPa)", "qa izin (kPa)"], ...inv.empiris.map(e => [e.sumber, e.N55, e.qa25, e.qa_izin]));
      if (inv.schmertmann && !inv.schmertmann.gagal) par.push([], ["Schmertmann", inv.schmertmann.titik, inv.schmertmann.S_mm, "mm"]);
    }
    out.push(lembar("Parameter", par, [30, 18, 18, 18, 18, 60]));

    const bid = [];
    for (const [judul, phi] of kasusBidang()) {
      bid.push([judul], ["Besaran", "Terzaghi", "Prandtl / Vesic"]);
      const a = phi > 0 ? Mesin.bidang(Q.B, Q.Df, phi, phi) : null, b = Mesin.bidang(Q.B, Q.Df, phi, 45 + phi / 2);
      for (const k of ["alpha", "H_baji", "r0", "theta", "r1", "D", "L"]) bid.push([k, a ? a[k] : null, b[k]]);
      bid.push([]);
    }
    out.push(lembar("Bidang runtuh", bid, [30, 18, 18]));
    out.push(lembar("Studi lebar", [["B (m)", "q kerja (kPa)", "q izin kekuatan (kPa)", "penurunan (mm)", "daya dukung", "penurunan"], ...studi().map(b => [b.B, b.q, b.qa, b.s, b.kuat ? "OK" : "TIDAK", b.s === null ? null : b.turun ? "OK" : "TIDAK"])], [12, 16, 22, 18, 16, 16]));

    const x = hasil.find(y => y.h.penurunan_mm);
    if (x) {
      const qk = x.h.tekanan_untuk_penurunan, s = [["q (kPa)", "konsolidasi (mm)", "segera elastik (mm)", "Schmertmann (mm)", "total (mm)"]];
      for (let i = 0; i <= 25; i++) {
        const q = qk * 1.25 * i / 25, v = Mesin.penurunan(x.d, q), mm = k => v[k] === undefined ? null : v[k] * 1000;
        s.push([q, mm("konsolidasi"), mm("segera_elastik"), mm("segera_schmertmann"), Object.values(v).reduce((a, b) => a + b, 0) * 1000]);
      }
      if (x.d.penurunan.konsolidasi) {
        const rows = [];
        Mesin.konsolidasi(x.d, qk, rows);
        s.push([], ["z (m)", "h (m)", "sigma0 (kPa)", "delta sigma (kPa)", "sigma1 (kPa)", "sigma_p (kPa)", "Sc (mm)"], ...rows.map(v => [v.z, v.h, v.s0, v.ds, v.s1, v.sc, v.S * 1000]));
      }
      out.push(lembar("Penurunan", s, [14, 18, 20, 18, 16, 16, 12]));
    }
    if (femR && sidik(hasil.map(y => y.d)) === femKunci) {
      /* tampilan berformat Indonesia -> angka Excel; keterangan dalam kurung dipindah ke kolom catatan */
      const nomor = v => { const m = /^(-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:,\d+)?)/.exec(v); return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : null; };
      const banding = barisBanding().map(([nama, a, b, c]) => [nama, nomor(a), nomor(b), nomor(c), (/\((.*)\)/.exec(b) || [])[1] || null]);
      out.push(lembar("FEM perbandingan", [["Besaran", "Analitik", "FEM", "Selisih (%)", "Catatan"], ...banding, [], [ketBanding()]], [52, 14, 14, 14, 24]));
      const ks = ["tt", "tr", "trn", "kons", "konsmc"].filter(k => femR[k]);
      const n = Math.max(0, ...ks.map(k => femR[k].kurva.length));
      const baris = [ks.flatMap(k => [namaFem(k) + " s (mm)", "q (kPa)"])];
      for (let i = 0; i < n; i++) baris.push(ks.flatMap(k => femR[k].kurva[i] ? [femR[k].kurva[i][0] * 1000, femR[k].kurva[i][1]] : [null, null]));
      if (ks.length) out.push(lembar("FEM kurva", baris, ks.flatMap(() => [30, 12])));
      out.push(lembar("FEM tegangan", [["kedalaman (m)", "delta sigma_v / q neto"], ...femR.tegangan.sumbu.map(a => [a[0], a[1]])], [16, 24]));
    }
    if (ujiSolver) out.push(lembar("Uji solver", [["Kasus", "Eksak", "FEM"], ...ujiSolver], [70, 14, 14]));
    return out;
  }

  function unduhExcel(jenis) {
    if (jenis === "template") {
      unduh("template-fondasi.xlsx", Xlsx.tulis(Xlsx.lembarIsian({ bentuk: "persegi", s_izin_mm: 25, FK: 3 }, sumberRumus())), XLSX_TIPE);
      return;
    }
    const isian = Xlsx.lembarIsian(p, sumberRumus());
    unduh("data-hasil-fondasi.xlsx", Xlsx.tulis(isian.concat(hasil ? lembarHasil() : [])), XLSX_TIPE);
  }

  /* ---------- Simpan / muat ---------- */
  function simpanLokal() { try { localStorage.setItem(KUNCI, JSON.stringify(p)); } catch (e) { /* tanpa penyimpanan */ } }

  /* terima berkas aplikasi ini, atau berkas kasus JSON dari skrip Python */
  function bacaData(j) {
    if (j && j.aplikasi === KUNCI && j.p) return j.p;
    const daftar = Array.isArray(j) ? j : [j];
    if (!daftar[0] || !daftar[0].fondasi || !daftar[0].tanah) throw new Error("bukan berkas data fondasi");
    const d = daftar[0], pen = d.penurunan || {}, q = { konsolidasi: pen.konsolidasi || [] };
    Object.assign(q, d.fondasi, d.beban || {}, { judul: d.judul, muka_air: d.muka_air, zi_penyelidikan: d.zi_penyelidikan, gamma_telapak: d.gamma_telapak, FK: d.FK || 3, metode: d.metode || "",
      s_izin_mm: pen.s_izin_mm, beda_mm: pen.beda_mm, jarak_kolom_m: pen.jarak_kolom_m }, pen.elastik || {});
    for (const x of daftar) {
      Object.assign(q, { gamma: x.tanah.gamma, gamma_sat: x.tanah.gamma_sat });
      if (x.analisis === "tak_terdrainase") q.su = x.tanah.c; else { q.c = x.tanah.c; q.phi = x.tanah.phi; }
    }
    q.profil = (d.profil || []).map(l => ({ nama: l.nama, z_bawah: l.z_bawah,
      jenis: /urug|timbun/i.test(l.nama) ? "urugan" : /lempung|lanau/i.test(l.nama) ? "lempung" : /pasir|kerikil/i.test(l.nama) ? "pasir" : "lain" }));
    return q;
  }

  function rapikan(q) {
    for (const k of ["konsolidasi", "profil", "spt", "sondir", "lab"]) if (!Array.isArray(q[k])) q[k] = [];
    return q;
  }
  function pasang(q) {
    p = rapikan(q);
    femR = null; femPesan = ""; selesaiPekerja(); tampilFem();
    formulir(); tampilData(); hitung();
  }
  const pesan = (html, jenis = "info") => { $("#pesan").innerHTML = html ? `<div class="${jenis}">${html}</div>` : ""; };

  /* ---------- Mulai ---------- */
  function bukaTab(k) {
    tabAktif = k;
    document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === k));
    document.querySelectorAll("section.tab").forEach(s => s.classList.toggle("aktif", s.id === "t-" + k));
    if (k === "laporan" && laporanUsang) tampilLaporan();
  }
  $("#tabs").innerHTML = TAB.map(([k, n], i) => `<button role="tab" aria-selected="${!i}" data-tab="${k}">${n}</button>`).join("");
  $("#tabs").addEventListener("click", e => { if (e.target.dataset.tab) bukaTab(e.target.dataset.tab); });
  $("#masukan").addEventListener("input", diubah);
  $("#masukan").addEventListener("click", e => {
    const d = e.target.dataset;
    if (d.tambah === "konsolidasi") {
      const akhir = p.konsolidasi[p.konsolidasi.length - 1];
      p.konsolidasi.push(akhir ? { ...akhir, z_atas: (akhir.z_atas || 0) + (akhir.tebal || 0) } : { z_atas: 0, tebal: 5, e0: 1, Cc: 0.3, Cr: 0.05, sigma_c: 100 });
    } else if (d.tambah === "profil") p.profil.push({ nama: "Lapisan", z_bawah: (p.profil.length ? p.profil[p.profil.length - 1].z_bawah : 0) + 3, jenis: "pasir" });
    else if (d.hapus) p[d.hapus].splice(+d.i, 1);
    else return;
    formulir(); hitung();
  });
  $("#t-data").addEventListener("input", ubahData);
  $("#t-data").addEventListener("click", klikData);
  document.querySelector("main").addEventListener("click", e => { if (e.target.dataset.fem === "jalan") jalankan("analisis"); });
  $("#b-contoh").onclick = () => { pesan(""); pasang(salin(CONTOH)); };
  $("#b-lapangan").onclick = () => { pesan("Contoh dengan data SPT dan sondir <b>fiktif</b>. Lihat tab Data lapangan dan Parameter &amp; perbandingan."); pasang(contohLapangan()); };
  $("#b-unggah").onchange = async e => {
    const berkas = e.target.files[0];
    if (!berkas) return;
    try {
      const q = Xlsx.keIsian(await Xlsx.baca(await berkas.arrayBuffer()));
      pasang(q);
      pesan(`✓ <b>${esc(berkas.name)}</b> dimuat: ${p.spt.length} baris SPT, ${p.sondir.length} baris sondir, ${p.lab.length} contoh lab, ${p.profil.length} lapisan.`);
    } catch (err) { pesan(`Gagal membaca ${esc(berkas.name)}: ${esc(err.message)}`, "salah"); }
    e.target.value = "";
  };
  $("#b-template").onclick = () => unduhExcel("template");
  $("#b-unduh").onclick = () => { try { unduhExcel("hasil"); } catch (err) { pesan(`Gagal membuat Excel: ${esc(err.message)}`, "salah"); } };
  $("#b-simpan").onclick = () => unduh("data-fondasi.json", JSON.stringify({ aplikasi: KUNCI, p }, null, 2), "application/json");
  $("#b-muat").onchange = async e => {
    const berkas = e.target.files[0];
    if (!berkas) return;
    try { pasang(bacaData(JSON.parse(await berkas.text()))); pesan(`✓ ${esc(berkas.name)} dimuat.`); }
    catch (err) { pesan(`Gagal memuat ${esc(berkas.name)}: ${esc(err.message)}`, "salah"); }
    e.target.value = "";
  };
  window.addEventListener("beforeprint", () => { if (laporanUsang) tampilLaporan(); });
  $("#b-cetak").onclick = () => { if (laporanUsang) tampilLaporan(); window.print(); };
  $("#fem-uji").onclick = () => jalankan("uji");
  $("#fem-henti").onclick = selesaiPekerja;

  try { const s = JSON.parse(localStorage.getItem(KUNCI)); if (s && s.B) p = s; } catch (e) { /* abaikan */ }
  rapikan(p);
  tampilSumber(); formulir(); tampilData(); hitung();
})();
