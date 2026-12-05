# Prompt untuk Codex: Scaffold Agents Wrapped

Salin semua teks di dalam blok di bawah ke Codex, dijalankan dari folder `/Users/rakha/Documents/Project/agents-wrapped`.

```text
Kamu mengerjakan project "Agents Wrapped" di folder ini (/Users/rakha/Documents/Project/agents-wrapped).

LANGKAH 1. BACA DOKUMEN (wajib, sebelum menulis kode apa pun)
Baca file berikut sampai habis, berurutan:
1. CLAUDE.md (aturan setiap sesi, berlaku juga untukmu)
2. .docs/OVERVIEW.md
3. .docs/PLAN.md
4. .docs/RULES.md
5. .docs/STACK.md
6. .docs/COMPONENTS.md
7. .docs/ADAPTERS.md
8. .docs/DESIGN.md
Buka juga .docs/reference/demo-v3.html untuk melihat shader dan layout yang disetujui.

LANGKAH 2. KONFIRMASI PEMAHAMAN
Sebelum mengubah file, tulis ringkasan maksimal 10 poin: apa yang akan kamu buat di Fase 0, struktur folder, dan versi paket yang dipakai. Tanyakan "Mau lanjut?" lalu tunggu jawaban.

LANGKAH 3. KERJAKAN FASE 0 (SCAFFOLD) SAJA
Ikuti checklist "Fase 0: Scaffold" di .docs/PLAN.md:
- Satu package npm (bukan monorepo) bernama "@prunelabsco/agents-wrapped" dengan publishConfig.access "public", pnpm 12.26.0 lewat field packageManager, engines node >=22.
- Versi paket persis sesuai tabel di .docs/STACK.md. Kalau sebuah versi tidak bisa diinstall, berhenti dan laporkan, jangan ganti major sendiri.
- TypeScript 7.0.2 strict + noUncheckedIndexedAccess.
- CLI: src/cli/main.ts dibundel tsdown ke dist/cli.js (dengan shebang), bin "agents-wrapped".
- Web: Vite 8 + React 19 di folder web/, build ke dist/web.
- Struktur folder src/cli, src/adapters/{claude,codex,gemini}, src/core, src/shared, web/src/* persis seperti .docs/STACK.md dan .docs/COMPONENTS.md. File yang belum diisi cukup berisi export kosong + komentar TODO yang menunjuk ke bagian .docs terkait.
- src/shared/schema.ts: tulis tipe NormalizedEvent, AgentAdapter, TokenUsage, dan skema zod WrappedData sesuai .docs/ADAPTERS.md §1 (ini satu-satunya logika nyata di Fase 0).
- web: satu stage 9:16 berisi <canvas> dengan koordinat logis 1080x1920 (lihat .docs/COMPONENTS.md §4-5). Gambar di kanvas: latar gradient palet Claude varian 1 dari .docs/DESIGN.md, status line ("claude · scaffold"), dan prompt bar ("> continue_" / "> lanjut_"). Shader belum perlu.
- i18n: web/src/i18n/en.ts (sumber utama), id.ts, detect.ts. Bahasa otomatis dari locale (id jadi Indonesia, lainnya Inggris), plus flag CLI --lang. Tidak ada teks UI yang ditulis langsung.
- Kode, komentar, dan pesan commit dalam Bahasa Inggris.
- Font via @fontsource-variable (Archivo, JetBrains Mono), tidak ada request ke internet.
- ESLint flat config + Prettier, Vitest (satu test untuk skema zod), Playwright (satu test: halaman terbuka tanpa error console). Jalankan Playwright dengan --trace off.
- Scripts: dev, build, test, e2e, lint.
- File LICENSE (MIT, copyright 2026 Rakha) dan field license "MIT" di package.json.
- .gitignore: node_modules, dist, out, *.wrapped.json.
- git init, commit dengan pesan "chore: scaffold project" (Conventional Commits). JANGAN push, jangan buat remote.

LANGKAH 4. VERIFIKASI
Jalankan: pnpm install, pnpm lint, pnpm test, pnpm build, lalu node dist/cli.js --help. Semua harus lulus. Kalau ada yang gagal, perbaiki hanya bagian yang gagal lalu ulangi perintah yang gagal saja.

LANGKAH 5. UPDATE DAN LAPOR
- Centang item Fase 0 yang selesai di .docs/PLAN.md, commit "docs: update plan fase 0".
- Lapor singkat dalam Bahasa Indonesia, tanpa em-dash: apa yang dibuat, hasil perintah verifikasi, dan apa langkah pertama Fase 1.

BATASAN
- Jangan kerjakan Fase 1 atau seterusnya.
- Jangan membaca folder ~/.claude, ~/.codex, ~/.gemini di laptop ini.
- Jangan menambah dependency di luar .docs/STACK.md.
- Jangan ubah isi .docs selain mencentang PLAN.md, kecuali kamu menemukan kesalahan: kalau begitu, tanyakan dulu.
- Kalau ada yang ambigu, tanya. Jangan berasumsi.
```

## Setelah Fase 0

Untuk fase berikutnya cukup kirim ke Codex:

```text
Baca CLAUDE.md dan .docs/PLAN.md. Kerjakan fase aktif berikutnya, item per item, sesuai aturan di CLAUDE.md. Sebelum mulai, ringkas rencanamu dan tanya "Mau lanjut?".
```
