# daya-dukung-fondasi-dangkal

Aplikasi web hitung daya dukung dan penurunan fondasi dangkal (Terzaghi, Meyerhof, Hansen, Vesic,
elemen hingga) terhadap SNI 8460:2017.

**Buka aplikasi:** https://hndrasaputra.github.io/daya-dukung-fondasi-dangkal/
(aktif setelah GitHub Pages dinyalakan). Bisa juga unduh `index.html` lalu buka di peramban;
tidak perlu memasang apa pun, tidak perlu internet, dan data isian tidak dikirim ke mana pun.

## Yang dihitung
- Daya dukung Terzaghi, Meyerhof, Hansen, Vesic (eksentrisitas, beban miring, muka air)
- Penurunan elastik dan konsolidasi, q izin menurut batas penurunan
- Geser dan guling
- Gambar penampang, bidang runtuh, dan studi lebar B
- Elemen hingga 2D (segitiga 15 titik; Tresca, Mohr-Coulomb, oedometrik) sebagai pembanding
- Langkah hitungan dengan rumus, dan cetak ke PDF

## Cara pakai
1. Isi data di panel kiri. Hasil analitik berubah langsung.
2. Tab **Elemen hingga** → **Jalankan FEM**. Pakai jaring halus sebelum mengutip angka.
3. **Simpan data** menyimpan isian ke berkas `.json`; **Muat data** membukanya lagi.
4. **Cetak / PDF** untuk laporan.

## Batasan
Tidak mencakup tanah berlapis, gempa, likuifaksi, stabilitas lereng global, angkat/apung,
konsolidasi terhadap waktu, dan fondasi tiang. Ini alat bantu; parameter dan hasil tetap harus
diperiksa oleh ahli geoteknik yang bertanggung jawab.

## Membangun ulang `index.html`
Sumber ada di `src/`.

```bash
mkdir -p vendor/katex
npm pack katex@0.16.47 --pack-destination vendor
tar -xzf vendor/katex-0.16.47.tgz -C vendor/katex
python3 build.py
```

Rumus ditampilkan dengan [KaTeX](https://katex.org) (lisensi MIT, lihat `LISENSI-KaTeX.txt`).
