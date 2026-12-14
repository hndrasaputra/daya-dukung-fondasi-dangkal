"use strict";
/* Grafik yang sama dengan gambar di laporan. Semua fungsi menerima data biasa dan sebuah
   wadah elemen; tidak membaca keadaan aplikasi. */
const Gambar = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const f = (x, n = 2) => x === null || x === undefined || !isFinite(x) ? "–"
    : x.toLocaleString("id-ID", { minimumFractionDigits: n, maximumFractionDigits: n });
  const bagus = v => { const e = 10 ** Math.floor(Math.log10(v || 1)); return [1, 2, 2.5, 5, 10].map(a => a * e).find(a => a >= v * 0.999); };
  const des = v => f(v, Math.abs(v - Math.round(v)) < 1e-9 ? 0 : Math.abs(v * 10 - Math.round(v * 10)) < 1e-9 ? 1 : 2);
  const WARNA_SERI = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)", "var(--s6)"];
  const TITIK = ["M0,-4 a4,4 0 1 0 .01,0z", "M-3.5,-3.5h7v7h-7z", "M0,-4.5L4.5,3.5H-4.5z", "M0,-5L5,0L0,5L-5,0z", "M0,4.5L4.5,-3.5H-4.5z", "M-1.5,-4.5h3v3h3v3h-3v3h-3v-3h-3v-3h3z"];
  const legenda = seri => seri.length > 1 ? `<div class="legenda">${seri.map(s => `<span><i style="${s.putus ? `background:repeating-linear-gradient(90deg,${s.warna} 0 5px,transparent 5px 8px)` : `background:${s.warna}`}"></i>${s.nama}</span>`).join("")}</div>` : "";

  function tooltip(wadah, svg, isi) {
    const tip = wadah.querySelector(".tip");
    svg.addEventListener("pointermove", e => {
      const kt = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      const teks = isi((e.clientX - kt.left) / kt.width * vb.width, (e.clientY - kt.top) / kt.height * vb.height, e);
      if (!teks) { tip.style.display = "none"; return; }
      tip.innerHTML = teks; tip.style.display = "block";
      const kiri = e.clientX - kt.left;
      tip.style.left = Math.max(0, kiri > kt.width * 0.55 ? kiri - tip.offsetWidth - 12 : kiri + 12) + "px";
      tip.style.top = Math.max(0, e.clientY - kt.top - 10) + "px";
    });
    svg.addEventListener("pointerleave", () => { tip.style.display = "none"; });
  }

  /* layar ponsel: viewBox dipersempit agar teks grafik tetap terbaca */
  const sempit = () => typeof innerWidth === "number" && innerWidth <= 600;

  /* Grafik XY umum.
     o: {judul, x, y, seri:[{nama,warna,titik:[[x,y]],putus,tanda,tanpaGaris}], acuan:[{y,teks,warna}],
         tegak:[{x,teks,warna}], titik:[{x,y,teks,bentuk,dx,dy}], pita:{y0,y1,teks}, balik, x0, x1, y1, W, H, nx, atasX} */
  function xy(wadah, o) {
    const W = sempit() ? 400 : o.W || 760, H = o.H || 320, m = { l: 62, r: 20, t: o.atasX ? 42 : 14, b: o.atasX ? 14 : 42 };
    const semua = o.seri.flatMap(s => s.titik);
    const xs = semua.map(a => a[0]).concat((o.tegak || []).map(a => a.x), (o.titik || []).map(a => a.x));
    const ys = semua.map(a => a[1]).concat((o.acuan || []).map(a => a.y), (o.titik || []).map(a => a.y));
    const x0 = o.x0 !== undefined ? o.x0 : Math.min(...xs), xmaks = o.x1 !== undefined ? o.x1 : Math.max(...xs);
    const ymaks = o.y1 !== undefined ? o.y1 : Math.max(...ys) * 1.05 || 1;
    const dy = bagus(ymaks / Math.max(3, Math.round(H / 65))), y1 = o.y1 !== undefined ? o.y1 : Math.ceil(ymaks / dy) * dy;
    const dx = bagus((xmaks - x0) / Math.max(3, Math.round(W / 110))), x1 = o.x1 !== undefined ? o.x1 : (o.bulatX ? Math.ceil(xmaks / dx) * dx : xmaks);
    const X = v => m.l + (v - x0) / (x1 - x0 || 1) * (W - m.l - m.r);
    const Y = v => o.balik ? m.t + v / y1 * (H - m.t - m.b) : H - m.b - v / y1 * (H - m.t - m.b);
    const id = "k" + Math.random().toString(36).slice(2, 9);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.judul)}"><defs><clipPath id="${id}"><rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></clipPath></defs>`;
    if (o.pita) s += `<rect x="${m.l}" width="${W - m.l - m.r}" y="${Math.min(Y(o.pita.y0), Y(o.pita.y1))}" height="${Math.abs(Y(o.pita.y1) - Y(o.pita.y0))}" fill="var(--pita)"/>`;
    for (let v = 0; v <= y1 + 1e-9; v += dy) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end" style="fill:var(--muted)">${des(+v.toFixed(8))}</text>`;
    for (let v = Math.ceil(x0 / dx - 1e-9) * dx; v <= x1 + 1e-9; v += dx) s += `<line y1="${m.t}" y2="${H - m.b}" x1="${X(v)}" x2="${X(v)}" stroke="var(--line)" opacity=".5"/><text x="${X(v)}" y="${o.atasX ? m.t - 7 : H - m.b + 16}" text-anchor="middle" style="fill:var(--muted)">${des(+v.toFixed(8))}</text>`;
    s += `<text x="${(m.l + W - m.r) / 2}" y="${o.atasX ? 13 : H - 6}" text-anchor="middle">${o.x}</text><text transform="translate(14,${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${o.y}</text>`;
    for (const a of o.acuan || []) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(a.y)}" y2="${Y(a.y)}" stroke="${a.warna || "var(--bad)"}" stroke-width="1.3" stroke-dasharray="${a.utuh ? "" : "6 4"}"/><text x="${a.kiri ? m.l + 6 : W - m.r - 2}" y="${Y(a.y) - 5}" text-anchor="${a.kiri ? "start" : "end"}" style="fill:${a.warna || "var(--bad)"}">${a.teks}</text>`;
    for (const a of o.tegak || []) s += `<line y1="${m.t}" y2="${H - m.b}" x1="${X(a.x)}" x2="${X(a.x)}" stroke="${a.warna || "var(--muted)"}" stroke-dasharray="4 4"/><text x="${X(a.x) + 4}" y="${o.balik ? m.t + 12 : H - m.b - 6}" style="fill:${a.warna || "var(--muted)"}">${a.teks}</text>`;
    s += `<g clip-path="url(#${id})">`;
    o.seri.forEach(sr => {
      if (!sr.tanpaGaris) s += `<polyline fill="none" stroke="${sr.warna}" stroke-width="${sr.tebal || 2}" stroke-dasharray="${sr.putus || ""}" points="${sr.titik.map(a => `${X(a[0]).toFixed(1)},${Y(a[1]).toFixed(1)}`).join(" ")}"/>`;
      if (sr.tanda !== undefined) s += sr.titik.map(a => `<path transform="translate(${X(a[0]).toFixed(1)},${Y(a[1]).toFixed(1)})" d="${TITIK[sr.tanda % 6]}" fill="${sr.warna}"/>`).join("");
    });
    s += "</g>";
    for (const a of o.titik || []) s += `<path transform="translate(${X(a.x)},${Y(a.y)})" d="${TITIK[a.bentuk || 0]}" fill="${a.kosong ? "var(--panel)" : "var(--ink)"}" stroke="var(--ink)" stroke-width="1.3"/>` +
      (a.teks ? `<line x1="${X(a.x)}" y1="${Y(a.y)}" x2="${X(a.x) + (a.dx || 30)}" y2="${Y(a.y) + (a.dy || -20)}" stroke="var(--muted)" stroke-width=".7"/><text x="${X(a.x) + (a.dx || 30) + ((a.dx || 30) < 0 ? -3 : 3)}" y="${Y(a.y) + (a.dy || -20) + 4}" text-anchor="${(a.dx || 30) < 0 ? "end" : "start"}">${a.teks}</text>` : "");
    s += `<line class="silang" y1="${m.t}" y2="${H - m.b}" stroke="var(--muted)" visibility="hidden"/></svg>`;
    wadah.innerHTML = (o.tanpaLegenda ? "" : legenda(o.seri)) + `<div class="grafik">${s}<div class="tip"></div></div>`;
    const svg = wadah.querySelector("svg"), silang = svg.querySelector(".silang");
    if (o.tanpaTip) return;
    tooltip(wadah, svg, px => {
      if (px < m.l || px > W - m.r) { silang.setAttribute("visibility", "hidden"); return null; }
      const xv = x0 + (px - m.l) / (W - m.l - m.r) * (x1 - x0);
      const nilai = o.seri.map(sr => {
        const T = sr.titik;
        for (let i = 1; i < T.length; i++) {
          const a = T[i - 1], b = T[i];
          if (a[0] <= xv && xv <= b[0]) return `<div><i class="kotak" style="background:${sr.warna}"></i> ${sr.nama}: <b>${f(b[0] === a[0] ? b[1] : a[1] + (xv - a[0]) / (b[0] - a[0]) * (b[1] - a[1]), o.ny === undefined ? 1 : o.ny)}</b></div>`;
        }
        return null;
      }).filter(Boolean);
      silang.setAttribute("x1", px); silang.setAttribute("x2", px); silang.setAttribute("visibility", "visible");
      return nilai.length ? `<div>${o.x}: <b>${f(xv, o.nx === undefined ? 2 : o.nx)}</b></div>${nilai.join("")}` : null;
    });
    svg.addEventListener("pointerleave", () => silang.setAttribute("visibility", "hidden"));
  }

  /* Profil kedalaman: N-SPT dan qc per titik, zona pengaruh, dasar fondasi, muka air. */
  function profil(wadah, r) {
    const kelompok = rows => { const o = new Map(); for (const x of rows) { if (!o.has(x.titik)) o.set(x.titik, []); o.get(x.titik).push(x); } for (const v of o.values()) v.sort((a, b) => a.z - b.z); return o; };
    const spt = kelompok(r.spt), cpt = kelompok(r.cpt), [z1, z2] = r.zona;
    const zmaks = Math.ceil(Math.max(...r.spt.concat(r.cpt).map(x => x.z))) + 0.5;
    const panel = [["spt", spt, "N", "N-SPT lapangan (pukulan/30 cm)"], ["cpt", cpt, "qc", "Tahanan konus qc (kg/cm²)"]].filter(p => p[1].size);
    wadah.innerHTML = `<div class="dua">${panel.map(() => "<div></div>").join("")}</div><div class="legenda"><span><i class="kotak" style="background:var(--pita)"></i>zona pengaruh ${f(z1, 1)}–${f(z2, 1)} m</span><span><i style="background:var(--bad)"></i>dasar fondasi</span>${r.mukaAir !== null && r.mukaAir <= zmaks ? '<span><i style="background:var(--air)"></i>muka air tanah</span>' : ""}</div>`;
    wadah.querySelectorAll(".dua>div").forEach((el, i) => {
      const [jenis, data, kunci, judul] = panel[i];
      const nama = [...data.keys()];
      const W = 400, H = 560, m = { l: 48, r: 12, t: 46, b: 10 };
      const vmaks = Math.max(...[...data.values()].flat().map(x => x[kunci]));
      const dx = bagus(vmaks / 5), x1 = Math.ceil(vmaks / dx) * dx;
      const X = v => m.l + v / x1 * (W - m.l - m.r), Y = z => m.t + z / zmaks * (H - m.t - m.b);
      let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${judul}"><rect x="${m.l}" y="${Y(z1)}" width="${W - m.l - m.r}" height="${Y(Math.min(z2, zmaks)) - Y(z1)}" fill="var(--pita)"/>`;
      s += `<text x="${(m.l + W - m.r) / 2}" y="16" text-anchor="middle">${judul}</text>`;
      for (let v = 0; v <= x1 + 1e-9; v += dx) s += `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--line)"/><text x="${X(v)}" y="${m.t - 7}" text-anchor="middle" style="fill:var(--muted)">${des(v)}</text>`;
      const dz = bagus(zmaks / 8);
      for (let z = 0; z <= zmaks + 1e-9; z += dz) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(z)}" y2="${Y(z)}" stroke="var(--line)"/><text x="${m.l - 7}" y="${Y(z) + 4}" text-anchor="end" style="fill:var(--muted)">${des(z)}</text>`;
      s += `<text transform="translate(13,${(m.t + H) / 2}) rotate(-90)" text-anchor="middle">kedalaman dari muka tanah (m)</text>`;
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(r.Df)}" y2="${Y(r.Df)}" stroke="var(--bad)" stroke-width="1.6"/>`;
      if (r.mukaAir !== null && r.mukaAir <= zmaks) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(r.mukaAir)}" y2="${Y(r.mukaAir)}" stroke="var(--air)" stroke-width="1.4" stroke-dasharray="7 4"/>`;
      nama.forEach((n, j) => {
        const rows = data.get(n), w = WARNA_SERI[j % 6];
        s += `<polyline fill="none" stroke="${w}" stroke-width="${jenis === "spt" ? 1.6 : 1.2}" points="${rows.map(x => `${X(x[kunci]).toFixed(1)},${Y(x.z).toFixed(1)}`).join(" ")}"/>`;
        if (jenis === "spt") s += rows.map(x => `<path transform="translate(${X(x[kunci]).toFixed(1)},${Y(x.z).toFixed(1)})" d="${TITIK[j % 6]}" fill="${w}"/>`).join("");
      });
      s += "</svg>";
      el.innerHTML = legenda(nama.map((n, j) => ({ nama: esc(n), warna: WARNA_SERI[j % 6] }))) + `<div class="grafik">${s}<div class="tip"></div></div>`;
      tooltip(el, el.querySelector("svg"), (px, py) => {
        const z = (py - m.t) / (H - m.t - m.b) * zmaks;
        if (z < 0 || z > zmaks) return null;
        const baris = nama.map((n, j) => {
          const d = data.get(n).reduce((a, b) => Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a);
          return Math.abs(d.z - z) < 1.2 ? `<div><i class="kotak" style="background:${WARNA_SERI[j % 6]}"></i> ${esc(n)} (${des(d.z)} m): <b>${des(d[kunci])}</b></div>` : null;
        }).filter(Boolean);
        return baris.length ? baris.join("") : null;
      });
    });
  }

  /* Diagram batang berkelompok. o: {judul, y, label:[..], seri:[{nama,warna,nilai:[..],arsir}], acuan, desimal} */
  function batang(wadah, o) {
    const W = sempit() ? 400 : o.W || 760, H = o.H || 320, m = { l: 62, r: 16, t: 18, b: 34 };
    const semua = o.seri.flatMap(s => s.nilai).filter(v => v !== null && v !== undefined && isFinite(v)).concat((o.acuan || []).map(a => a.y));
    const ymaks = Math.max(...semua) * 1.12 || 1, dy = bagus(ymaks / 5), y1 = Math.ceil(ymaks / dy) * dy;
    const Y = v => H - m.b - v / y1 * (H - m.t - m.b), lk = (W - m.l - m.r) / o.label.length, n = o.seri.length, lb = Math.min(lk * 0.8 / n, 90);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.judul)}">`;
    for (let v = 0; v <= y1 + 1e-9; v += dy) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end" style="fill:var(--muted)">${des(+v.toFixed(8))}</text>`;
    o.label.forEach((l, i) => {
      const tengah = m.l + lk * (i + 0.5);
      s += `<text x="${tengah}" y="${H - m.b + 18}" text-anchor="middle">${esc(l)}</text>`;
      o.seri.forEach((sr, j) => {
        const v = sr.nilai[i], x = tengah + (j - n / 2) * lb + 1;
        if (v === null || v === undefined || !isFinite(v)) return;
        const y = Y(v), w = lb - 2, r = Math.min(4, H - m.b - y);
        s += `<path d="M${x},${H - m.b}V${y + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${H - m.b}z" fill="${sr.warna}"><title>${esc(sr.nama)} — ${esc(l)}: ${f(v, o.desimal || 0)}</title></path>`;
        if (w > 22) s += `<text x="${x + w / 2}" y="${y - 4}" text-anchor="middle" style="font-size:11px">${f(v, o.desimal || 0)}</text>`;
      });
    });
    for (const a of o.acuan || []) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(a.y)}" y2="${Y(a.y)}" stroke="${a.warna}" stroke-width="2" stroke-dasharray="${a.putus || ""}"/>`;
    s += `<text transform="translate(14,${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${o.y}</text></svg>`;
    wadah.innerHTML = `<div class="legenda">${o.seri.map(sr => `<span><i class="kotak" style="background:${sr.warna}"></i>${sr.nama}</span>`).join("")}${(o.acuan || []).map(a => `<span><i style="${a.putus ? `background:repeating-linear-gradient(90deg,${a.warna} 0 5px,transparent 5px 8px)` : `background:${a.warna}`}"></i>${a.teks}</span>`).join("")}</div><div class="grafik">${s}<div class="tip"></div></div>`;
  }

  /* Diagram batang mendatar analitik vs FEM. grup: [{judul,satuan,isi:[{label,nilai,fem}],batas:{y,teks}}] */
  function banding(wadah, grup, legenda = ["analitik", "elemen hingga (FEM)"]) {
    let isi = `<div class="legenda"><span><i class="kotak" style="background:var(--netral)"></i>${legenda[0]}</span><span><i class="kotak" style="background:var(--s1)"></i>${legenda[1]}</span></div>`;
    for (const g of grup) {
      const kecil = sempit(), W = kecil ? 380 : 760, bt = 26, judul = `${g.judul} (${g.satuan})`;
      /* judul panjang dipecah dua baris di layar sempit */
      const baris = [judul];
      if (kecil && judul.length > 48) { const k = judul.lastIndexOf(" ", 48); baris.splice(0, 1, judul.slice(0, k), judul.slice(k + 1)); }
      const ekstra = (baris.length - 1) * 15, m = { l: kecil ? 142 : 190, r: 56, t: (kecil && g.batas ? 40 : 26) + ekstra, b: 6 }, H = m.t + g.isi.length * bt + m.b;
      const maks = Math.max(...g.isi.map(x => x.nilai), g.batas ? g.batas.y : 0) * 1.04 || 1;
      const X = v => m.l + v / maks * (W - m.l - m.r);
      let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(g.judul)}">${baris.map((t, i) => `<text x="0" y="${14 + i * 15}" style="font-weight:600">${esc(t)}</text>`).join("")}`;
      g.isi.forEach((x, i) => {
        const y = m.t + i * bt, w = Math.max(X(x.nilai) - m.l, 1), r = Math.min(4, w);
        s += `<text x="${m.l - 8}" y="${y + 15}" text-anchor="end">${esc(x.label)}</text><path d="M${m.l},${y + 3}h${w - r}q${r},0 ${r},${r}v${18 - 2 * r}q0,${r} ${-r},${r}H${m.l}z" fill="var(--${x.fem ? "s1" : "netral"})"/>`;
      });
      s += `<line x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${H - m.b}" stroke="var(--muted)"/>`;
      if (g.batas) s += `<line x1="${X(g.batas.y)}" x2="${X(g.batas.y)}" y1="${m.t - 4}" y2="${H - m.b}" stroke="var(--bad)" stroke-width="1.6" stroke-dasharray="5 4"/><text x="${kecil ? 0 : W}" y="${kecil ? 30 + ekstra : 14}" text-anchor="${kecil ? "start" : "end"}" style="fill:var(--bad)">garis putus: ${g.batas.teks} = ${f(g.batas.y, g.desimal || 0)}</text>`;
      g.isi.forEach((x, i) => { s += `<text class="halo" x="${X(x.nilai) + 6}" y="${m.t + i * bt + 16}">${f(x.nilai, g.desimal || 0)}</text>`; });
      isi += s + "</svg>";
    }
    wadah.innerHTML = isi;
  }

  /* ---------- Kanvas ---------- */
  const PETA = ["#0d0d9e", "#1537d6", "#0a6ff0", "#00a7e8", "#00cdb4", "#1fd86b", "#63e02c", "#b7e612", "#f4d90a", "#ffa800", "#ff6a00", "#e81c00"];
  const warna = (v, maks) => PETA[Math.max(0, Math.min(PETA.length - 1, Math.floor(v / maks * PETA.length)))];
  function kanvasBaru(wadah, W, H) {
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = Math.round(H);
    wadah.appendChild(cv);
    const c = cv.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height);
    return [cv, c];
  }
  const huruf = (c, ukuran = 15, tebal = "") => { c.font = `${tebal} ${ukuran}px system-ui,sans-serif`; };
  function skala(c, x, y, h, maks, satuan, desimal) {
    const n = PETA.length;
    c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = "#111"; huruf(c, 15); c.fillText(satuan, x, y - 10);
    for (let i = 0; i < n; i++) { c.fillStyle = PETA[n - 1 - i]; c.fillRect(x, y + i * h, 22, h + 0.5); }
    c.fillStyle = "#111";
    const d = desimal !== undefined ? desimal : maks < 2 ? 3 : maks < 20 ? 2 : 1;
    for (let i = 0; i <= n; i += 2) c.fillText(f(maks * (1 - i / n), d), x + 28, y + i * h + 5);
  }
  function panah(c, x1, y1, x2, y2, ujung = 7) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - ujung * Math.cos(a - 0.4), y2 - ujung * Math.sin(a - 0.4));
    c.lineTo(x2 - ujung * Math.cos(a + 0.4), y2 - ujung * Math.sin(a + 0.4)); c.closePath(); c.fill();
  }

  /* Jaring, syarat batas, dan pembebanan (setengah model). */
  function model(wadah, R) {
    const { geo } = R, { a, H, W } = geo;
    const L = 1200, kiri = 70, kanan = 24, atas = 0.3, k = (L - kiri - kanan) / W;
    const tinggiAtas = Math.max(90, atas * H * k * 0.6), Hk = tinggiAtas + H * k + 78;
    wadah.innerHTML = "";
    const [, c] = kanvasBaru(wadah, L, Hk);
    const X = x => kiri + x * k, Y = y => tinggiAtas - y * k;
    c.fillStyle = "#f1e6d0"; c.fillRect(X(0), Y(0), W * k, H * k);
    c.strokeStyle = "#5a5a5a"; c.lineWidth = 0.6;
    for (const t of R.gambar.elemen) {
      c.beginPath(); t.forEach((n, j) => c[j ? "lineTo" : "moveTo"](X(R.gambar.sudut[n][0]), Y(R.gambar.sudut[n][1]))); c.closePath(); c.stroke();
    }
    c.strokeStyle = "#111"; c.lineWidth = 1.2; c.strokeRect(X(0), Y(0), W * k, H * k);
    /* rol kiri-kanan, jepit alas */
    c.fillStyle = "#fff";
    for (let i = 0; i < 16; i++) {
      const y = -H + H * 0.03 + i * (H * 0.94) / 15;
      for (const [x, d] of [[0, -1], [W, 1]]) { c.beginPath(); c.arc(X(x) + d * 7, Y(y), 4, 0, 2 * Math.PI); c.fill(); c.stroke(); }
    }
    for (let i = 0; i <= 40; i++) { const x = X(W * i / 40); c.beginPath(); c.moveTo(x, Y(-H)); c.lineTo(x - 9, Y(-H) + 13); c.stroke(); }
    /* beban merata dan telapak */
    c.strokeStyle = c.fillStyle = "#444"; c.lineWidth = 1.2;
    for (let i = 0; i < 24; i++) { const x = a + 0.03 * W + i * (W - a - 0.04 * W) / 23; panah(c, X(x), Y(0) - 34, X(x), Y(0) - 2); }
    huruf(c, 16); c.textAlign = "center"; c.fillText(`beban merata q₀ = ${f(R.elastik.q0, 0)} kPa (tanah di atas dasar fondasi)`, X((a + W) / 2), Y(0) - 44);
    c.fillStyle = "#2a7de1"; c.fillRect(X(0), Y(0) - 16, a * k, 16); c.strokeRect(X(0), Y(0) - 16, a * k, 16);
    c.strokeStyle = c.fillStyle = "#d9601a"; c.lineWidth = 3; panah(c, X(a / 2), Y(0) - 74, X(a / 2), Y(0) - 18, 12);
    c.textAlign = "left"; c.fillText("telapak kaku", X(a / 2) + 10, Y(0) - 62);
    c.strokeStyle = "#111"; c.lineWidth = 1; c.setLineDash([9, 4, 2, 4]); c.beginPath(); c.moveTo(X(0), Y(0) - 82); c.lineTo(X(0), Y(-H)); c.stroke(); c.setLineDash([]);
    c.fillStyle = "#111"; huruf(c, 15);
    c.save(); c.translate(18, Y(-H / 2)); c.rotate(-Math.PI / 2); c.textAlign = "center"; c.fillText(`${geo.aks ? "sumbu" : "bidang"} simetri — y dari dasar fondasi (m)`, 0, 0); c.restore();
    c.textAlign = "right";
    for (let i = 0; i <= 5; i++) c.fillText(f(-H * i / 5, 1), kiri - 18, Y(-H * i / 5) + 5);
    c.textAlign = "center";
    const dx = bagus(W / 10);
    for (let x = 0; x <= W + 1e-9; x += dx) c.fillText(des(x), X(x), Y(-H) + 34);
    c.fillText(geo.aks ? "jarak radial r (m)" : "x (m)", X(W / 2), Y(-H) + 58);
  }

  function potong(poli, ambang, atas) {
    const out = [];
    for (let i = 0; i < poli.length; i++) {
      const a = poli[i], b = poli[(i + 1) % poli.length];
      const da = atas ? a[2] - ambang : ambang - a[2], db = atas ? b[2] - ambang : ambang - b[2];
      if (da >= 0) out.push(a);
      if (da * db < 0) { const s = da / (da - db); out.push([a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1]), ambang]); }
    }
    return out;
  }
  function pita(c, R, nilai, maks, X, Y, xm, zm, sisiList = [1, -1]) {
    const nb = PETA.length;
    for (const sisi of sisiList) for (const tr of R.gambar.tri) {
      const poli = tr.map(n => [R.gambar.X[n][0] * sisi, R.gambar.X[n][1], nilai[n]]);
      if (poli.every(q => Math.abs(q[0]) > xm) || poli.every(q => -q[1] > zm)) continue;
      const lo = Math.min(poli[0][2], poli[1][2], poli[2][2]), hi = Math.max(poli[0][2], poli[1][2], poli[2][2]);
      const i0 = Math.max(0, Math.min(nb - 1, Math.floor(lo / maks * nb))), i1 = Math.max(0, Math.min(nb - 1, Math.floor(hi / maks * nb)));
      for (let i = i0; i <= i1; i++) {
        let pl = poli;
        if (i > i0) pl = potong(pl, maks * i / nb, true);
        if (i < i1) pl = potong(pl, maks * (i + 1) / nb, false);
        if (pl.length < 3) continue;
        c.beginPath(); pl.forEach((q, j) => c[j ? "lineTo" : "moveTo"](X(q[0]), Y(q[1]))); c.closePath();
        c.fillStyle = c.strokeStyle = PETA[i]; c.lineWidth = 0.8; c.fill(); c.stroke();
      }
    }
  }

  /* Penampang penuh (dicerminkan) dengan pita kontur. o: {judul, nilai, satuan, persentil, lebar, dalam, prandtl} */
  function kontur(wadah, R, o) {
    const geo = R.geo, xm = Math.min(geo.W, o.lebar || Math.max(1.1 * geo.H, 6 * geo.a)), zm = Math.min(geo.H, o.dalam || geo.H);
    const W = 1200, kiri = 62, kanan = 150, atas = 46, bawah = 44;
    const k = (W - kiri - kanan) / (2 * xm), tinggi = zm * k + atas + bawah;
    const [cv, c] = kanvasBaru(wadah, W, Math.max(tinggi, 380));
    const X = x => kiri + (x + xm) * k, Y = y => atas - y * k;
    const dalam = [];
    R.gambar.X.forEach((q, n) => { if (q[0] <= xm && -q[1] <= zm) dalam.push(o.nilai[n]); });
    dalam.sort((a, b) => a - b);
    /* persentil: puncak di tepi telapak (singularitas) tidak boleh menghabiskan skala warna */
    const maks = dalam[Math.floor((dalam.length - 1) * (o.persentil || 1))] || 1;
    c.save(); c.beginPath(); c.rect(X(-xm), Y(0), 2 * xm * k, zm * k); c.clip();
    pita(c, R, o.nilai, maks, X, Y, xm, zm);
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
    c.fillStyle = "#111"; huruf(c, 19, "600"); c.textAlign = "left"; c.fillText(o.judul, kiri, 22);
    huruf(c, 15); c.textAlign = "center";
    const langkah = [0.5, 1, 2, 2.5, 5, 10, 20, 50].find(v => 2 * xm / v <= 12) || 50;
    for (let x = Math.ceil(-xm / langkah) * langkah; x <= xm + 1e-9; x += langkah) c.fillText(f(x, x % 1 ? 1 : 0), X(x), Y(-zm) + 18);
    c.textAlign = "right";
    for (let z = 0; z <= zm + 1e-9; z += langkah) c.fillText(f(z, z % 1 ? 1 : 0), kiri - 7, Y(-z) + 5);
    c.textAlign = "center"; c.fillText("jarak dari sumbu (m) — kedalaman di bawah dasar fondasi (m)", (X(-xm) + X(xm)) / 2, Y(-zm) + 38);
    skala(c, W - kanan + 22, atas, Math.min(24, (cv.height - atas - 30) / PETA.length), maks, o.satuan);
    return maks;
  }

  /* Isobar tambahan tegangan vertikal (kiri) dan profil di bawah pusat (kanan). */
  function isobar(wadah, R, delta21) {
    const { geo } = R, a = geo.a, zm = Math.min(geo.H, 6 * a), xm = 3.2 * a;
    wadah.innerHTML = '<div class="dua"><div><h3>(a) isobar Δσv / q neto (FEM)</h3><div class="kanvas"></div></div><div><h3>(b) di bawah pusat telapak</h3><div class="profil"></div></div></div>';
    const W = 640, kiri = 50, kanan = 16, atas = 26, k = (W - kiri - kanan) / (2 * xm);
    const [, c] = kanvasBaru(wadah.querySelector(".kanvas"), W, atas + zm * k + 44);
    const X = x => kiri + (x + xm) * k, Y = y => atas - y * k;
    const nil = Array.from(R.tegangan.nil, v => Math.max(0, Math.min(1, v)));
    const level = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    const WARNA_ISO = ["#4458d8", "#3a86f0", "#19aee0", "#12c8a8", "#55d565", "#a8dd30", "#e8d020", "#ffa200", "#ff6a00", "#e81c00"];
    c.save(); c.beginPath(); c.rect(X(-xm), Y(0), 2 * xm * k, zm * k); c.clip();
    for (const sisi of [1, -1]) for (const tr of R.gambar.tri) {
      const poli = tr.map(n => [R.gambar.X[n][0] * sisi, R.gambar.X[n][1], nil[n]]);
      if (poli.every(q => Math.abs(q[0]) > xm) || poli.every(q => -q[1] > zm)) continue;
      const lo = Math.min(poli[0][2], poli[1][2], poli[2][2]), hi = Math.max(poli[0][2], poli[1][2], poli[2][2]);
      for (let i = 0; i < level.length; i++) {
        if (hi < level[i]) break;
        const bawah_ = level[i], atas_ = i + 1 < level.length ? level[i + 1] : 2;
        if (lo >= atas_) continue;
        let pl = potong(poli, bawah_, true);
        if (hi > atas_) pl = potong(pl, atas_, false);
        if (pl.length < 3) continue;
        c.beginPath(); pl.forEach((q, j) => c[j ? "lineTo" : "moveTo"](X(q[0]), Y(q[1]))); c.closePath();
        c.fillStyle = c.strokeStyle = WARNA_ISO[i]; c.lineWidth = 0.8; c.fill(); c.stroke();
      }
      for (const v of [0.1, 0.2, 0.3, 0.4]) {
        if (v <= lo || v >= hi) continue;
        const p = [];
        for (let i = 0; i < 3; i++) {
          const q = poli[i], r = poli[(i + 1) % 3];
          if ((q[2] - v) * (r[2] - v) < 0) { const s = (v - q[2]) / (r[2] - q[2]); p.push([q[0] + s * (r[0] - q[0]), q[1] + s * (r[1] - q[1])]); }
        }
        if (p.length === 2) { c.strokeStyle = "#000"; c.lineWidth = 1; c.beginPath(); c.moveTo(X(p[0][0]), Y(p[0][1])); c.lineTo(X(p[1][0]), Y(p[1][1])); c.stroke(); }
      }
    }
    /* label level di sumbu */
    huruf(c, 14, "600"); c.textAlign = "center";
    for (const v of [0.1, 0.2, 0.3, 0.4]) {
      const i = R.tegangan.sumbu.findIndex((p, j) => j && p[0] > 0.3 * a && p[1] <= v);
      if (i <= 0) continue;
      const y = Y(-R.tegangan.sumbu[i][0]);
      c.fillStyle = "#fff"; c.fillRect(X(0) - 14, y - 9, 28, 17); c.fillStyle = "#000"; c.fillText(f(v, 1), X(0), y + 4);
    }
    c.restore();
    c.strokeStyle = "#111"; c.lineWidth = 1; c.strokeRect(X(-xm), Y(0), 2 * xm * k, zm * k);
    c.fillStyle = "#8d96a0"; c.fillRect(X(-a), Y(0) - 11, 2 * a * k, 11); c.strokeRect(X(-a), Y(0) - 11, 2 * a * k, 11);
    c.fillStyle = "#111"; huruf(c, 14);
    const l = bagus(2 * xm / 8);
    for (let x = -Math.floor(xm / l) * l; x <= xm + 1e-9; x += l) c.fillText(des(+x.toFixed(6)), X(x), Y(-zm) + 17);
    c.textAlign = "right";
    for (let z = 0; z <= zm + 1e-9; z += l) c.fillText(des(+z.toFixed(6)), kiri - 6, Y(-z) + 5);
    c.textAlign = "center"; c.fillText("x (m) — kedalaman (m)", X(0), Y(-zm) + 36);
    /* (b): kedalaman di sumbu tegak */
    const zs = R.tegangan.sumbu.map(p => p[0]);
    const boussinesq = zs.map(z => [1 - (1 + (a / z) ** 2) ** -1.5, z]);
    const dua1 = zs.map(z => [delta21(z), z]);
    const fem = R.tegangan.sumbu.map(p => [p[1], p[0]]);
    const seri = [["FEM, telapak kaku", "var(--s1)", "", fem], ["Boussinesq, bundar lentur", "var(--s3)", "7 4", boussinesq], ["sebaran 2:1", "var(--s2)", "9 3 2 3", dua1]];
    const P = { W: 420, H: 440, l: 52, r: 14, t: 40, b: 12 }, x1 = 1.25, zmax = zs[zs.length - 1];
    const PX = v => P.l + v / x1 * (P.W - P.l - P.r), PY = z => P.t + z / zmax * (P.H - P.t - P.b);
    let s = `<svg viewBox="0 0 ${P.W} ${P.H}" role="img" aria-label="tambahan tegangan di bawah pusat">`;
    for (let v = 0; v <= x1 + 1e-9; v += 0.25) s += `<line x1="${PX(v)}" x2="${PX(v)}" y1="${P.t}" y2="${P.H - P.b}" stroke="var(--line)"/><text x="${PX(v)}" y="${P.t - 7}" text-anchor="middle" style="fill:var(--muted)">${des(v)}</text>`;
    const dz = bagus(zmax / 7);
    for (let z = 0; z <= zmax + 1e-9; z += dz) s += `<line x1="${P.l}" x2="${P.W - P.r}" y1="${PY(z)}" y2="${PY(z)}" stroke="var(--line)"/><text x="${P.l - 7}" y="${PY(z) + 4}" text-anchor="end" style="fill:var(--muted)">${des(+z.toFixed(6))}</text>`;
    s += `<text x="${(P.l + P.W) / 2}" y="14" text-anchor="middle">Δσv / q neto</text><text transform="translate(13,${P.H / 2}) rotate(-90)" text-anchor="middle">kedalaman di bawah dasar (m)</text>`;
    for (const [, w, d, T] of seri) s += `<polyline fill="none" stroke="${w}" stroke-width="2" stroke-dasharray="${d}" points="${T.map(q => `${PX(Math.min(q[0], x1)).toFixed(1)},${PY(q[1]).toFixed(1)}`).join(" ")}"/>`;
    const el = wadah.querySelector(".profil");
    el.innerHTML = legenda(seri.map(v => ({ nama: v[0], warna: v[1], putus: v[2] }))) + `<div class="grafik">${s}</svg><div class="tip"></div></div>`;
    tooltip(el, el.querySelector("svg"), (px, py) => {
      const z = (py - P.t) / (P.H - P.t - P.b) * zmax;
      if (z < zs[0] || z > zmax) return null;
      const i = Math.min(zs.length - 1, zs.findIndex(v => v >= z));
      return `<div>kedalaman <b>${f(zs[i], 2)} m</b></div>` + seri.map(([n, w, , T]) => `<div><i class="kotak" style="background:${w}"></i> ${n}: <b>${f(T[i][0], 3)}</b></div>`).join("");
    });
  }

  /* Seperempat model 3D (proyeksi isometri): perpindahan total di dua bidang simetri dan muka. */
  function tigaDimensi(wadah, r) {
    const { X: GX, Y: GY, Z: GZ, u, a, b } = r, s = r.s * 1000, ny = GY.length, nz = GZ.length;
    const xm = 4.5 * a, ym = 4.5 * b, dm = Math.min(-GZ[0], 6 * a), t = 0.3 * a;
    const cari = (v, x) => { let i = 0; while (i < v.length - 2 && v[i + 1] < x) i++; return [i, Math.min(1, Math.max(0, (x - v[i]) / (v[i + 1] - v[i])))]; };
    const mag = new Float64Array(GX.length * ny * nz);
    for (let n = 0; n < mag.length; n++) mag[n] = Math.hypot(u[3 * n], u[3 * n + 1], u[3 * n + 2]) * s;
    const nilai = (x, y, z) => {
      const [i, p] = cari(GX, x), [j, q] = cari(GY, y), [k, w] = cari(GZ, z);
      let v = 0;
      for (let di = 0; di < 2; di++) for (let dj = 0; dj < 2; dj++) for (let dk = 0; dk < 2; dk++)
        v += (di ? p : 1 - p) * (dj ? q : 1 - q) * (dk ? w : 1 - w) * mag[((i + di) * ny + j + dj) * nz + k + dk];
      return v;
    };
    const az = -132 * Math.PI / 180, el = 24 * Math.PI / 180;
    const P = (x, y, z) => [-Math.sin(az) * x + Math.cos(az) * y, Math.sin(el) * Math.cos(az) * x + Math.sin(el) * Math.sin(az) * y - Math.cos(el) * z];
    const sudut = [P(0, 0, t), P(xm, 0, 0), P(0, ym, 0), P(xm, ym, 0), P(xm, 0, -dm), P(0, ym, -dm), P(0, 0, -dm)];
    const x0 = Math.min(...sudut.map(p => p[0])), x1 = Math.max(...sudut.map(p => p[0])), y0 = Math.min(...sudut.map(p => p[1])), y1 = Math.max(...sudut.map(p => p[1]));
    const W = 1200, kiri = 60, kanan = 160, atas = 30, k = (W - kiri - kanan) / (x1 - x0), H = (y1 - y0) * k + atas + 60;
    wadah.innerHTML = "";
    const [, c] = kanvasBaru(wadah, W, H);
    const S = (x, y, z) => { const p = P(x, y, z); return [kiri + (p[0] - x0) * k, atas + (p[1] - y0) * k]; };
    const bagi = (lo, hi, khusus, n) => [...new Set([...Array.from({ length: n + 1 }, (_, i) => lo + (hi - lo) * i / n), khusus])].sort((p, q) => p - q);
    const xs = bagi(0, xm, a, 110), ys = bagi(0, ym, b, 110), zs = bagi(-dm, 0, -dm, 110);
    const sel = (p, q, titik) => {
      for (let i = 0; i < p.length - 1; i++) for (let j = 0; j < q.length - 1; j++) {
        const sdt = [titik(p[i], q[j]), titik(p[i + 1], q[j]), titik(p[i + 1], q[j + 1]), titik(p[i], q[j + 1])];
        const w = warna(nilai(...titik((p[i] + p[i + 1]) / 2, (q[j] + q[j + 1]) / 2)), s);
        c.beginPath(); sdt.forEach((v, m) => c[m ? "lineTo" : "moveTo"](...S(...v))); c.closePath();
        c.fillStyle = c.strokeStyle = w; c.lineWidth = 0.7; c.fill(); c.stroke();
      }
    };
    sel(xs, zs, (x, z) => [x, 0, z]);
    sel(ys, zs, (y, z) => [0, y, z]);
    sel(xs, ys, (x, y) => [x, y, 0]);
    /* garis elemen */
    c.strokeStyle = "rgba(0,0,0,.45)"; c.lineWidth = 0.7;
    const garis = (p, q) => { c.beginPath(); c.moveTo(...S(...p)); c.lineTo(...S(...q)); c.stroke(); };
    const sx = GX.filter((v, i) => i % 2 === 0 && v <= xm), sy = GY.filter((v, i) => i % 2 === 0 && v <= ym), sz = GZ.filter((v, i) => i % 2 === 0 && v >= -dm);
    for (const v of sx) { garis([v, 0, -dm], [v, 0, 0]); garis([v, 0, 0], [v, ym, 0]); }
    for (const v of sy) { garis([0, v, -dm], [0, v, 0]); garis([0, v, 0], [xm, v, 0]); }
    for (const v of sz) { garis([0, 0, v], [xm, 0, v]); garis([0, 0, v], [0, ym, v]); }
    /* blok telapak */
    const blok = (sdt, w) => { c.beginPath(); sdt.forEach((v, m) => c[m ? "lineTo" : "moveTo"](...S(...v))); c.closePath(); c.fillStyle = w; c.fill(); c.strokeStyle = "#111"; c.lineWidth = 1.1; c.stroke(); };
    blok([[0, 0, 0], [a, 0, 0], [a, 0, t], [0, 0, t]], "#7f8c99");
    blok([[0, 0, 0], [0, b, 0], [0, b, t], [0, 0, t]], "#8e9ba8");
    blok([[0, 0, t], [a, 0, t], [a, b, t], [0, b, t]], "#aeb9c4");
    /* sumbu */
    c.fillStyle = "#111"; huruf(c, 15);
    const label = (p, teks, dx, dy) => { const q = S(...p); c.textAlign = "center"; c.fillText(teks, q[0] + dx, q[1] + dy); };
    const tik = bagus(xm / 4);
    for (let v = tik; v <= xm + 1e-9; v += tik) label([v, 0, -dm], des(v), 6, 20);
    for (let v = tik; v <= ym + 1e-9; v += tik) label([0, v, -dm], des(v), -6, 20);
    for (let v = 0; v <= dm + 1e-9; v += bagus(dm / 4)) label([0, ym, -v], des(v ? -v : 0), -22, 5);
    label([xm * 0.6, 0, -dm], "x (m)", 30, 42); label([0, ym * 0.6, -dm], "y (m)", -30, 42); label([0, ym, -dm / 2], "z (m)", -52, -14);
    skala(c, W - kanan + 40, atas + 40, 26, s, "|u| (mm)", 1);
  }

  return { xy, profil, batang, banding, model, kontur, isobar, tigaDimensi, PETA };
})();
