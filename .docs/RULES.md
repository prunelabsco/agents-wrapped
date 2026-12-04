# RULES

Aturan coding dan kerja untuk semua agent/manusia yang menyentuh repo ini.

## 1. Privasi (paling penting)

- **Tidak ada request jaringan keluar.** Tidak ada fetch ke API, CDN, font Google, analytics. Satu-satunya jaringan adalah server lokal di `127.0.0.1`.
- Server lokal bind ke `127.0.0.1` saja (bukan `0.0.0.0`), port acak, dan pakai token acak di URL (`/?t=<token>`) supaya tab lain tidak bisa mengambil data.
- Web hanya menerima **data agregat** (`WrappedData`), bukan isi transcript mentah. Pengecualian yang disengaja: teks prompt pertama dan contoh kata, dipotong maksimal 280 karakter.
- Jangan pernah log isi prompt atau isi file ke terminal. Log cukup jumlah.
- Saat mode "sembunyikan nama project" aktif, semua nama project, path, dan branch diganti alias (`project-01`, dst) **sebelum** dirender ke canvas export.
- Jangan tulis file apa pun ke folder agent (`~/.claude`, `~/.codex`, `~/.gemini`). Read-only.

## 2. TypeScript

- `strict: true`, `noUncheckedIndexedAccess: true`. Dilarang `any` (pakai `unknown` lalu validasi).
- Semua input dari file agent dianggap tidak terpercaya: parse dengan aman, field yang hilang atau salah tipe dilewati, jangan crash.
- Satu file satu tanggung jawab. Batas lunak 300 baris per file.
- Nama: `camelCase` untuk variabel/fungsi, `PascalCase` untuk komponen/tipe, `kebab-case` untuk nama file non-komponen.
- Ekspor bernama (named export), hindari default export kecuali komponen halaman.

## 3. Adapter

- Setiap adapter wajib mengimplementasikan interface `AgentAdapter` di ADAPTERS.md, tidak boleh ada logika khusus agent di `core/` atau `web/`.
- Baca file dengan streaming (baris per baris). Jangan `readFileSync` file transcript.
- Format file agent bisa berubah antar versi. Adapter harus toleran: baris yang tidak dikenal dilewati dan dihitung di `diagnostics.skippedLines`.
- Setiap adapter punya fixture di `fixtures/<agent>/` dan test di `tests/adapters/<agent>.test.ts`.
- Kalau menemukan bentuk data baru, tambahkan fixture dulu, baru ubah parser.

## 4. Web dan visual

- Patuhi DESIGN.md. Warna hanya dari token palet agent. Dilarang mencampur palet dua agent dalam satu slide, kecuali slide multi agent yang memang membandingkan (lihat DESIGN.md).
- Dilarang memakai logo, nama, font, atau aset Spotify. Kata "Wrapped" boleh sebagai nama umum.
- Animasi harus menghormati `prefers-reduced-motion`: shader melambat, typing langsung tampil, transisi jadi fade.
- Target performa: 60 fps di MacBook Air M1, render shader di resolusi sel (bukan per piksel penuh), `devicePixelRatio` dibatasi 2.
- **Bahasa UI: Inggris + Indonesia.** Tidak boleh ada teks UI yang ditulis langsung di komponen atau `draw()`. Semua lewat kunci i18n. `en.ts` adalah sumber utama (tipe kunci diambil dari sini), `id.ts` wajib lengkap (dicek dengan tipe TypeScript). Bahasa dipilih otomatis dari locale sistem: `id*` jadi Indonesia, selain itu Inggris. Bisa dipaksa `--lang` dan diganti di UI.
- Teks lucu (Dev Age, persona, Time Machine) ditulis ulang per bahasa, bukan diterjemahkan kata per kata.
- Kode, nama variabel, komentar kode, dan pesan commit pakai Bahasa Inggris. Docs di `.docs/` tetap Bahasa Indonesia.
- Slide digambar penuh di kanvas (COMPONENTS.md §5). Fungsi `draw()` harus murni dari waktu: dilarang `Date.now()`, timer, atau `Math.random()` tanpa seed.
- Slide kondisional (multi agent, chat claude.ai) dideklarasikan lewat fungsi `when(data)`, bukan if tersebar di komponen.

## 5. Testing

- Unit test wajib untuk: setiap adapter, aggregator, Dev Age, Persona, Agent Twin.
- E2E Playwright: `?demo` bisa diputar dari slide pertama sampai akhir tanpa error console.
- Setelah test gagal, jalankan ulang test yang gagal saja sampai lulus, lalu satu kali suite penuh.

## 6. Git

- Commit kecil, pesan format Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).
- Jangan push atau buat PR tanpa diminta Rakha.
- Jangan commit file data pribadi (output `--json`, isi `~/.claude`). `.gitignore` wajib berisi `*.wrapped.json` dan `out/`.

## 7. Dependency

- Jangan tambah dependency baru tanpa alasan tertulis di commit message. Cek dulu apakah bisa pakai API bawaan Node/browser.
- Versi mengikuti STACK.md.

## Do / Don't singkat

| Do | Don't |
|---|---|
| Streaming baca file | Load seluruh transcript ke memori |
| Label "perkiraan" di angka hasil tebakan | Menampilkan tebakan seolah fakta |
| Sembunyikan slide kalau datanya kosong | Menampilkan slide dengan angka 0 |
| Fallback WebGL1, lalu fallback CSS gradient | Halaman blank kalau WebGL gagal |
| Font dibundel lokal | Load font dari internet |
