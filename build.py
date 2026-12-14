"""Gabungkan sumber menjadi satu berkas index.html yang jalan tanpa internet."""
import base64, json, pathlib, re
A = pathlib.Path(__file__).resolve().parent
K = A / "vendor/katex/package/dist"
baca = lambda p: (A / p).read_text(encoding="utf-8")

css = (K / "katex.min.css").read_text()
def fon(m):
    b = base64.b64encode((K / "fonts" / (m.group(1) + ".woff2")).read_bytes()).decode()
    return f'src:url(data:font/woff2;base64,{b}) format("woff2")'
css, n = re.subn(r'src:url\(fonts/([\w-]+)\.woff2\) format\("woff2"\)[^;}]*', fon, css)
assert n >= 20, n

ui = baca("src/ui.js").replace("/*SUMBER*/[]", json.dumps(json.loads(baca("src/sumber.json")), ensure_ascii=False))
bagian = {"/*KATEX_CSS*/": css, "/*KATEX_JS*/": (K / "katex.min.js").read_text(),
          "/*MESIN*/": baca("src/mesin.js"), "/*KORELASI*/": baca("src/korelasi.js"),
          "/*XLSX*/": baca("src/xlsx.js"), "/*GRAFIK*/": baca("src/grafik.js"), "/*FEM*/": baca("src/fem.js"), "/*UI*/": ui}
html = baca("src/halaman.html")
for tanda, isi in bagian.items():
    assert html.count(tanda) == 1 and "</script" not in isi.lower(), tanda
    html = html.replace(tanda, isi)

(A / "index.html").write_text(html, encoding="utf-8")
print("index.html", round(len(html.encode()) / 1024), "KB")
