# Config → JSON Converter

Aplikasi web untuk mengubah config YAML yang berisi placeholder environment variable
menjadi JSON (atau `.env`).

```yaml
app:
  name: ${ APP_NAME | IconPay BSI VA Integrator }
  port: ${ APP_PORT | 3000 }
```
menjadi
```json
{ "APP_NAME": "IconPay BSI VA Integrator", "APP_PORT": "3000" }
```

## Menjalankan

Butuh Node.js 18+.

```bash
npm install
npm start          # buka http://localhost:3000
npm test           # jalankan tes parser
```

Port bisa diganti: `PORT=8080 npm start`.

## Deploy ke Netlify

Di Netlify, `public/` disajikan sebagai situs statis, sedangkan `/api/convert`
dijalankan oleh Netlify Function (`netlify/functions/convert.js`). Server Express
(`server.js`) hanya dipakai saat menjalankan di lokal.

> Drag & drop (Netlify Drop) **tidak** mendukung Functions. Pakai salah satu cara di bawah.

### Cara A — lewat GitHub (disarankan)
1. Upload folder ini ke repository GitHub (`node_modules` sudah di-ignore).
2. Di https://app.netlify.com → **Add new project** → **Import an existing project** → pilih repo.
3. Setting build otomatis terbaca dari `netlify.toml` → klik **Deploy**.
4. Setiap `git push` akan otomatis deploy ulang.

### Cara B — lewat Netlify CLI
```bash
npm install -g netlify-cli
netlify login
netlify deploy           # deploy preview (cek dulu)
netlify deploy --prod    # deploy production
```

Tes lokal dengan lingkungan yang sama persis seperti Netlify: `netlify dev`.

## Fitur

- Mengenali `${ VAR | default }`, `${VAR:-default}`, `${VAR:default}`, dan `${VAR}`
- Mengabaikan baris komentar dan komentar di akhir baris (`# ...`)
- Default yang mengandung `:` (mis. `host:4317`) tetap utuh; default kosong jadi `""`
- Output: JSON, `.env`, atau tabel detail (baris, variabel, default, path YAML) → CSV
- Opsi ubah tipe (`"true"` → `true`, `"20"` → `20`)
- Deteksi nama variabel duplikat (pilih nilai pertama / terakhir)
- Upload file, salin ke clipboard, download hasil, convert otomatis saat mengetik

## API

`POST /api/convert`

```json
{ "text": "a: ${ X | 1 }", "options": { "typeCast": false, "duplicate": "first" } }
```

Respons: `{ json, env, entries, stats, warnings }`

## Struktur

```
server.js                    # Express (lokal): static frontend + /api/convert
netlify/functions/convert.js # Netlify Function untuk /api/convert
netlify.toml                 # konfigurasi Netlify
src/parser.js                # logika parsing (dipakai keduanya)
public/index.html  # UI (Tailwind CSS via CDN)
public/app.js      # logika frontend
test/              # tes + contoh config
```
