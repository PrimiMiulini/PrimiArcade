# Deploy ke Vercel + TiDB Cloud

Hasil akhirnya dua project Vercel dari satu repo, ditambah satu database gratis:

| Bagian | Di mana | Root Directory di Vercel |
| --- | --- | --- |
| Website (Vue) | Vercel project `primi-arcade` | `frontend` |
| API (Flask) | Vercel project `primi-arcade-api` | `backend` |
| Database (MySQL) | TiDB Cloud Starter (gratis) | – |

Konfigurasi di repo sudah siap: `frontend/vercel.json` (semua halaman diarahkan ke
`index.html` supaya refresh di `/shop` dll. tidak 404), `backend/vercel.json` (Flask
jalan sebagai satu Vercel Function dari `wsgi.py`), `backend/.python-version` (Python
3.12), dan koneksi TLS otomatis ke TiDB di `backend/app/config.py`.

Kuota gratis TiDB Starter (per Desember 2026): 5 GiB penyimpanan dan 50 juta Request
Unit per bulan per cluster. Lebih dari cukup untuk game ini.

---

## 1. Taruh kode di GitHub (sekali saja)

Vercel paling enak dipakai lewat GitHub: tiap `git push` otomatis deploy ulang.

1. Buat repo **private** baru di GitHub, misalnya `primi-arcade` (kosong, tanpa README).
2. Di PowerShell:

   ```powershell
   cd C:\Users\user\Desktop\portfolio\PrimiArcade
   git init
   git add .
   git status            # pastikan TIDAK ada node_modules, dist, .env, .venv
   git commit -m "PRIMI ARCADE"
   git branch -M main
   git remote add origin https://github.com/USERNAME/primi-arcade.git
   git push -u origin main
   ```

> Alternatif tanpa GitHub: `npm i -g vercel`, lalu `vercel deploy` dari folder
> `frontend` dan `backend` masing-masing. Deploy berikutnya harus manual.

## 2. Buat database di TiDB Cloud

1. Daftar di <https://tidbcloud.com> lalu buat cluster **Starter** (gratis). Pilih region
   terdekat, misalnya **Singapore (ap-southeast-1)**.
2. Buka cluster, klik **Connect**. Pilih *Public Endpoint*, klik **Generate Password**,
   lalu simpan **host**, **user** (bentuknya `xxxxxxxx.root`), dan **password**. Port-nya
   `4000`.
3. Buka **SQL Editor** di halaman cluster, lalu jalankan:

   ```sql
   CREATE DATABASE primi_arcade_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

4. Biarkan aturan firewall bawaan `Allow_all_public_connections` di **Settings → Networking**.
   Vercel tidak punya IP tetap, jadi aturan ini perlu. Keamanannya dijaga oleh password
   dan koneksi TLS.

Susun `DATABASE_URL` dari data di langkah 2:

```
mysql+pymysql://USER:PASSWORD@HOST:4000/primi_arcade_db?charset=utf8mb4
```

Kalau password mengandung karakter seperti `@ : / ? # %`, encode dulu, misalnya `@`
menjadi `%40`.

## 3. Buat tabel di TiDB (dari PC)

Pakai venv backend yang sama seperti di README:

```powershell
cd C:\Users\user\Desktop\portfolio\PrimiArcade\backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
$env:DATABASE_URL="mysql+pymysql://USER:PASSWORD@HOST:4000/primi_arcade_db?charset=utf8mb4"
flask --app wsgi db upgrade     # membuat semua tabel
flask --app wsgi seed           # mengisi daftar game (aman diulang)
```

TLS menyala sendiri karena host-nya `*.tidbcloud.com`. Kalau muncul
`CERTIFICATE_VERIFY_FAILED`, download CA dari dialog Connect TiDB, lalu set
`$env:DB_SSL_CA="C:\path\ke\ca.pem"`.

## 4. Deploy API (backend)

1. Di <https://vercel.com/new>, import repo GitHub tadi.
2. **Root Directory**: `backend`. Framework seharusnya terdeteksi sebagai **Flask**.
3. Isi **Environment Variables**:

   | Nama | Nilai |
   | --- | --- |
   | `APP_ENV` | `production` |
   | `SECRET_KEY` | string acak, buat dengan `py -c "import secrets; print(secrets.token_hex(32))"` |
   | `DATABASE_URL` | URL TiDB dari langkah 2 |
   | `TRUST_PROXY` | `1` (supaya rate limit membaca IP asli pemain) |
   | `CORS_ORIGINS` | sementara `http://localhost:5173`, diganti di langkah 6 |

4. Klik **Deploy**. Setelah selesai, buka `https://NAMA-API.vercel.app/api/v1/health`.
   Hasilnya harus `{"ok": true}`, dan `/api/v1/games` harus menampilkan Woodcutter.

## 5. Deploy website (frontend)

1. Import repo yang sama sekali lagi di <https://vercel.com/new> sebagai project kedua.
2. **Root Directory**: `frontend`. Framework seharusnya terdeteksi sebagai **Vite**.
3. Environment Variable `VITE_API_URL` = `https://NAMA-API.vercel.app/api/v1`.
   Nilai ini dibaca saat build. Kalau nanti diubah, lakukan **Redeploy**.
4. Klik **Deploy**, lalu catat URL-nya, misalnya `https://primi-arcade.vercel.app`.

## 6. Sambungkan keduanya

Di project **API**, buka Settings → Environment Variables. Ubah `CORS_ORIGINS` menjadi
URL website, misalnya `https://primi-arcade.vercel.app`. Pisahkan dengan koma kalau
ada lebih dari satu domain, dan jangan pakai `/` di akhir. Setelah itu **Redeploy**
project API.

## 7. Cek

Buka website di HP, lalu:

1. **Profile → Create account**.
2. Main satu run. Layar Game Over harus menampilkan "Leaderboard rank #1".
3. Buka **Leaderboard** dan pastikan namamu ada di sana.
4. **Profile → Upload**, lalu login di device lain dan pilih **Load from cloud**.

Kalau ada yang error, buka project API di Vercel → **Logs**.

---

### Catatan

- **Rate limit** disimpan di memori tiap instance function. Di Vercel bisa ada lebih
  dari satu instance, jadi batasnya longgar (tetap jalan, hanya kurang ketat). Kalau
  nanti perlu lebih ketat, pakai Redis gratis (misalnya Upstash), set
  `RATELIMIT_STORAGE_URI`, lalu tambahkan paket `redis` ke `requirements.txt`.
- **Perubahan tabel** ke depannya: `flask --app wsgi db migrate -m "..."` di lokal,
  commit file migrasinya, lalu jalankan `flask --app wsgi db upgrade` dengan
  `DATABASE_URL` TiDB dari PC, sama seperti langkah 3.
- Jangan pernah commit `.env`. Semua rahasia cukup diisi di Vercel dan di `.env` lokal.
