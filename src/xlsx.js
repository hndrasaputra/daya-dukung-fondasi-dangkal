"use strict";
/* Baca dan tulis .xlsx tanpa pustaka luar. Format lembar isian sama dengan skrip Python
   (excel_data.py), jadi satu berkas bisa dipakai di keduanya. */
const Xlsx = (() => {
  const enk = new TextEncoder(), dek = new TextDecoder();
  const ada = x => x !== undefined && x !== null && x !== "";

  /* ---------- ZIP ---------- */
  const CRC = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  function crc32(b) {
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  const le = (n, ...v) => { const b = new Uint8Array(n * v.length); v.forEach((x, i) => { for (let j = 0; j < n; j++) b[i * n + j] = (x >>> (8 * j)) & 255; }); return b; };
  function gabung(arr) {
    const out = new Uint8Array(arr.reduce((s, a) => s + a.length, 0));
    let o = 0;
    for (const a of arr) { out.set(a, o); o += a.length; }
    return out;
  }
  function zip(berkas) {
    const lokal = [], pusat = [];
    let offset = 0;
    for (const [nama, teks] of berkas) {
      const n = enk.encode(nama), d = enk.encode(teks), c = crc32(d);
      const kepala = gabung([le(4, 0x04034b50), le(2, 20, 0x0800, 0, 0, 0x21), le(4, c, d.length, d.length), le(2, n.length, 0), n]);
      pusat.push(gabung([le(4, 0x02014b50), le(2, 20, 20, 0x0800, 0, 0, 0x21), le(4, c, d.length, d.length), le(2, n.length, 0, 0, 0, 0), le(4, 0, offset), n]));
      lokal.push(kepala, d);
      offset += kepala.length + d.length;
    }
    const cd = gabung(pusat);
    return gabung([...lokal, cd, le(4, 0x06054b50), le(2, 0, 0, berkas.length, berkas.length), le(4, cd.length, offset), le(2, 0)]);
  }

  async function bukaZip(buf) {
    const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let e = b.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("bukan berkas .xlsx (mungkin .xls lama: simpan ulang sebagai .xlsx)");
    const jml = v.getUint16(e + 10, true), isi = new Map();
    let p = v.getUint32(e + 16, true);
    for (let i = 0; i < jml; i++) {
      const metode = v.getUint16(p + 10, true), ukuran = v.getUint32(p + 20, true), asli = v.getUint32(p + 24, true);
      const nn = v.getUint16(p + 28, true), ne = v.getUint16(p + 30, true), nk = v.getUint16(p + 32, true), lok = v.getUint32(p + 42, true);
      const nama = dek.decode(b.subarray(p + 46, p + 46 + nn));
      const mulai = lok + 30 + v.getUint16(lok + 26, true) + v.getUint16(lok + 28, true);
      isi.set(nama, { metode, data: b.subarray(mulai, mulai + ukuran), asli });
      p += 46 + nn + ne + nk;
    }
    return async nama => {
      const x = isi.get(nama);
      if (!x) return null;
      if (x.asli > 3e7) throw new Error("berkas terlalu besar");
      if (x.metode === 0) return dek.decode(x.data);
      if (x.metode !== 8) throw new Error("metode kompresi tidak didukung");
      if (typeof DecompressionStream === "undefined") throw new Error("peramban terlalu lama untuk membuka .xlsx: perbarui Chrome/Edge/Firefox/Safari");
      const aliran = new Blob([x.data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return dek.decode(new Uint8Array(await new Response(aliran).arrayBuffer()));
    };
  }

  /* ---------- XML ---------- */
  const lepas = s => s.replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, (m, k) =>
    k === "amp" ? "&" : k === "lt" ? "<" : k === "gt" ? ">" : k === "quot" ? '"' : k === "apos" ? "'"
      : String.fromCodePoint(k[1] === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10)));
  function xml(teks) {
    const akar = { t: "", a: {}, anak: [], isi: "" }, tumpuk = [akar];
    const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
    const lokal = n => n.slice(n.indexOf(":") + 1);
    let m;
    while ((m = re.exec(teks))) {
      const atas = tumpuk[tumpuk.length - 1];
      if (m[1] !== undefined) atas.isi += m[1];
      else if (m[2]) tumpuk.pop();
      else if (m[3]) {
        const el = { t: lokal(m[3]), a: {}, anak: [], isi: "" };
        for (const x of m[4].matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) el.a[x[1]] = lepas(x[2] !== undefined ? x[2] : x[3]);
        atas.anak.push(el);
        if (!m[5]) tumpuk.push(el);
      } else if (m[6] !== undefined) atas.isi += lepas(m[6]);
    }
    return akar;
  }
  const cari = (el, t, out = []) => { for (const a of el.anak) { if (a.t === t) out.push(a); else cari(a, t, out); } return out; };
  const teksKaya = el => cari({ anak: el.anak.filter(a => a.t !== "rPh") }, "t").map(x => x.isi).join("");

  function alamat(ref) {
    const m = /^([A-Z]+)(\d+)$/.exec(ref);
    let k = 0;
    for (const c of m[1]) k = k * 26 + c.charCodeAt(0) - 64;
    return [+m[2] - 1, k - 1];
  }
  const huruf = k => { let s = ""; for (k++; k; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + (k - 1) % 26) + s; return s; };

  /* Kembalikan {namaLembar: [[sel...]...]} */
  async function baca(buf) {
    const ambil = await bukaZip(buf);
    const wb = await ambil("xl/workbook.xml"), rel = await ambil("xl/_rels/workbook.xml.rels");
    if (!wb || !rel) throw new Error("bukan workbook Excel");
    const target = {};
    for (const r of cari(xml(rel), "Relationship")) target[r.a.Id] = r.a.Target.startsWith("/") ? r.a.Target.slice(1) : "xl/" + r.a.Target;
    const ss = await ambil("xl/sharedStrings.xml");
    const bagi = ss ? cari(xml(ss), "si").map(teksKaya) : [];
    const out = {};
    for (const sh of cari(xml(wb), "sheet")) {
      const id = sh.a["r:id"] || Object.entries(sh.a).find(([k]) => k.endsWith(":id"))[1];
      const isi = await ambil(target[id]);
      const baris = [];
      if (isi) {
        let br = 0;
        for (const row of cari(xml(isi), "row")) {
          const r = row.a.r ? +row.a.r - 1 : br;
          br = r + 1;
          if (r > 20000) throw new Error(`lembar ${sh.a.name}: terlalu banyak baris`);
          let kl = 0;
          for (const c of row.anak.filter(x => x.t === "c")) {
            const k = c.a.r ? alamat(c.a.r)[1] : kl;
            kl = k + 1;
            const v = c.anak.find(x => x.t === "v"), tipe = c.a.t;
            let nilai = null;
            if (tipe === "inlineStr") { const is = c.anak.find(x => x.t === "is"); nilai = is ? teksKaya(is) : null; }
            else if (v) nilai = tipe === "s" ? bagi[+v.isi] : tipe === "str" ? v.isi : tipe === "b" ? v.isi === "1" : tipe === "e" ? null : Number(v.isi);
            if (nilai !== null && nilai !== "") { while (baris.length <= r) baris.push([]); baris[r][k] = nilai; }
          }
        }
      }
      out[sh.a.name] = baris;
    }
    return out;
  }

  const aman = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  /* lembar: [{nama, baris: [[..]], lebar: [..], isian: [kolom 0..], kepala: true}] -> Uint8Array */
  function tulis(lembar) {
    const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const sheet = l => {
      const isian = new Set(l.isian || []);
      const baris = l.baris.map((b, i) => {
        const n = Math.max(b.length, i && isian.size ? Math.max(...isian) + 1 : 0);
        let s = "";
        for (let k = 0; k < n; k++) {
          const v = b[k], gaya = i === 0 ? 1 : isian.has(k) ? 2 : 0, ref = huruf(k) + (i + 1);
          if (!ada(v) || (typeof v === "number" && !isFinite(v))) { if (gaya) s += `<c r="${ref}" s="${gaya}"/>`; }
          else if (typeof v === "number") s += `<c r="${ref}" s="${gaya}"><v>${v}</v></c>`;
          else s += `<c r="${ref}" s="${gaya}" t="inlineStr"><is><t xml:space="preserve">${aman(v)}</t></is></c>`;
        }
        return `<row r="${i + 1}">${s}</row>`;
      }).join("");
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>`
        + (l.lebar ? `<cols>${l.lebar.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` : "")
        + `<sheetData>${baris}</sheetData></worksheet>`;
    };
    const font = x => `<font>${x}<sz val="10"/><name val="Arial"/></font>`;
    const gaya = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${NS}"><fonts count="3">${font("")}${font("<b/>")}${font('<color rgb="FF0000FF"/>')}</fonts>`
      + `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF99"/><bgColor indexed="64"/></patternFill></fill></fills>`
      + `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
      + `<cellXfs count="3">${[[0, 0], [1, 0], [2, 2]].map(([f, i]) => `<xf numFmtId="0" fontId="${f}" fillId="${i}" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`).join("")}</cellXfs>`
      + `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const xmlk = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const berkas = [
      ["[Content_Types].xml", `${xmlk}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${lembar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
      ["_rels/.rels", `${xmlk}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", `${xmlk}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${lembar.map((l, i) => `<sheet name="${aman(l.nama.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
      ["xl/_rels/workbook.xml.rels", `${xmlk}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${lembar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${lembar.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
      ["xl/styles.xml", gaya],
      ...lembar.map((l, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(l)]),
    ];
    return zip(berkas);
  }

  /* ---------- Template isian ---------- */
  const DATA = [["judul", "Judul laporan", "-", ""], ["bentuk", "Bentuk (menerus/persegi/lingkaran/rakit)", "-", "ya"],
    ["B", "Lebar B", "m", "ya"], ["L", "Panjang L", "m", ""], ["Df", "Kedalaman dasar Df", "m", "ya"],
    ["V", "Beban vertikal layan V", "kN", "ya"], ["H", "Beban horizontal H", "kN", ""], ["MB", "Momen arah B", "kNm", ""], ["ML", "Momen arah L", "kNm", ""],
    ["c", "Kohesi efektif c'", "kPa", ""], ["phi", "Sudut geser efektif phi'", "derajat", ""], ["su", "Kuat geser tak terdrainase su", "kPa", ""],
    ["gamma", "Berat isi di atas muka air", "kN/m3", ""], ["gamma_sat", "Berat isi jenuh", "kN/m3", ""], ["muka_air", "Kedalaman muka air tanah", "m", ""],
    ["Es", "Modulus elastisitas Es", "kPa", ""], ["nu", "Angka Poisson", "-", ""], ["Ip", "Faktor pengaruh Ip", "-", ""],
    ["s_izin_mm", "Penurunan izin", "mm", ""], ["FK", "Faktor keamanan (min. 3)", "-", ""], ["zi", "Kedalaman penyelidikan", "m", ""],
    ["gamma_telapak", "Berat isi rata-rata telapak+urugan (studi lebar)", "kN/m3", ""],
    ["ca", "Adhesi dasar tak terdrainase (kosong = su)", "kPa", ""], ["delta", "Sudut geser dasar terdrainase (kosong = phi')", "derajat", ""],
    ["q_laporan", "q izin saran laporan penyelidikan tanah (pembanding)", "kPa", ""],
    ["eta_H", "SPT: efisiensi energi palu (kosong = 60)", "%", ""], ["d_bor", "SPT: diameter lubang bor (kosong = 73)", "mm", ""],
    ["Nk", "CPT: faktor konus untuk su (kosong = 18)", "-", ""], ["alpha_Es", "SPT pasir: alpha pada Es = alpha pa N60 (5 / 10 / 15)", "-", ""],
    ["agregasi", "Antar titik uji: terlemah / rata-rata", "-", ""], ["pilih", "Antara SPT dan CPT: terkecil / spt / cpt / rata-rata", "-", ""],
    ["phi_spt", "Korelasi phi dari SPT: peck / schmertmann / hatanaka", "-", ""],
    ["metode", "Aplikasi web: metode dipakai (kosong = terkecil)", "-", ""], ["lereng_beta", "Aplikasi web: sudut lereng (menerus)", "derajat", ""],
    ["beda_mm", "Aplikasi web: beda penurunan", "mm", ""], ["jarak_kolom_m", "Aplikasi web: jarak kolom", "m", ""]];
  const TEKS = new Set(["judul", "bentuk", "agregasi", "pilih", "phi_spt", "metode"]);
  const KONS = ["z_atas", "tebal", "e0", "Cc", "Cr", "sigma_c"];
  const LAB = ["titik", "z", "w", "Gs", "gamma_b", "gamma_k", "c", "phi", "lolos200"];
  const isiBaris = (rows, n, lebar) => {
    const r = rows.map(x => x.slice());
    while (r.length < n) r.push(new Array(lebar).fill(null));
    return r;
  };

  /* p: isian aplikasi -> daftar lembar isian */
  function lembarIsian(p, sumberRumus = []) {
    const nilai = k => k === "zi" ? p.zi_penyelidikan : p[k];
    const lapisan = [];
    let z = 0;
    for (const l of p.profil || []) { lapisan.push([l.nama, z, l.z_bawah, l.jenis]); z = l.z_bawah; }
    const tabelUji = (nama, kepala, rows, kosong, lebar) => ({ nama, baris: [kepala, ...isiBaris(rows, Math.max(kosong, rows.length + 10), kepala.length)], lebar, isian: kepala.map((_, i) => i) });
    return [
      { nama: "Petunjuk", lebar: [100], baris: [["Cara memakai"], ...[
        "1. Isi hanya sel kuning (lembar Data, Lapisan, Konsolidasi, SPT, Sondir, Lab). Angka biru = isian.",
        "2. Tulis asal tiap nilai di kolom Sumber (laporan lab, bor, asumsi + buku dan halaman).",
        "3. Simpan, lalu unggah di aplikasi web (tombol Unggah Excel) atau lampirkan di chat.",
        "Tanpa data laboratorium: kosongkan c, phi, su, gamma, Es di lembar Data, lalu isi SPT dan/atau Sondir.",
        "Nilai yang diisi di lembar Data selalu dipakai. Contoh di lembar Lab hanya dipakai bila kedalamannya di zona pengaruh (Df - 0,5B sampai Df + 2B).",
        "Jenis pada lembar Lapisan: pasir, lanau, atau lempung.",
        "Kedalaman Lapisan diukur dari muka tanah; Konsolidasi (z_atas) dari dasar fondasi.",
        "Beban = beban layan (tidak terfaktor). Momen dianggap bekerja di dasar fondasi."].map(t => [t])] },
      { nama: "Data", lebar: [15, 52, 16, 10, 7, 70], isian: [2, 5], baris: [["Kunci", "Parameter", "Nilai", "Satuan", "Wajib", "Sumber / keterangan"],
        ...DATA.map(([k, lbl, sat, w]) => [k, lbl, ada(nilai(k)) ? nilai(k) : null, sat, w, (p.sumber || {})[k] || null])] },
      { nama: "Lapisan", lebar: [28, 16, 16, 16], isian: [0, 1, 2, 3], baris: [["Nama lapisan", "z atas (m)", "z bawah (m)", "Jenis"], ...isiBaris(lapisan, 8, 4)] },
      { nama: "Konsolidasi", lebar: [28, 16, 16, 16, 16, 24], isian: [0, 1, 2, 3, 4, 5], baris: [["z atas (m, dari dasar)", "tebal (m)", "e0", "Cc", "Cr", "sigma prakonsolidasi (kPa)"],
        ...isiBaris((p.konsolidasi || []).map(l => KONS.map(k => ada(l[k]) ? l[k] : null)), 8, 6)] },
      tabelUji("SPT", ["Titik", "Kedalaman (m)", "N1", "N2", "N3", "N (kosong = N2+N3)", "Deskripsi tanah"],
        (p.spt || []).map(r => [r.titik, r.z, r.N1, r.N2, r.N3, ada(r.N2) && ada(r.N3) && r.N2 + r.N3 === r.N ? null : r.N, r.jenis]), 90, [12, 16, 8, 8, 8, 22, 34]),
      tabelUji("Sondir", ["Titik", "Kedalaman (m)", "qc (kg/cm2)", "fs (kg/cm2)"], (p.sondir || []).map(r => [r.titik, r.z, r.qc, r.fs]), 300, [12, 16, 16, 16]),
      tabelUji("Lab", ["Titik", "Kedalaman (m)", "kadar air (%)", "Gs", "gamma basah (g/cm3)", "gamma kering (g/cm3)", "c (kg/cm2)", "phi (derajat)", "lolos no. 200 (%)"],
        (p.lab || []).map(r => LAB.map(k => ada(r[k]) ? r[k] : null)), 20, [12, 16, 14, 8, 20, 20, 12, 14, 18]),
      { nama: "Referensi", lebar: [80, 55, 28], baris: [["Dipakai untuk", "Sumber", "Halaman"], ...sumberRumus] },
    ];
  }

  function angka(x, ket) {
    if (!ada(x)) return undefined;
    const n = typeof x === "number" ? x : Number(String(x).trim().replace(",", "."));
    if (!isFinite(n)) throw new Error(`${ket}: "${x}" bukan angka`);
    return n;
  }
  const berisi = r => r && r.some(ada);
  const bersih = o => Object.fromEntries(Object.entries(o).filter(([, v]) => ada(v)));

  /* hasil baca() -> isian aplikasi */
  function keIsian(wb) {
    if (!wb.Data) throw new Error('lembar "Data" tidak ada: pakai template dari tombol Unduh template');
    const p = { sumber: {}, konsolidasi: [], profil: [], spt: [], sondir: [], lab: [] };
    const kenal = new Set(DATA.map(d => d[0]));
    wb.Data.slice(1).forEach((r, i) => {
      if (!r || !kenal.has(r[0])) return;
      const k = r[0];
      if (ada(r[2])) p[k === "zi" ? "zi_penyelidikan" : k] = TEKS.has(k) ? String(r[2]).trim() : angka(r[2], `lembar Data baris ${i + 2} (${k})`);
      if (ada(r[5])) p.sumber[k] = String(r[5]);
    });
    if (p.bentuk) p.bentuk = p.bentuk.toLowerCase();
    const baris = nama => (wb[nama] || []).map((r, i) => [i + 1, r]).slice(1).filter(([, r]) => berisi(r));
    for (const [i, r] of baris("Lapisan")) {
      const z = angka(r[2], `lembar Lapisan baris ${i}`);
      if (z === undefined) throw new Error(`lembar Lapisan baris ${i}: z bawah wajib`);
      const nama = String(r[0] || "Lapisan"), teks = String(r[3] || nama).toLowerCase();
      const jenis = ["urugan", "lempung", "lanau", "pasir"].find(j => teks.startsWith(j)) || (/^clay/.test(teks) ? "lempung" : /^silt/.test(teks) ? "lanau"
        : /^(kerikil|sand|gravel)/.test(teks) ? "pasir" : /urug|timbun|fill/.test(teks) ? "urugan" : "lain");
      p.profil.push({ nama, z_bawah: z, jenis });
    }
    p.profil.sort((a, b) => a.z_bawah - b.z_bawah);
    for (const [i, r] of baris("Konsolidasi"))
      p.konsolidasi.push(bersih(Object.fromEntries(KONS.map((k, j) => [k, angka(r[j], `lembar Konsolidasi baris ${i}`)]))));
    for (const [i, r] of baris("SPT")) {
      const ket = `lembar SPT baris ${i}`;
      const [z, N1, N2, N3, Nisi] = [1, 2, 3, 4, 5].map(j => angka(r[j], ket));
      const N = Nisi !== undefined ? Nisi : N2 !== undefined && N3 !== undefined ? N2 + N3 : undefined;
      if (!ada(r[0]) || z === undefined || N === undefined) throw new Error(`${ket}: titik, kedalaman, dan N (atau N2 dan N3) wajib`);
      p.spt.push(bersih({ titik: String(r[0]), z, N1, N2, N3, N, jenis: ada(r[6]) ? String(r[6]) : "" }));
    }
    for (const [i, r] of baris("Sondir")) {
      const ket = `lembar Sondir baris ${i}`, z = angka(r[1], ket), qc = angka(r[2], ket), fs = angka(r[3], ket);
      if (!ada(r[0]) || z === undefined || qc === undefined) throw new Error(`${ket}: titik, kedalaman, dan qc wajib`);
      p.sondir.push({ titik: String(r[0]), z, qc, fs: fs || 0 });
    }
    for (const [i, r] of baris("Lab")) {
      const o = { titik: ada(r[0]) ? String(r[0]) : "" };
      LAB.slice(1).forEach((k, j) => { o[k] = angka(r[j + 1], `lembar Lab baris ${i}`); });
      if (o.z === undefined) throw new Error(`lembar Lab baris ${i}: kedalaman wajib`);
      p.lab.push(bersih(o));
    }
    return p;
  }

  return { tulis, baca, lembarIsian, keIsian, DATA };
})();
if (typeof module !== "undefined") module.exports = Xlsx;
