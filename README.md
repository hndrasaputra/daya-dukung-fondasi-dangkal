# daya-dukung-fondasi-dangkal

Aplikasi web hitung daya dukung dan penurunan fondasi dangkal (Terzaghi, Meyerhof, Hansen, Vesic,
elemen hingga) terhadap SNI 8460:2017. Parameter tanah bisa diisi langsung atau diturunkan dari
data SPT dan sondir (CPT).

**Buka aplikasi:** https://hndrasaputra.github.io/daya-dukung-fondasi-dangkal/

Bisa juga unduh `index.html` lalu buka di peramban. Tidak perlu memasang apa pun, tidak perlu
internet, dan data isian tidak dikirim ke mana pun.

![Tampilan aplikasi](docs/aplikasi.png)

## Cara pakai

**Lewat Excel (paling mudah untuk data banyak)**

1. **Unduh template** → isi sel kuning (lembar Data, Lapisan, Konsolidasi, SPT, Sondir, Lab).
2. **Unggah Excel** → hasil langsung dihitung.
3. **Unduh Excel (data + hasil)** → berisi isian, hasil, perbandingan parameter, bidang runtuh,
   studi lebar, penurunan, dan hasil elemen hingga (bila sudah dijalankan). Berkas ini bisa
   diunggah lagi; hanya lembar isian yang dibaca.

**Lewat halaman web**

1. Isi panel kiri. Tabel SPT, sondir, dan lab ada di tab **Data lapangan** (bisa tempel dari Excel).
2. Tab **Semua grafik** → **Jalankan FEM** untuk melengkapi gambar elemen hingga (sekitar 1–3 menit
   pada jaring sedang).
3. **Cetak / PDF** untuk laporan. **Simpan .json** dan **Muat .json** menyimpan isian.

Tombol **Contoh lab** dan **Contoh SPT–sondir** (data fiktif) mengisi aplikasi dengan contoh.

## Grafik dan perbandingan

Semua terkumpul bernomor di tab **Semua grafik**. Gambar di bawah ini dibuat dari data fiktif.

### Perbandingan SPT, sondir, dan laboratorium
![Perbandingan parameter](docs/parameter.png)

### Profil N-SPT dan tahanan konus
![Profil N-SPT dan qc](docs/profil.png)

### Bidang runtuh Terzaghi dan Prandtl / Vesic
![Bidang runtuh](docs/bidang-runtuh.png)

### Analitik dibanding elemen hingga
![Perbandingan analitik dan FEM](docs/banding-fem.png)

### Kurva tekanan – penurunan
![Kurva tekanan penurunan](docs/kurva.png)

### Perpindahan total dan penyebaran tegangan
![Kontur perpindahan](docs/perpindahan.png)
![Isobar tegangan](docs/tegangan.png)

### Model 3D seperempat
![Model 3D](docs/3d.png)

## Yang dihitung

- Daya dukung Terzaghi, Meyerhof, Hansen, Vesic (eksentrisitas, beban miring, muka air)
- Parameter dari SPT dan sondir, dengan perbandingan antar sumber, antar titik uji, dan antar korelasi
- Pembanding empiris Meyerhof (SPT dan sondir) dan penurunan Schmertmann
- Penurunan elastik dan konsolidasi, q izin menurut batas penurunan
- Geser dan guling
- Penampang, bidang runtuh, studi lebar B
- Elemen hingga 2D (segitiga 15 titik; Tresca, Mohr-Coulomb ψ = φ′ dan ψ = 0, oedometrik) dan 3D
  elastik, dengan uji solver terhadap solusi eksak
- Langkah hitungan dengan rumus, dan daftar sumber beserta halamannya

## Batasan

Tidak mencakup tanah berlapis untuk daya dukung, gempa, likuifaksi, stabilitas lereng global,
angkat/apung, konsolidasi terhadap waktu, dan fondasi tiang. Korelasi SPT dan sondir bersifat
perkiraan; uji laboratorium tetap diutamakan. Ini alat bantu: parameter dan hasil harus diperiksa
oleh ahli geoteknik yang bertanggung jawab.

## Membangun ulang `index.html`

Sumber ada di `src/`.

```bash
mkdir -p vendor/katex
npm pack katex@0.16.47 --pack-destination vendor
tar -xzf vendor/katex-0.16.47.tgz -C vendor/katex
python3 build.py
```

Rumus ditampilkan dengan [KaTeX](https://katex.org) (lisensi MIT, lihat `LISENSI-KaTeX.txt`).
