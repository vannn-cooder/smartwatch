# VeloSync — Universal Smartwatch Companion (Pengganti Da Fit)

Aplikasi pendamping smartwatch berbasis **React + TypeScript + Web Bluetooth API (PWA)** yang siap dibungkus menjadi **APK Android (Capacitor)**. Dirancang untuk smartwatch **B55 (Da Fit / MoYoung)** sekaligus mendukung multi-merek melalui arsitektur driver BLE modular.

## Fitur Unggulan (Termasuk yang Tidak Ada di Da Fit)
1. **Watch Face Studio Pro (Custom Wallpaper + Real RGB565 Encoder)**
   - Upload foto dari HP/PC, geser crop langsung di layar jam, atur zoom, kecerahan, kontras, vignette.
   - 4 gaya jam (*Split Ultra, Bold Sport, Minimal Thin, Analog Dial*), posisi bebas, warna kustom, widget Tanggal/Baterai/Langkah/Detak Jantung.
   - Mendukung berbagai ukuran layar (`240×280 B55`, `240×240 Square`, `360×360 / 454×454 Round`, `172×320 Band`).
   - Mengonversi desain secara nyata ke format biner **16-bit RGB565** (Big-Endian / Little-Endian), kirim via BLE, export `.rgb565.bin`, download `.png`, dan simpan ke Galeri Lokal.
2. **Arsitektur Multi-Watch Driver & BLE GATT Inspector**
   - Driver modular bawaan: **Da Fit / MoYoung (`0xFEEA`)**, **Universal Standard BLE SIG (`0x180D/0x180F/0x1802`)**, **Huami / Mi Band (`0xFEE0`)**, dan **FitPro (`0xFFF0`)**.
   - **Auto-Detect Driver & Chipset Fingerprinter** (mendeteksi Nordic nRF52, Realtek RTL8762, Goodix, Jieli).
   - **Live BLE Packet Console (TX/RX Hex)** + pengirim perintah Hex manual (seperti *nRF Connect* mini).
3. **Anti-Lost Proximity Radar** *(Tidak ada di Da Fit)*
   - Radar sonar real-time membaca kekuatan sinyal `RSSI (dBm)` dan estimasi jarak meter.
   - Alarm audio otomatis jika jam menjauh melebihi batas aman + tombol **Find Watch**.
4. **Pomodoro & HIIT Timer Watch-Sync + Guard Detak Jantung Abnormal** *(Tidak ada di Da Fit)*
   - Timer fokus/HIIT yang otomatis menggetarkan jam saat interval mulai/selesai.
   - Peringatan otomatis jika detak jantung melewati batas tinggi/rendah + pengingat hidrasi, aturan mata **20-20-20**, dan postur duduk.
5. **Smart Notification Firewall** *(Tidak ada di Da Fit)*
   - Filter kata kunci **VIP Whitelist** (misal `OTP`, `Urgent` tembus DND) dan **Mute Spam Blacklist** (`Promo`, `Diskon`).
   - Pola getar kustom per aplikasi + jadwal **Smart Quiet Hours (DND)**.
6. **100% Privacy-First Health Analytics + Export CSV/JSON & Prediksi Umur Baterai**
   - Tanpa login, tanpa akun, tanpa server cloud pihak ketiga. Data tersimpan lokal dan bisa diekspor ke `.csv` / `.json`.

---

## Cara Menjalankan di PC & Chrome Android

```bash
npm install
npm run dev
```

- **Di PC (Windows / macOS):** Buka `http://localhost:5173` di **Google Chrome** atau **Microsoft Edge**.
- **Tips Pairing B55 (Da Fit):** Putuskan/tutup dulu aplikasi **Da Fit** di HP agar smartwatch B55 kembali menyiarkan sinyal Bluetooth BLE, lalu klik **Pair Smartwatch BLE**.
- **Di HP Android (sebagai PWA):** Deploy ke HTTPS (misal Vercel/Netlify/Cloudflare Pages gratis) atau port-forward via Chrome DevTools (`chrome://inspect`), lalu buka di **Google Chrome Android** → klik menu titik tiga → **Install App / Tambahkan ke Layar Utama**.

---

## Cara Memakai di HP Android

### Opsi A: Paling Cepat (1 Menit) — Install PWA di Chrome Android
1. Pastikan sudah menjalankan `npm run build` (menghasilkan folder `dist/` lengkap dengan Service Worker & ikon aplikasi).
2. Buka https://app.netlify.com/drop di browser PC, lalu **drag & drop folder `dist/`** ke sana (gratis, langsung dapat alamat `https://...`).
3. Buka link `https://...` tersebut di **Google Chrome HP Android**.
4. Tekan menu titik tiga (`⋮`) → **Install App / Tambahkan ke Layar Utama**. Ikon **VeloSync** langsung terpasang di HP dan bisa pairing BLE ke jam B55!

### Opsi B: Jadi File `VeloSync-Android.apk` Asli (Tanpa Install Android Studio!)
Project ini sudah dilengkapi **Capacitor Android**, plugin **Native Android BLE (`@capacitor-community/bluetooth-le`)**, izin Bluetooth Android 12+, dan workflow otomatis **GitHub Actions** (`.github/workflows/build-android-apk.yml`):

1. Buat repositori baru di [GitHub](https://github.com/new) (boleh Private atau Public).
2. Push folder `SmartWatch` ke repositori tersebut:
   ```powershell
   git init
   git add .
   git commit -m "Initial VeloSync Android App"
   git branch -M main
   git remote add origin https://github.com/<username-kamu>/<nama-repo>.git
   git push -u origin main
   ```
3. Buka tab **Actions** di repo GitHub kamu → tunggu ~3 menit sampai centang hijau → download artifact **`VeloSync-Android-APK`**.
4. Ekstrak zip-nya, kirim **`VeloSync-Android.apk`** ke HP Android, lalu install!

### Opsi C: Build `.apk` Offline di PC (Jika Punya Android Studio + JDK 21)
```powershell
npm run build
npx cap sync android
cd android
.\gradlew assembleDebug
```
File APK akan muncul di `android\app\build\outputs\apk\debug\app-debug.apk`.
