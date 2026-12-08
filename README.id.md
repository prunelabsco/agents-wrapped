# Agents Wrapped

Agents Wrapped merangkum setahun aktivitas Claude Code, Codex, dan Gemini CLI di komputermu dalam story vertikal. Lihat kapan kamu ngoding, model dan tool yang sering dipakai, perubahan kebiasaan dari bulan ke bulan, dan arketipe developer fiktif yang paling mirip gaya kerjamu.

[English](README.md)

## Coba dulu

Pakai Node.js 22 atau yang lebih baru. Tidak perlu install apa pun dulu. Perintah ini membuat rekap dari riwayat di komputermu sendiri.

```sh
npx @prunelabsco/agents-wrapped
```

CLI mengecek command dan folder riwayat agent yang dikenal, lalu meminta kamu memilih riwayat yang boleh dibaca sebelum membuka viewer bertoken di `127.0.0.1`. Pakai `--agent` untuk memilih dari awal, termasuk di script. OpenCode bisa terdeteksi di PATH dan belum punya adapter untuk membuat rekap. Tahun awal mengikuti kalender lokal.

Mau lihat-lihat dulu? Jalankan demonya. Isinya data sintetis bawaan.

```sh
npx @prunelabsco/agents-wrapped --demo
npx @prunelabsco/agents-wrapped --demo --agent claude --lang id
```

### Atau suruh agent kamu

Tempel ini ke Claude Code, Codex, atau Gemini CLI.

```text
Jalankan Agents Wrapped untuk riwayat lokalku. Pastikan Node.js versi 22 ke atas, lalu jalankan `npx -y @prunelabsco/agents-wrapped --lang id --agent claude,codex,gemini`, sisakan hanya agent yang aku pakai. Perintah ini menyalakan viewer lokal, jadi jalankan di background, biarkan tetap hidup, dan kasih aku URL lengkap yang muncul. Jangan baca atau upload file riwayatku sendiri.
```

| Opsi                                 | Kegunaan                                                               |
| ------------------------------------ | ---------------------------------------------------------------------- |
| `--year 2026`                        | Pilih tahun rekap.                                                     |
| `--agent claude,codex,gemini`        | Pilih agent yang akan dipindai.                                        |
| `--lang en` atau `--lang id`         | Atur bahasa awal viewer.                                               |
| `--hide-projects`                    | Aktifkan alias project sejak viewer dan dialog ekspor dibuka.          |
| `--claude-export path/to/export.zip` | Tambahkan hitungan percakapan dan pesan dari ekspor Claude.ai milikmu. |
| `--json path/to/recap.wrapped.json`  | Simpan agregat ke file baru tanpa membuka viewer.                      |
| `--no-open`                          | Cetak URL viewer untuk dibuka sendiri.                                 |
| `--port 7072`                        | Jalankan viewer di port lokal yang dipilih.                            |

### Jalankan dari source

Untuk mencoba dari checkout lokal, pasang dependensi yang terkunci lalu build.

```sh
pnpm install --frozen-lockfile
pnpm build
node dist/cli.js --demo --port 7072
```

## Putar dan bagikan

Ketuk sisi kiri atau kanan, atau pakai tombol panah untuk pindah slide. Tahan area navigasi atau tekan Spasi untuk menjeda. Pilih **Putar otomatis** agar story berjalan sampai akhir dan **Suara** untuk menyalakan musik generatif. Kalau ada beberapa agent, kamu bisa membuka rekap masing-masing lewat filter atau menu di slide terakhir.

Pilih **Ekspor** untuk melihat pratinjau Story MP4, MP4 satu slide, klip GIF, atau kartu PNG. Story berisi highlight pilihan dengan durasi maksimal 60 detik. Browser yang mendukungnya menghasilkan video H.264 dengan audio AAC opsional. Browser lain bisa merekam dalam format yang didukung. Kartu koleksi juga bisa diunduh satu per satu dari slidenya. Opsi alias project melewati prompt awal di Story dan menyembunyikan teksnya di ekspor satu slide.

| Kartu koleksi                                          | Mesin waktu                                                                   |
| ------------------------------------------------------ | ----------------------------------------------------------------------------- |
| ![Kartu koleksi di viewer lokal](.docs/media/demo.png) | ![Mesin waktu menampilkan aktivitas sintetis per bulan](.docs/media/demo.gif) |

Riwayat diproses di komputermu. Viewer menerima agregat dan cuplikan pendek prompt pertama. Ekspor JSON bisa memuat cuplikan itu dan label project. Angka mengikuti catatan yang tersedia, jadi riwayat yang terhapus atau hilang bisa menyisakan celah. Peringkat, Umur Dev, dan Kembaran Agent adalah perkiraan atau hasil buat seru-seruan.

Secara default Claude Code menghapus transcript sesi CLI yang lebih tua dari 30 hari, jadi rekapmu mungkin cuma mencakup sebulan terakhir. Sesi dari aplikasi desktop Claude tetap disimpan. Supaya riwayat berikutnya tersimpan lebih lama, atur `cleanupPeriodDays` di `~/.claude/settings.json`, misalnya ke `365`. Transcript yang sudah terhapus tidak bisa dikembalikan.

## Pengembangan

`pnpm dev` menjalankan viewer sintetis di `127.0.0.1:7072`. Buka `/?demo` untuk Claude atau `/?demo=multi` untuk tiga agent. Jalankan `pnpm lint`, `pnpm test`, `pnpm build`, dan `pnpm e2e` untuk verifikasi perubahan. Tes pemutaran MP4 butuh Chromium dengan encoder H.264 dan AAC.

[Lisensi MIT](LICENSE)
