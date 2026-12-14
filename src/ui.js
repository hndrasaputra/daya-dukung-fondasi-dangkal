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

  const KELOMPOK = [
    ["Fondasi", true, [["bentuk", "Bentuk", "", ["persegi", "menerus", "lingkaran", "rakit"]],
      ["B", "Lebar B (diameter)", "m"], ["L", "Panjang L", "m"], ["Df", "Kedalaman Df", "m"]]],
    ["Beban layan di dasar", true, [["V", "Vertikal V", "kN (kN/m bila menerus)"], ["H", "Horizontal H", "kN"],
      ["MB", "Momen arah B", "kNm"], ["ML", "Momen arah L", "kNm"]]],
    ["Tanah", true, [["gamma", "Berat isi γ", "kN/m³, di atas muka air"], ["gamma_sat", "γ jenuh", "kN/m³"],
      ["muka_air", "Muka air tanah", "m dari muka tanah; kosong = dalam"],
      ["su", "su (tak terdrainase)", "kPa"], ["c", "c′ (terdrainase)", "kPa"], ["phi", "φ′ (terdrainase)", "derajat"]]],
    ["Penurunan", false, [["Es", "Modulus Es", "kPa"], ["nu", "Angka Poisson ν", ""], ["Ip", "Faktor pengaruh Ip", "0,82 = persegi kaku"],
      ["s_izin_mm", "Penurunan izin", "mm"], ["beda_mm", "Beda penurunan", "mm"], ["jarak_kolom_m", "Jarak kolom", "m"]]],
    ["Lain-lain", false, [["FK", "Faktor keamanan", "SNI: ≥ 3"],
      ["metode", "Metode dipakai", "", ["", "terzaghi", "meyerhof", "hansen", "vesic"]],
      ["zi_penyelidikan", "Kedalaman penyelidikan", "m"], ["gamma_telapak", "γ telapak + urugan", "hanya studi lebar B"],
      ["lereng_beta", "Sudut lereng β", "derajat, hanya menerus"]]],
  ];
  const KONS = [["z_atas", "z atas (m)"], ["tebal", "tebal (m)"], ["e0", "e0"], ["Cc", "Cc"], ["Cr", "Cr"], ["sigma_c", "σ′p (kPa)"]];
  const TAB = [["ringkasan", "Ringkasan"], ["hitungan", "Langkah hitungan"], ["gambar", "Gambar"],
    ["lebar", "Pilih lebar B"], ["fem", "Elemen hingga"], ["sumber", "Rumus & sumber"]];
  const NAMA_KASUS = { tak_terdrainase: "Tak terdrainase (jangka pendek)", terdrainase: "Terdrainase (jangka panjang)" };

  const salin = o => JSON.parse(JSON.stringify(o));
  let p = salin(CONTOH), hasil = null, femR = null, femKunci = "", pekerja = null;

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

  /* ---------- Formulir ---------- */
  function formulir() {
    const isi = KELOMPOK.map(([judul, buka, medan]) => `<details class="kel" ${buka ? "open" : ""}><summary>${judul}</summary><div class="isian">${medan.map(([k, lbl, ket, pilihan]) => `<label for="i-${k}">${lbl}<small>${ket}</small></label>${pilihan
      ? `<select id="i-${k}" data-k="${k}">${pilihan.map(o => `<option value="${o}" ${(p[k] || "") === o ? "selected" : ""}>${o || "otomatis (terkecil)"}</option>`).join("")}</select>`
      : `<input id="i-${k}" data-k="${k}" inputmode="decimal" value="${p[k] === undefined || p[k] === null ? "" : p[k]}">`}`).join("")}</div></details>`).join("");
    const kons = `<details class="kel" open><summary>Lapisan konsolidasi (z dari dasar fondasi)</summary><div class="gulung"><table class="edit"><tr>${KONS.map(k => `<th>${k[1]}</th>`).join("")}<th></th></tr>${(p.konsolidasi || []).map((l, i) => `<tr>${KONS.map(([k]) => `<td><input inputmode="decimal" aria-label="${k}" data-kons="${i}" data-k="${k}" value="${l[k] === undefined || l[k] === null ? "" : l[k]}"></td>`).join("")}<td><button data-hapus="konsolidasi" data-i="${i}" title="hapus">×</button></td></tr>`).join("")}</table></div><button data-tambah="konsolidasi">+ lapisan</button></details>`;
    const prof = `<details class="kel"><summary>Profil tanah (untuk gambar)</summary><table class="edit"><tr><th>nama</th><th>sampai (m)</th><th>jenis</th><th></th></tr>${(p.profil || []).map((l, i) => `<tr><td><input aria-label="nama lapisan" data-prof="${i}" data-k="nama" value="${esc(l.nama)}"></td><td><input aria-label="kedalaman bawah" data-prof="${i}" data-k="z_bawah" value="${l.z_bawah}"></td><td><select aria-label="jenis" data-prof="${i}" data-k="jenis">${["urugan", "lempung", "pasir", "lain"].map(j => `<option ${l.jenis === j ? "selected" : ""}>${j}</option>`).join("")}</select></td><td><button data-hapus="profil" data-i="${i}" title="hapus">×</button></td></tr>`).join("")}</table><button data-tambah="profil">+ lapisan</button></details>`;
    $("#masukan").innerHTML = isi + kons + prof;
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
    if (!(p.gamma > 0)) throw new Error("isi berat isi γ");
    if (!(p.B > 0) || !(p.Df >= 0)) throw new Error("isi B > 0 dan Df ≥ 0");
    if (p.V < 0) throw new Error("V tidak boleh negatif");
    const q = salin(p);
    q.konsolidasi = (p.konsolidasi || []).filter(l => l.tebal > 0 && l.e0 >= 0 && l.Cc > 0)
      .map(l => Object.fromEntries(Object.entries(l).filter(([, v]) => v !== undefined && v !== null && v !== "")));
    q.konsolidasi.forEach(l => { if (l.z_atas === undefined) l.z_atas = 0; });
    const kasus = Mesin.susunKasus(q);
    for (const d of kasus) {
      if (q.lereng_beta && q.bentuk === "menerus") d.lereng_beta = q.lereng_beta;
      if (q.metode && !(q.metode === "terzaghi" && (q.H || q.lereng_beta))) d.metode = q.metode;
    }
    return kasus;
  }

  function hitung() {
    simpanLokal();
    try {
      const kasus = susun();
      hasil = kasus.map(d => {
        const rinci = {}, h = Mesin.hitung(d);
        Mesin.dayaDukung(d, rinci);
        return { d, h, rinci };
      });
      $("#galat").innerHTML = "";
      tampilRingkasan(); tampilHitungan(); tampilGambar(); tampilLebar();
      if (femR) tampilFem();
    } catch (e) {
      hasil = null;
      $("#galat").innerHTML = `<div class="salah">Tidak bisa dihitung: ${esc(e.message)}</div>`;
      for (const id of ["ringkasan", "hitungan", "gambar", "lebar"]) $("#t-" + id).innerHTML = "";
    }
    tandaiUsang();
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
  const garisDim = (x1, y1, x2, y2, teks, tx, ty, jangkar = "middle") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--ink)" stroke-width="1" marker-start="url(#pa)" marker-end="url(#pa)"/><text x="${tx}" y="${ty}" text-anchor="${jangkar}">${teks}</text>`;
  const PANAH = `<defs><marker id="pa" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="var(--ink)"/></marker><marker id="pb" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--bad)"/></marker></defs>`;

  function penampang() {
    const B = p.B, Df = p.Df, dalam = Math.max(Df + 2.6 * B, Df + 3), atas = Math.max(1.4, 0.5 * B);
    const lebar = Math.max(4.6 * B, (dalam + atas) * 1.5), W = 800, k = W / lebar, H = (dalam + atas) * k;
    const X = x => W / 2 + x * k, Y = z => (z + atas) * k;
    let s = `<svg viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="Penampang fondasi dan lapisan tanah">${PANAH}`;
    let z = 0;
    const lap = (p.profil || []).filter(l => l.z_bawah > 0).sort((a, b) => a.z_bawah - b.z_bawah);
    lap.forEach((l, i) => {
      const bawah = i === lap.length - 1 ? Math.max(l.z_bawah, dalam) : Math.min(l.z_bawah, dalam);
      if (bawah <= z) return;
      s += `<rect x="0" y="${Y(z)}" width="${W}" height="${(bawah - z) * k}" fill="var(--${l.jenis})"/><text x="8" y="${Y(z) + 16}">${esc(l.nama)}</text>`;
      z = bawah;
    });
    s += `<line x1="0" y1="${Y(0)}" x2="${W}" y2="${Y(0)}" stroke="var(--ink)" stroke-width="1.5"/>`;
    if (p.muka_air !== undefined && p.muka_air < dalam) s += `<line x1="0" y1="${Y(p.muka_air)}" x2="${W}" y2="${Y(p.muka_air)}" stroke="var(--air)" stroke-width="1.5" stroke-dasharray="7 4"/><path d="M${W - 60},${Y(p.muka_air) - 10} h14 l-7,9 z" fill="var(--air)"/><text x="${W - 8}" y="${Y(p.muka_air) - 5}" text-anchor="end" style="fill:var(--air)">MAT</text>`;
    const tb = Math.min(0.4 * B, 0.6, Math.max(Df, 0.3)), kol = Math.min(0.22 * B, 0.5);
    s += `<rect x="${X(-B / 2)}" y="${Y(Df - tb)}" width="${B * k}" height="${tb * k}" fill="var(--beton)" stroke="var(--ink)"/><rect x="${X(-kol / 2)}" y="${Y(-0.35)}" width="${kol * k}" height="${Math.max((Df - tb + 0.35) * k, 0)}" fill="var(--beton)" stroke="var(--ink)"/>`;
    /* sebaran 2:1 */
    const zb = dalam - Df;
    for (const a of [-1, 1]) s += `<line x1="${X(a * B / 2)}" y1="${Y(Df)}" x2="${X(a * (B / 2 + zb / 2))}" y2="${Y(dalam)}" stroke="var(--ink)" stroke-dasharray="3 5" opacity=".6"/>`;
    s += `<text x="${X(B / 2 + zb / 4) + 8}" y="${Y(Df + zb / 2)}">sebaran 2:1</text>`;
    /* beban */
    s += `<line x1="${X(0)}" y1="${Y(-0.35) - 46}" x2="${X(0)}" y2="${Y(-0.35) - 2}" stroke="var(--bad)" stroke-width="3" marker-end="url(#pb)"/><text x="${X(0) + 10}" y="${Y(-0.35) - 32}">V = ${f(p.V, 0)} kN</text>`;
    if (p.H) s += `<line x1="${X(-kol / 2) - 56}" y1="${Y(-0.2)}" x2="${X(-kol / 2) - 2}" y2="${Y(-0.2)}" stroke="var(--bad)" stroke-width="3" marker-end="url(#pb)"/><text x="${X(-kol / 2) - 60}" y="${Y(-0.2) + 4}" text-anchor="end">H = ${f(p.H, 0)} kN</text>`;
    if (p.MB) s += `<path d="M${X(kol / 2) + 10},${Y(-0.35) + 2} a14,14 0 1 1 0,22" fill="none" stroke="var(--bad)" stroke-width="2.5" marker-end="url(#pb)"/><text x="${X(kol / 2) + 40}" y="${Y(-0.35) + 17}">M = ${f(p.MB, 0)} kNm</text>`;
    s += garisDim(X(-B / 2), Y(Df) + 18, X(B / 2), Y(Df) + 18, `B = ${f(B)} m`, X(0), Y(Df) + 34);
    if (Df > 0) s += garisDim(X(-B / 2) - 22, Y(0), X(-B / 2) - 22, Y(Df), `Df = ${f(Df)} m`, X(-B / 2) - 28, Y(Df / 2) + 4, "end");
    return s + "</svg>";
  }

  function runtuh(judul, phi, alpha) {
    const B = p.B, Df = p.Df, g = Mesin.bidang(B, Df, phi, alpha);
    const xm = Math.max(g.xg, Math.min(g.xMuka, g.xg + 3 * B)) * 1.06, atas = Df + 0.5, bawah = g.D * 1.18 + 0.2;
    const W = 800, k = W / (2 * xm), H = (atas + bawah) * k, X = x => W / 2 + x * k, Y = z => (z + atas) * k;
    const jalur = a => a.map((q, i) => `${i ? "L" : "M"}${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join("");
    let s = `<svg viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="${judul}">${PANAH}<rect x="0" y="${Y(-Df)}" width="${W}" height="${H - Y(-Df)}" fill="var(--lain)" opacity=".45"/>`;
    for (const a of [1, -1]) {
      const sp = g.spiral.map(q => [a * q[0], q[1]]), E = [a * B / 2, 0], G = [a * g.xg, 0], A = [0, g.H_baji];
      s += `<path d="${jalur([E, ...sp, E])}Z" fill="var(--s1)" opacity=".22"/>`;                  // zona geser radial
      s += `<path d="${jalur([E, sp[sp.length - 1], G])}Z" fill="var(--s3)" opacity=".25"/>`;       // zona pasif
      s += `<path d="${jalur([...sp, G])}" fill="none" stroke="var(--bad)" stroke-width="2.5"/>`;
      s += `<path d="${jalur([sp[sp.length - 1], E, A])}" fill="none" stroke="var(--ink)" stroke-width="1"/>`;
      if (Df > 0 && Math.abs(g.xMuka) < xm) s += `<path d="${jalur([G, [a * g.xMuka, -Df]])}" fill="none" stroke="var(--bad)" stroke-dasharray="4 4"/>`;
    }
    s += `<path d="${jalur([[-B / 2, 0], [0, g.H_baji], [B / 2, 0]])}Z" fill="var(--s4)" opacity=".4"/>`;
    s += `<line x1="0" y1="${Y(-Df)}" x2="${W}" y2="${Y(-Df)}" stroke="var(--ink)" stroke-width="1.5"/><line x1="0" y1="${Y(0)}" x2="${W}" y2="${Y(0)}" stroke="var(--ink)" stroke-dasharray="2 6" opacity=".5"/>`;
    s += `<rect x="${X(-B / 2)}" y="${Y(-Math.max(Math.min(Df, 0.5), 0.3))}" width="${B * k}" height="${Math.max(Math.min(Df, 0.5), 0.3) * k}" fill="var(--beton)" stroke="var(--ink)"/>`;
    s += `<text x="${X(-B / 8)}" y="${Y(g.H_baji * 0.45)}" text-anchor="middle">I</text><text x="${X(B / 2 + g.r1 * 0.2)}" y="${Y(g.D * 0.55)}" text-anchor="middle">II</text><text x="${X(g.xg - (g.xg - B / 2) * 0.28)}" y="${Y(g.D * 0.2)}" text-anchor="middle">III</text>`;
    s += garisDim(X(0), Y(0), X(0), Y(g.D), `D = ${f(g.D)} m`, X(0) - 8, Y(g.D * 1.12) + 4, "end");
    s += garisDim(X(B / 2), Y(g.D * 1.08), X(g.xg), Y(g.D * 1.08), `L = ${f(g.L)} m`, X((B / 2 + g.xg) / 2), Y(g.D * 1.08) - 5);
    return `<h3>${judul}</h3>${s}</svg>`;
  }

  function tampilGambar() {
    let isi = kartu("Penampang", penampang());
    const phi = p.phi;
    let r = "";
    if (phi !== undefined) r += runtuh(`Terdrainase, φ′ = ${f(phi, 1)}° — mekanisme Prandtl (dipakai Meyerhof, Hansen, Vesic)`, phi, 45 + phi / 2);
    if (phi > 0) r += runtuh(`Terdrainase — mekanisme Terzaghi (baji bersudut φ′)`, phi, phi);
    if (p.su !== undefined) r += runtuh("Tak terdrainase, φ = 0 — mekanisme Prandtl", 0, 45);
    isi += kartu("Bidang runtuh teoretis", r + `<p class="catatan">I: baji di bawah telapak · II: geser radial (spiral logaritmik) · III: zona pasif. Gambar untuk fondasi menerus dengan beban sentris (Das 2017, Gbr. 2.1); garis putus-putus hanya perpanjangan sampai muka tanah.</p>`);
    $("#t-gambar").innerHTML = isi;
  }

  /* ---------- Grafik garis dengan tooltip ---------- */
  function grafik(wadah, o) {
    const W = 760, H = 320, m = { l: 62, r: 20, t: 14, b: 42 };
    const semua = o.seri.flatMap(s => s.titik), xs = semua.map(a => a[0]), ys = semua.map(a => a[1]).concat((o.acuan || []).map(a => a.y || 0));
    const bagus = (v) => { const e = 10 ** Math.floor(Math.log10(v || 1)); return [1, 2, 2.5, 5, 10].map(a => a * e).find(a => a >= v); };
    const x0 = o.x0 !== undefined ? o.x0 : Math.min(...xs), x1 = Math.max(...xs, ...(o.tegak || []).map(a => a.x)), y1max = Math.max(...ys) * 1.05 || 1;
    const dy = bagus(y1max / 5), y1 = Math.ceil(y1max / dy) * dy, dx = bagus((x1 - x0) / 7);
    const X = v => m.l + (v - x0) / (x1 - x0 || 1) * (W - m.l - m.r);
    const Y = v => o.balik ? m.t + v / y1 * (H - m.t - m.b) : H - m.b - v / y1 * (H - m.t - m.b);
    const des = v => f(v, v % 1 ? (Math.abs(v * 10 % 1) > 1e-6 ? 2 : 1) : 0);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.judul}">`;
    for (let v = 0; v <= y1 + 1e-9; v += dy) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end" style="fill:var(--muted)">${des(v)}</text>`;
    for (let v = Math.ceil(x0 / dx) * dx; v <= x1 + 1e-9; v += dx) s += `<text x="${X(v)}" y="${H - m.b + 16}" text-anchor="middle" style="fill:var(--muted)">${des(+v.toFixed(6))}</text>`;
    s += `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle">${o.x}</text><text transform="translate(14,${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${o.y}</text>`;
    for (const a of o.acuan || []) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(a.y)}" y2="${Y(a.y)}" stroke="var(--bad)" stroke-dasharray="6 4"/><text x="${W - m.r}" y="${Y(a.y) - 5}" text-anchor="end" style="fill:var(--bad)">${a.teks}</text>`;
    for (const a of o.tegak || []) s += `<line y1="${m.t}" y2="${H - m.b}" x1="${X(a.x)}" x2="${X(a.x)}" stroke="var(--muted)" stroke-dasharray="3 4"/><text x="${X(a.x) + 4}" y="${H - m.b - 6}" style="fill:var(--muted)">${a.teks}</text>`;
    for (const sr of o.seri) s += `<polyline fill="none" stroke="${sr.warna}" stroke-width="2" points="${sr.titik.map(a => `${X(a[0]).toFixed(1)},${Y(a[1]).toFixed(1)}`).join(" ")}"/>`;
    s += `<line class="silang" y1="${m.t}" y2="${H - m.b}" stroke="var(--muted)" visibility="hidden"/></svg>`;
    wadah.innerHTML = (o.seri.length > 1 ? `<div class="legenda">${o.seri.map(sr => `<span><i style="background:${sr.warna}"></i>${sr.nama}</span>`).join("")}</div>` : "") + `<div class="grafik">${s}<div class="tip"></div></div>`;
    const svg = wadah.querySelector("svg"), tip = wadah.querySelector(".tip"), silang = svg.querySelector(".silang");
    svg.addEventListener("pointermove", e => {
      const kt = svg.getBoundingClientRect(), px = (e.clientX - kt.left) / kt.width * W;
      const xv = x0 + (px - m.l) / (W - m.l - m.r) * (x1 - x0);
      let dekat = null;
      for (const a of semua) if (dekat === null || Math.abs(a[0] - xv) < Math.abs(dekat - xv)) dekat = a[0];
      const nilai = o.seri.map(sr => {
        const T = sr.titik;
        if (dekat < T[0][0] - 1e-9 || dekat > T[T.length - 1][0] + 1e-9) return null;
        let i = T.findIndex(a => a[0] >= dekat - 1e-9);
        const b = T[Math.max(i, 0)], a = T[Math.max(i - 1, 0)];
        const y = b[0] === a[0] ? b[1] : a[1] + (dekat - a[0]) / (b[0] - a[0]) * (b[1] - a[1]);
        return `<div><i style="display:inline-block;width:8px;height:8px;background:${sr.warna}"></i> ${sr.nama}: <b>${f(y, 1)}</b></div>`;
      }).filter(Boolean);
      silang.setAttribute("x1", X(dekat)); silang.setAttribute("x2", X(dekat)); silang.setAttribute("visibility", "visible");
      tip.innerHTML = `<div>${o.x}: <b>${f(dekat, o.nx === undefined ? 2 : o.nx)}</b></div>${nilai.join("")}`;
      tip.style.display = "block";
      const kiri = X(dekat) / W * kt.width;
      tip.style.left = (kiri > kt.width * 0.6 ? kiri - tip.offsetWidth - 10 : kiri + 10) + "px";
      tip.style.top = "10px";
    });
    svg.addEventListener("pointerleave", () => { tip.style.display = "none"; silang.setAttribute("visibility", "hidden"); });
  }

  function tampilLebar() {
    const B0 = p.B, dari = Math.max(0.5, Math.round(B0 * 0.5 * 4) / 4), sampai = Math.ceil(B0 * 2.5 * 4) / 4;
    const langkah = Math.max(0.25, Math.round((sampai - dari) / 16 * 4) / 4);
    const daftar = [];
    for (let B = dari; B <= sampai + 1e-9; B += langkah) daftar.push(+B.toFixed(3));
    if (!daftar.includes(B0)) daftar.push(B0);
    daftar.sort((a, b) => a - b);
    const baris = Mesin.studiLebar(hasil.map(x => x.d), daftar);
    const lulus = baris.find(b => b.kuat && b.turun);
    $("#t-lebar").innerHTML = kartu("Pengaruh lebar B (L/B dan Df tetap)",
      `<p>${lulus ? `Lebar terkecil dalam rentang ini yang memenuhi daya dukung dan penurunan: <b>B = ${f(lulus.B)} m</b>.` : "<b>Tidak ada lebar dalam rentang ini yang memenuhi daya dukung sekaligus penurunan.</b> Pertimbangkan Df lain, perbaikan tanah, rakit, atau fondasi dalam."}</p>
      <h3>Tekanan (kPa)</h3><div id="g-q"></div><h3>Penurunan total (mm)</h3><div id="g-s"></div>` +
      tabel(["B (m)", "q kerja (kPa)", "q izin kekuatan (kPa)", "penurunan (mm)", "daya dukung", "penurunan"], baris.map(b => [f(b.B), f(b.q, 1), f(b.qa, 1), b.s === null ? "–" : f(b.s, 1), status(b.kuat ? "OK" : "-"), b.s === null ? "–" : status(b.turun ? "OK" : "-")])) +
      (p.gamma_telapak ? `<p class="catatan">Pada studi ini V ditambah berat telapak + urugan (${f(p.gamma_telapak, 0)} kN/m³ × luas × Df) untuk setiap B, sehingga q pada B = ${f(B0)} m lebih besar daripada di Ringkasan. Kosongkan γ telapak bila V sudah mencakupnya.</p>` : ""));
    if (baris.length < 2) return;
    grafik($("#g-q"), { judul: "q terhadap B", x: "B (m)", y: "kPa", seri: [{ nama: "q kerja", warna: "var(--s2)", titik: baris.map(b => [b.B, b.q]) }, { nama: "q izin kekuatan", warna: "var(--s1)", titik: baris.map(b => [b.B, b.qa]) }] });
    if (baris[0].s !== null) grafik($("#g-s"), { judul: "penurunan terhadap B", x: "B (m)", y: "mm", seri: [{ nama: "penurunan total", warna: "var(--s1)", titik: baris.map(b => [b.B, b.s]) }], acuan: p.s_izin_mm ? [{ y: p.s_izin_mm, teks: `izin ${p.s_izin_mm} mm` }] : [] });
  }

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

  function tandaiUsang() {
    const usang = femR && (!hasil || sidik(hasil.map(x => x.d)) !== femKunci);
    $("#fem-usang").innerHTML = usang ? '<div class="peringatan">⚠ Data sudah berubah. Hasil FEM di bawah milik data sebelumnya; jalankan ulang.</div>' : "";
  }

  function selesaiPekerja() {
    if (pekerja) pekerja.terminate();
    pekerja = null;
    $("#fem-jalan").disabled = $("#fem-uji").disabled = false;
    $("#fem-henti").disabled = true;
    $("#fem-maju").innerHTML = "";
  }

  function jalankan(jenis) {
    if (jenis !== "uji" && !hasil) return;
    const kasus = jenis === "uji" ? null : hasil.map(x => x.d);
    const opsi = { tingkat: $("#fem-jaring").value, psi: $("#fem-psi").value === "phi" ? null : 0 };
    const mulai = Date.now();
    $("#fem-jalan").disabled = $("#fem-uji").disabled = true;
    $("#fem-henti").disabled = false;
    let tahap = "menyiapkan", bagian = 0;
    const tulis = () => { $("#fem-maju").innerHTML = `<progress max="1" value="${bagian}"></progress> ${tahap} · ${Math.round((Date.now() - mulai) / 1000)} detik`; };
    tulis();
    const jam = setInterval(() => { if (pekerja) tulis(); else clearInterval(jam); }, 1000);
    const terima = m => {
      if (m.maju) { tahap = m.maju[0]; bagian = m.maju[1] || 0; tulis(); return; }
      if (m.salah) $("#fem-hasil").innerHTML = `<div class="salah">FEM gagal: ${esc(m.salah)}</div>`;
      else if (m.uji) tampilUji(m.uji);
      else { femR = m.hasil; femKunci = sidik(kasus); femR.analisisKasus = kasus; tampilFem(); }
      selesaiPekerja(); clearInterval(jam); tandaiUsang();
    };
    try {
      pekerja = buatPekerja();
      pekerja.onmessage = e => terima(e.data);
      pekerja.onerror = e => terima({ salah: e.message || "pekerja latar berhenti" });
      pekerja.postMessage({ jenis, kasus, opsi });
    } catch (e) {          // peramban menolak pekerja latar: hitung di halaman
      setTimeout(() => {
        try { terima(jenis === "uji" ? { uji: Fem.verifikasi() } : { hasil: Fem.analisis(kasus, opsi) }); }
        catch (err) { terima({ salah: err.message }); }
      }, 50);
    }
  }

  function tampilUji(u) {
    $("#fem-uji-hasil").innerHTML = kartu("Uji solver terhadap solusi eksak (jaring bawaan uji)",
      tabel(["Kasus", "Eksak", "FEM", "Selisih"], u.map(([n, e, v]) => [n, f(e, 3), f(v, 3), `${f(Math.round((v / e - 1) * 1000) / 10 || 0, 1)} %`])) +
      '<p class="catatan">Nc lingkaran kasar 6,05 dari Eason & Shield (1960), dikutip dari sumber sekunder.</p>');
  }

  const WARNA = ["#0d0d9e", "#1537d6", "#0a6ff0", "#00a7e8", "#00cdb4", "#1fd86b", "#63e02c", "#b7e612", "#f4d90a", "#ffa800", "#ff6a00", "#e81c00"];

  function potong(poli, ambang, atas) {
    const hasilPoli = [];
    for (let i = 0; i < poli.length; i++) {
      const a = poli[i], b = poli[(i + 1) % poli.length];
      const da = atas ? a[2] - ambang : ambang - a[2], db = atas ? b[2] - ambang : ambang - b[2];
      if (da >= 0) hasilPoli.push(a);
      if (da * db < 0) { const s = da / (da - db); hasilPoli.push([a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1]), ambang]); }
    }
    return hasilPoli;
  }

  /* gambar penampang penuh (dicerminkan) dengan pita kontur */
  function kanvas(cv, R, o) {
    const geo = R.geo, xm = Math.min(geo.W, o.lebar || Math.max(1.1 * geo.H, 6 * geo.a)), zm = Math.min(geo.H, o.dalam || geo.H);
    const W = 1200, kiri = 62, kanan = o.nilai ? 150 : 20, atas = 46, bawah = 42;
    const k = (W - kiri - kanan) / (2 * xm), tinggi = zm * k + atas + bawah;
    cv.width = W; cv.height = Math.round(Math.max(tinggi, o.nilai ? 380 : 0));
    const c = cv.getContext("2d"), X = x => kiri + (x + xm) * k, Y = y => atas - y * k;
    c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height);
    c.save(); c.beginPath(); c.rect(X(-xm), Y(0), 2 * xm * k, zm * k); c.clip();
    let maks = 0;
    if (o.nilai) {
      const dalamBingkai = [];
      R.gambar.X.forEach((q, n) => { if (q[0] <= xm && -q[1] <= zm) dalamBingkai.push(o.nilai[n]); });
      dalamBingkai.sort((a, b) => a - b);
      /* o.persentil: puncak di tepi telapak (singularitas) tidak boleh menghabiskan skala warna */
      maks = dalamBingkai[Math.floor((dalamBingkai.length - 1) * (o.persentil || 1))] || 1;
      const nb = WARNA.length;
      for (const sisi of [1, -1]) for (const tr of R.gambar.tri) {
        const poli = tr.map(n => [R.gambar.X[n][0] * sisi, R.gambar.X[n][1], o.nilai[n]]);
        if (poli.every(q => Math.abs(q[0]) > xm) || poli.every(q => -q[1] > zm)) continue;
        const lo = Math.min(...poli.map(q => q[2])), hi = Math.max(...poli.map(q => q[2]));
        const i0 = Math.max(0, Math.min(nb - 1, Math.floor(lo / maks * nb))), i1 = Math.max(0, Math.min(nb - 1, Math.floor(hi / maks * nb)));
        for (let i = i0; i <= i1; i++) {
          let pl = poli;
          if (i > i0) pl = potong(pl, maks * i / nb, true);
          if (i < i1) pl = potong(pl, maks * (i + 1) / nb, false);
          if (pl.length < 3) continue;
          c.beginPath(); pl.forEach((q, j) => c[j ? "lineTo" : "moveTo"](X(q[0]), Y(q[1]))); c.closePath();
          c.fillStyle = c.strokeStyle = WARNA[i]; c.lineWidth = 0.8; c.fill(); c.stroke();
        }
      }
    }
    if (o.jaring) {
      c.strokeStyle = "#3a4654"; c.lineWidth = 0.8;
      for (const sisi of [1, -1]) for (const tr of R.gambar.elemen) {
        c.beginPath(); tr.forEach((n, j) => c[j ? "lineTo" : "moveTo"](X(R.gambar.sudut[n][0] * sisi), Y(R.gambar.sudut[n][1]))); c.closePath(); c.stroke();
      }
    }
    if (o.prandtl !== undefined) {
      const g = Mesin.bidang(2 * geo.a, 0, o.prandtl, 45 + o.prandtl / 2);
      c.strokeStyle = "#fff"; c.lineWidth = 2; c.setLineDash([8, 6]);
      for (const sisi of [1, -1]) {
        c.beginPath();
        g.spiral.concat([[g.xg, 0]]).forEach((q, j) => c[j ? "lineTo" : "moveTo"](X(sisi * q[0]), Y(-q[1])));
        c.stroke();
      }
      c.setLineDash([]);
    }
    c.restore();
    c.strokeStyle = "#111"; c.lineWidth = 1.2; c.strokeRect(X(-xm), Y(0), 2 * xm * k, zm * k);
    c.fillStyle = "#8d96a0"; c.fillRect(X(-geo.a), Y(0) - 14, 2 * geo.a * k, 14); c.strokeRect(X(-geo.a), Y(0) - 14, 2 * geo.a * k, 14);
    c.fillStyle = "#111"; c.font = "600 19px system-ui,sans-serif"; c.textAlign = "left"; c.fillText(o.judul, kiri, 22);
    c.font = "15px system-ui,sans-serif"; c.textAlign = "center";
    const langkah = [0.5, 1, 2, 2.5, 5, 10, 20, 50].find(v => 2 * xm / v <= 12);
    for (let x = Math.ceil(-xm / langkah) * langkah; x <= xm + 1e-9; x += langkah) c.fillText(f(x, x % 1 ? 1 : 0), X(x), Y(-zm) + 18);
    c.textAlign = "right";
    for (let z = 0; z <= zm + 1e-9; z += langkah) c.fillText(f(z, z % 1 ? 1 : 0), kiri - 7, Y(-z) + 5);
    c.textAlign = "center"; c.fillText("jarak dari sumbu (m) — kedalaman di bawah dasar fondasi (m)", (X(-xm) + X(xm)) / 2, Y(-zm) + 36);
    if (o.nilai) {
      const x = W - kanan + 22, h = Math.min(24, (cv.height - atas - 30) / WARNA.length);
      c.textAlign = "left"; c.fillText(o.satuan, x, atas - 8);
      for (let i = 0; i < WARNA.length; i++) { c.fillStyle = WARNA[WARNA.length - 1 - i]; c.fillRect(x, atas + i * h, 22, h); }
      c.fillStyle = "#111";
      for (let i = 0; i <= WARNA.length; i += 2) c.fillText(f(maks * (1 - i / WARNA.length), maks < 2 ? 3 : maks < 20 ? 2 : 1), x + 28, atas + i * h + 5);
    }
    return maks;
  }

  const NAMA_FEM = { elastik: "elastik linear", tt: "tak terdrainase (Tresca)", tr: "terdrainase (Mohr-Coulomb)", kons: "konsolidasi oedometrik" };

  function tampilFem() {
    const R = femR, iq = R.iq, kasus = R.analisisKasus;
    const h = kasus.map(d => Mesin.hitung(d));
    const mm = k => R[k] && R[k].s[iq] !== null && R[k].s[iq] !== undefined ? R[k].s[iq] * 1000 : null;
    const sel = (a, b) => a === null || !b ? "–" : `${f((a / b - 1) * 100, 1)} %`;
    /* q ult analitik pada kondisi model: sentris, tanpa faktor kedalaman dan inklinasi */
    const setara = {};
    for (const d of kasus) {
      const e = { ...d, beban: { V: d.beban.V }, stabilitas: {} }, rin = {};
      delete e.metode;
      Mesin.dayaDukung(e, rin);
      const u = rin.umum;
      setara[d.analisis] = ["meyerhof", "hansen", "vesic"].filter(m => rin[m]).map(m => [m, u.c * rin[m].nc * rin[m].sc + u.q * rin[m].nq * rin[m].sq + 0.5 * u.g * u.B1 * rin[m].ng * rin[m].sg]);
    }
    const baris = [];
    for (const [k, an, lbl] of [["tt", "tak_terdrainase", "q ult tak terdrainase"], ["tr", "terdrainase", "q ult terdrainase"]])
      if (R[k]) for (const [m, v] of setara[an]) baris.push([`${lbl}, ${m} (kPa)`, f(v, 0), f(R[k].qult, 0) + (R[k].datar ? "" : " (belum mendatar)"), sel(R[k].qult, v)]);
    const si = h[0].penurunan_mm && h[0].penurunan_mm.segera_elastik;
    const sc = h[0].penurunan_mm && h[0].penurunan_mm.konsolidasi;
    baris.push(["S segera elastik (mm)", f(si, 1), f(mm("elastik"), 1), sel(mm("elastik"), si)]);
    if (R.tt) baris.push(["S segera dengan pelelehan, Tresca (mm)", f(si, 1), f(mm("tt"), 1), sel(mm("tt"), si)]);
    if (R.tr) baris.push([`S terdrainase, ψ = ${f(R.psi, 0)}°, Es tetap (mm)`, "–", f(mm("tr"), 1), "–"]);
    if (R.kons) baris.push(["S akhir: konsolidasi oedometrik (mm)", f(h[0].penurunan_total_mm, 1) + " (total)", f(mm("kons"), 1), sel(mm("kons"), h[0].penurunan_total_mm)]);

    let isi = R.tt && R.tt.qult < 3 * R.qKerja || R.tr && R.tr.qult < 3 * R.qKerja
      ? `<div class="peringatan">⚠ q ult FEM kurang dari 3 × q kerja (${f(R.qKerja, 1)} kPa) pada kondisi model (tanpa faktor kedalaman).</div>` : "";
    isi += kartu("Perbandingan analitik dan FEM", `<p class="catatan">${R.ne} elemen, ${R.nn} titik · ${R.geo.aks ? `sumbu simetri, jari-jari setara a = ${f(R.geo.a, 3)} m` : `regangan bidang, setengah lebar ${f(R.geo.a, 3)} m`} · model ${f(R.geo.W, 1)} × ${f(R.geo.H, 1)} m · penurunan dibaca pada q = ${f(R.qKerja, 1)} kPa. q ult analitik di tabel ini sengaja tanpa eksentrisitas, inklinasi, dan faktor kedalaman (sama dengan model). Tanda "–" pada FEM berarti q kerja tidak tercapai.</p>` + tabel(["Besaran", "Analitik", "FEM", "Selisih"], baris));
    const arti = [];
    if (R.tt) arti.push(`q ult tak terdrainase FEM ${f(R.tt.qult, 0)} kPa adalah ${f(R.tt.qult / R.qKerja, 2)} × q kerja. Nilai analitik yang lebih tinggi di Ringkasan berasal dari faktor kedalaman, yang mengandalkan kekuatan tanah di atas dasar fondasi.`);
    if (R.tr && setara.terdrainase && R.tr.qult > 1.15 * Math.max(...setara.terdrainase.map(x => x[1]))) arti.push("q ult terdrainase FEM jauh di atas rumus analitik (antara lain karena dilatansi dan bentuk bundar). Jangan dipakai untuk menaikkan q izin.");
    if (R.tt && mm("tt") !== null && si && mm("tt") > 1.2 * si) arti.push("Penurunan segera naik bila pelelehan tanah diperhitungkan: rumus elastik meremehkannya ketika q kerja sudah dekat q ult.");
    arti.push("Selisih beberapa persen antar tingkat jaring itu wajar; ulangi dengan jaring lebih halus sebelum mengutip angka.");
    isi += kartu("Cara membaca selisihnya", `<ul>${arti.map(a => `<li>${a}</li>`).join("")}</ul>`);
    isi += kartu("Kurva beban – penurunan", '<div id="g-kurva"></div>');
    const ada = ["elastik", "tt", "tr", "kons"].filter(k => R[k]);
    isi += kartu("Kontur perpindahan total |u|", `<div class="baris tak-cetak"><select id="k-an" aria-label="analisis">${ada.map(k => `<option value="${k}" ${k === (R.kons ? "kons" : "elastik") ? "selected" : ""}>${NAMA_FEM[k]}</option>`).join("")}</select><select id="k-q" aria-label="beban">${R.qNilai.map((q, i) => `<option value="${i}" ${i === iq ? "selected" : ""}>q = ${f(q, 1)} kPa</option>`).join("")}</select></div><canvas id="k-u"></canvas><p id="k-ket" class="catatan"></p>`);
    let mek = "";
    for (const k of ["tt", "tr"]) if (R[k]) mek += `<canvas id="k-g-${k}"></canvas>`;
    if (mek) isi += kartu("Mekanisme runtuh (regangan geser inkremental saat runtuh)", mek + '<p class="catatan">Garis putus-putus putih: bidang runtuh Prandtl untuk fondasi lajur selebar 2a. Skala warna dipotong pada persentil ke-95 agar puncak di tepi telapak tidak menutupi pola.</p>');
    isi += kartu("Jaring elemen hingga", '<canvas id="k-mesh"></canvas>');
    $("#fem-hasil").innerHTML = isi;

    const warna = { elastik: "var(--s1)", tt: "var(--s2)", tr: "var(--s3)", kons: "var(--s4)" };
    const batas = Math.max(...R.qNilai) * 3.2;
    grafik($("#g-kurva"), {
      judul: "beban terhadap penurunan", x: "q (kPa)", y: "penurunan (mm)", balik: true, x0: R.elastik.q0, nx: 1,
      seri: ada.map(k => k === "elastik"
        ? { nama: NAMA_FEM[k], warna: warna[k], titik: [[R.elastik.q0, 0], [Math.max(...R.qNilai), (Math.max(...R.qNilai) - R.elastik.q0) / R.elastik.k * 1000]] }
        : { nama: NAMA_FEM[k], warna: warna[k], titik: R[k].kurva.filter(a => a[1] <= batas).map(a => [a[1], a[0] * 1000]) })
        .map(s => ({ ...s, titik: potongKurva(s.titik, sc ? Math.max(1.6 * (h[0].penurunan_total_mm || 0), 150) : 150) })),
      tegak: [{ x: R.qKerja, teks: "q kerja" }],
    });
    const gambarU = () => {
      const k = $("#k-an").value, i = +$("#k-q").value, u = R[k].u[i];
      if (!u) { $("#k-u").width = 0; $("#k-ket").textContent = "Beban ini tidak tercapai pada analisis tersebut (runtuh lebih dulu)."; return; }
      const nilai = R.gambar.X.map((_, n) => Math.hypot(u[2 * n], u[2 * n + 1]) * 1000);
      const maks = kanvas($("#k-u"), R, { nilai, judul: `|u| — ${NAMA_FEM[k]}, q = ${f(R.qNilai[i], 1)} kPa`, satuan: "mm" });
      $("#k-ket").textContent = `Penurunan telapak ${f(R[k].s[i] * 1000, 1)} mm; skala warna sampai ${f(maks, 1)} mm.`;
    };
    $("#k-an").onchange = $("#k-q").onchange = gambarU;
    gambarU();
    for (const k of ["tt", "tr"]) if (R[k]) {
      const phi = k === "tt" ? 0 : kasus.find(d => d.analisis === "terdrainase").tanah.phi;
      const g = Mesin.bidang(2 * R.geo.a, 0, phi, 45 + phi / 2);
      kanvas($("#k-g-" + k), R, { nilai: R[k].gamma, judul: `Regangan geser saat runtuh — ${NAMA_FEM[k]}`, satuan: "γ maks", persentil: 0.95,
        lebar: Math.max(3 * R.geo.a, 1.15 * g.xg), dalam: Math.max(2.5 * R.geo.a, 1.45 * g.D), prandtl: phi });
    }
    kanvas($("#k-mesh"), R, { jaring: true, judul: `Jaring: ${R.ne} segitiga 15 titik` });
  }

  function potongKurva(T, ymaks) {
    const i = T.findIndex(a => a[1] > ymaks);
    if (i <= 0) return T;
    const a = T[i - 1], b = T[i], s = (ymaks - a[1]) / (b[1] - a[1]);
    return T.slice(0, i).concat([[a[0] + s * (b[0] - a[0]), ymaks]]);
  }

  /* ---------- Sumber ---------- */
  function tampilSumber() {
    $("#t-sumber").innerHTML = kartu("Cakupan dan batasan", `<ul>
      <li>Dihitung: Terzaghi, Meyerhof, Hansen, Vesic; eksentrisitas (luas efektif), beban miring, muka air; penurunan elastik dan konsolidasi; geser dan guling; FEM 2D sebagai pembanding.</li>
      <li>Tidak ada di aplikasi ini: tanah berlapis (Meyerhof-Hanna), gempa, likuifaksi, stabilitas lereng global, angkat/apung, konsolidasi terhadap waktu, fondasi tiang.</li>
      <li>FK daya dukung minimum 3 (SNI 8460:2017, 9.2.3.1). q izin akhir = nilai terkecil dari kekuatan dan batas penurunan.</li>
      <li>Alat bantu hitung: parameter tanah, asumsi, dan hasil tetap harus diperiksa oleh ahli geoteknik yang bertanggung jawab.</li></ul>`) +
      kartu("Sumber rumus (halaman PDF, dalam kurung halaman cetak)", tabel(["Isi", "Sumber", "Halaman"], SUMBER.map(r => [`<div style="text-align:left">${esc(r[0])}</div>`, esc(r[1]), esc(r[2])])));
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

  function pasang(q) {
    p = q;
    if (!p.konsolidasi) p.konsolidasi = [];
    if (!p.profil) p.profil = [];
    femR = null; $("#fem-hasil").innerHTML = "";
    formulir(); hitung();
  }

  /* ---------- Mulai ---------- */
  $("#tabs").innerHTML = TAB.map(([k, n], i) => `<button role="tab" aria-selected="${!i}" data-tab="${k}">${n}</button>`).join("");
  $("#tabs").addEventListener("click", e => {
    const k = e.target.dataset.tab;
    if (!k) return;
    document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === k));
    document.querySelectorAll("section.tab").forEach(s => s.classList.toggle("aktif", s.id === "t-" + k));
  });
  $("#masukan").addEventListener("input", diubah);
  $("#masukan").addEventListener("click", e => {
    const d = e.target.dataset;
    if (d.tambah === "konsolidasi") {
      const akhir = p.konsolidasi[p.konsolidasi.length - 1];
      p.konsolidasi.push(akhir ? { ...akhir, z_atas: (akhir.z_atas || 0) + (akhir.tebal || 0) } : { z_atas: 0, tebal: 5, e0: 1, Cc: 0.3, Cr: 0.05, sigma_c: 100 });
    } else if (d.tambah === "profil") p.profil.push({ nama: "Lapisan", z_bawah: (p.profil.length ? p.profil[p.profil.length - 1].z_bawah : 0) + 3, jenis: "lain" });
    else if (d.hapus) p[d.hapus].splice(+d.i, 1);
    else return;
    formulir(); hitung();
  });
  $("#b-contoh").onclick = () => pasang(salin(CONTOH));
  $("#b-simpan").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ aplikasi: KUNCI, p }, null, 2)], { type: "application/json" }));
    a.download = "data-fondasi.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#b-muat").onchange = async e => {
    const berkas = e.target.files[0];
    if (!berkas) return;
    try { pasang(bacaData(JSON.parse(await berkas.text()))); }
    catch (err) { $("#galat").innerHTML = `<div class="salah">Gagal memuat ${esc(berkas.name)}: ${esc(err.message)}</div>`; }
    e.target.value = "";
  };
  $("#b-cetak").onclick = () => window.print();
  $("#fem-jalan").onclick = () => jalankan("analisis");
  $("#fem-uji").onclick = () => jalankan("uji");
  $("#fem-henti").onclick = selesaiPekerja;

  try { const s = JSON.parse(localStorage.getItem(KUNCI)); if (s && s.B) p = s; } catch (e) { /* abaikan */ }
  if (!p.konsolidasi) p.konsolidasi = [];
  if (!p.profil) p.profil = [];
  tampilSumber(); formulir(); hitung();
})();
