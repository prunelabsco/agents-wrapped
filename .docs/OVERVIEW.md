# OVERVIEW: Agents Wrapped

## Apa ini

Agents Wrapped itu "rekap tahunan" ala Spotify Wrapped, tapi untuk aktivitas ngoding bareng AI coding agent (Claude Code, Codex CLI, Gemini CLI). User cukup jalankan satu perintah:

```bash
npx @prunelabsco/agents-wrapped
```

Lalu terbuka halaman web lokal berisi story bergerak (slide 9:16, tap kiri/kanan seperti Instagram Story) yang menceritakan setahun kerjamu bareng agent: kapan paling sering ngoding, tool apa yang paling dipakai, model favorit, project tersibuk, sampai "umur developer" versi lucu-lucuan.

Open source. Referensi awal: github.com/nateherkai/claude-wrapped (khusus Claude, 22 slide, HTML tunggal). Agents Wrapped memperluasnya ke banyak agent, visual baru, dan export video.

## Untuk siapa

- Developer yang pakai satu atau lebih AI coding agent di terminal/IDE.
- Mau sesuatu yang seru untuk dibagikan di akhir tahun (X, Instagram Story, LinkedIn).
- Pengguna satu agent saja tetap dapat pengalaman utuh. Slide multi agent hanya bonus.

## Platform

CLI + halaman web lokal.

- Bahasa awam: perintah di terminal yang membaca file riwayat agent di laptopmu, lalu membuka browser untuk menampilkan hasilnya. Tidak ada server di internet.
- Teknis: Node CLI (dipublish ke npm, jalan via `npx`) yang menyalakan HTTP server kecil di `127.0.0.1`, menyajikan SPA hasil build Vite, lalu mati sendiri setelah selesai.

## Prinsip utama

1. **Semua lokal.** Data tidak pernah keluar dari laptop. Tidak ada telemetry, tidak ada request ke luar (font juga dibundel).
2. **Satu agent pun cukup.** Semua slide inti jalan dengan data satu agent.
3. **Jujur soal data.** Kalau data tidak lengkap (misal transcript terhapus otomatis setelah 30 hari), tampilkan label "sebagian tahun". Angka perkiraan diberi tanda "perkiraan".
4. **Aman dibagikan.** Ada opsi sembunyikan nama project sebelum export/share.
5. **Visual khas, bukan tiruan.** Bentuk terinspirasi Wrapped 2026 tapi identitasnya sendiri (pita ASCII, nuansa terminal). Tanpa logo, nama, font, atau aset Spotify.

## Agent yang didukung (v1)

| Agent | Sumber data utama | Catatan |
|---|---|---|
| Claude Code | `~/.claude/projects/**/*.jsonl` | + `history.jsonl`, `stats-cache.json`, opsional export zip claude.ai |
| Codex CLI | `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl` | + `archived_sessions/` |
| Gemini CLI | `~/.gemini/tmp/<hash>/chats/session-*.json(l)` | nama project kadang hanya hash |

Detail format ada di [ADAPTERS.md](ADAPTERS.md).

## Daftar slide

Urutan final bisa disesuaikan saat build, tapi isi yang disetujui:

### A. Slide inti (diadaptasi dari claude-wrapped, berlaku untuk semua agent)

| # | Slide | Isi singkat |
|---|---|---|
| 1 | Cover | Tahun + nama agent, judul diketik |
| 2 | Intro | "Yuk kita putar ulang" |
| 3 | First prompt | Prompt pertama tahun ini, efek mengetik di terminal |
| 4 | Days | Jumlah hari aktif, mini kalender 12 bulan |
| 5 | Quiz | Tebakan interaktif (misal "jam berapa kamu paling sering ngoding?") |
| 6 | Hours | Total jam sesi |
| 7 | Words | Jumlah kata prompt, disetarakan dengan "sekian buku" |
| 8 | Model tease + Model | Model paling sering dipakai |
| 9 | Projects | Project tersibuk (bisa disamarkan) |
| 10 | Chat (opsional) | Data export claude.ai, hanya kalau user memberi file |
| 11 | Skills | Skill/command yang dipakai |
| 12 | Tools | Top 5 tool (Bash, Edit, Read, ...) |
| 13 | Use cases | Kategori kerja (circle packing) |
| 14 | Languages | Bahasa pemrograman dari file yang disentuh |
| 15 | Clock | Jam radial 24 jam |
| 16 | Big day | Hari paling sibuk |
| 17 | Receipts | "Struk" token |
| 18 | Value | Perkiraan nilai USD kalau bayar per token (label "perkiraan") |
| 19 | Top % | Perkiraan posisi kamu (benchmark statis, bukan data orang lain) |
| 20 | Persona tease + Persona | Kode 4 huruf ala MBTI, misal "The Shipper" |
| 21 | Summary | Kartu ringkasan untuk dibagikan |

### B. Slide baru (pilihan Rakha)

| Slide | Isi singkat |
|---|---|
| Coding Place | Tempat kamu ngoding = aplikasi/antarmuka (CLI, desktop app, VS Code, JetBrains, SDK). Bukan lokasi fisik, tidak pakai GPS/IP. |
| Dev Age | "Umur developer"-mu, rentang lebar 12 sampai 90-an. Heuristik lucu-lucuan dengan disclaimer jelas. |
| Time Machine | Cerita per bulan: bagaimana caramu kerja bareng agent berubah sepanjang tahun. |
| Agent Twin | Kembaran gaya kerjamu (lihat catatan di PLAN.md, definisi perlu dikunci). |
| Trading Cards | Kartu koleksi holo per agent/model dengan statistik. Bisa dibagikan satu per satu. |

### C. Slide kondisional multi agent (muncul hanya kalau data > 1 agent)

| Slide | Isi singkat |
|---|---|
| Agent lineup | Semua agent yang kamu pakai, urut dari yang paling sering |
| Head to head | Adu statistik dua agent teratas |
| Combo favorit | Pola pindah agent (misal "rencana di Claude, eksekusi di Codex") |

### D. Akhir story

- Pilihan "lihat Wrapped per agent" (Claude saja, Codex saja, dst).
- Export dengan preset siap pakai: Story MP4 1080x1920 (siap upload IG/WA/X), satu slide, klip GIF, kartu PNG. Render lebih cepat dari durasi story, ada progress dan tombol batal, nama file otomatis.
- Toggle "sembunyikan nama project" sebelum export.

## Fitur pengalaman

- Musik generatif (WebAudio) + visual yang bereaksi ke musik.
- Kontrol kecepatan story (0.75x, 1x, 1.5x) seperti Spotify 2025.
- Tap kiri/kanan, tahan untuk pause, keyboard (panah, spasi), `?demo` dan `?mute`.
- Filter per agent.
- Dua bahasa: Inggris dan Indonesia, otomatis ikut bahasa sistem, bisa diganti.

## Di luar scope v1

- Wrapped Party (bandingkan dengan teman): ditunda ke 2027.
- Akun, login, server online, leaderboard global.
- Agent selain Claude/Codex/Gemini (arsitektur adapter harus siap untuk ini, tapi tidak diimplementasi sekarang).
