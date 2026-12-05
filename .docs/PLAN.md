# PLAN

Fase pengembangan. Kerjakan berurutan. Centang `[x]` saat selesai dan commit perubahan file ini bersama kodenya.

## Pertanyaan terbuka (kunci sebelum fase terkait)

| # | Pertanyaan | Rekomendasi sementara | Dibutuhkan di |
|---|---|---|---|
| Q1 | Agent Twin itu kembaran dengan apa? | **DIKUNCI (Rakha, 4 Des 2026):** arketipe developer fiktif (mis. "Si Pemadam Kebakaran", "Arsitek Subuh"), dipilih lewat kemiripan gaya kerja. Bukan tokoh nyata. | Fase 5 |
| Q2 | Cara render dan export video | **DIKUNCI (Rakha, 4 Des 2026):** satu jalur render, slide digambar penuh di kanvas (WebGL + 2D), export offline via WebCodecs + mediabunny dengan preset. Lihat COMPONENTS.md §5. | Fase 3, 6 |
| Q3 | Nama package npm | **DIKUNCI (Rakha, 5 Des 2026, ganti dari `@kearakha`):** `@prunelabsco/agents-wrapped` (scoped di org npm Prunelabs, karena `agents-wrapped` sudah dipakai proyek lain). Jalankan `npx @prunelabsco/agents-wrapped`. Nama perintah setelah install global tetap `agents-wrapped`. | Fase 0, 7 |
| Q4 | Bahasa UI | **DIKUNCI (Rakha, 4 Des 2026):** Inggris sebagai bahasa umum + Indonesia. Otomatis ikut locale sistem (`id` jadi Indonesia, selain itu Inggris), bisa dipaksa `--lang` dan diganti di UI. Docs internal tetap Bahasa Indonesia. | Fase 0 |
| Q5 | Lisensi | MIT | Fase 7 |

## Fase 0: Scaffold

- [x] `pnpm init`, set `packageManager`, `engines.node >=22`, `bin`, `files`
- [x] TypeScript config (`tsconfig.base.json`, `tsconfig.cli.json`, `web/tsconfig.json`)
- [x] Vite + React di `web/`, build ke `dist/web`
- [x] tsdown untuk `src/cli/main.ts` ke `dist/cli.js` dengan shebang
- [x] ESLint flat config + Prettier
- [x] Vitest + Playwright terpasang, satu test contoh masing-masing
- [x] Script: `dev` (vite + CLI demo), `build`, `test`, `e2e`, `lint`
- [x] `.gitignore` (node_modules, dist, out, `*.wrapped.json`)
- [x] Folder sesuai STACK.md, file kosong dengan TODO
- [x] Folder `web/src/i18n/` dengan `en.ts` (sumber utama) dan `id.ts`, plus `detect.ts`
- [x] Salin `.docs/reference/demo-v3.html` ke `web/public/reference/` hanya untuk dev (tidak ikut build)

## Fase 1: Data bersama + adapter Claude

- [x] Tipe `NormalizedEvent`, `AgentAdapter`, skema zod `WrappedData` (ADAPTERS.md §1)
- [x] Fixture Claude palsu (5 sesi, 2 project, 3 model, subagent, satu baris rusak)
- [x] Adapter Claude: transcript JSONL, streaming, dedup `message.id`
- [x] Cadangan `history.jsonl` + `stats-cache.json`, flag `partial`
- [x] Opsional `--claude-export` zip
- [x] Unit test adapter Claude

## Fase 2: Aggregator + CLI + server

- [x] `core/aggregate` untuk semua field `YearStats` non heuristik
- [x] Normalisasi tools, places, models, languages
- [x] `pricing.ts` dengan tanggal harga
- [x] CLI flag lengkap, `--json`, `--demo`
- [x] Server lokal: 127.0.0.1, port acak, token, `/api/done`, idle timeout
- [x] Test: aggregator dengan fixture menghasilkan angka yang diharapkan

## Fase 3: Player + visual dasar

- [x] `renderer.ts`: satu loop render WebGL + Canvas 2D, koordinat logis 1080x1920
- [x] Stage 9:16 + Overlay klik, gesture, keyboard, A11yLayer
- [x] Status line, prompt bar, progress bar digambar di kanvas
- [x] Shader: port shader demo v3 ke WebGL2, 5 mode, morph antar mode, fallback
- [x] Palet per agent + varian, token CSS
- [x] Grain, fx sebagai fungsi waktu: typeText, countUp, decode, stagger
- [x] i18n: pilih bahasa otomatis, `--lang`, tombol ganti bahasa
- [x] Kontrol kecepatan, `prefers-reduced-motion`
- [x] Registry slide + `when()`
- [x] Slide Cover + Intro jalan dengan data demo

## Fase 4: Slide inti (22 slide)

- [x] FirstPrompt, Days, Quiz, Hours, Words
- [x] ModelTease, Model, Projects, Chat (kondisional)
- [x] Skills, Tools, UseCases, Languages
- [x] Clock, BigDay, Receipts, Value, TopPercent
- [x] PersonaTease, Persona, Summary (+ PNG 1080x1920)
- [x] Heuristik persona, use case, top % + test
- [x] Toggle sembunyikan nama project (alias)

## Fase 5: Slide baru

- [x] Coding Place
- [x] Dev Age (+ disclaimer, + test rentang 12 sampai 95)
- [x] Time Machine (12 bulan, interaktif)
- [x] Agent Twin (arketipe fiktif, Q1)
- [x] Trading Cards (holo ASCII, bisa dibagikan satu per satu)

## Fase 6: Musik, reaktif, export

- [x] Musik generatif WebAudio, energy + cue per slide
- [x] AnalyserNode → uniform `energy` shader, kilatan saat impact
- [x] Export worker: render offline frame per frame (OffscreenCanvas)
- [x] Encode MP4 via WebCodecs + mediabunny, audio via OfflineAudioContext
- [x] Fallback realtime MediaRecorder
- [x] Preset: Story, Satu slide, Klip GIF (gifenc), Kartu PNG
- [x] ExportSheet: preview, progress + estimasi, batal, toggle sembunyikan project dan suara, nama file otomatis
- [x] Tes: story 60 detik di bawah 20 MB, hasil MP4 bisa diputar di QuickTime dan Chrome
  - Chrome dan AVFoundation lulus. Sampel sintetis MP4 H.264 + AAC, 1080×1920, 30 fps, 17.742.668 byte, encode 9,4 detik. QuickTime Player memutar sampai 1:00. Core Audio mengonfirmasi sinyal musik dari QuickTime saat segmen bermusik diputar.

## Fase 7: Multi agent + rilis

- [x] Adapter Codex + fixture + test
- [x] Adapter Gemini + fixture + test
- [x] Slide Lineup, HeadToHead, Combo (hanya kalau > 1 agent)
- [x] Filter per agent + "Wrapped per agent" di akhir story
- [x] E2E: demo single agent dan demo multi agent diputar sampai akhir tanpa error
- [x] README.md (Inggris) + README.id.md (Indonesia), screenshot, GIF demo
- [x] Cek semua slide di kedua bahasa (teks tidak terpotong)
- [x] Cek lisensi, `npm publish --dry-run --access public`
- [ ] Publish (hanya setelah Rakha setuju)

## Ditunda (2027)

- Wrapped Party: bandingkan dengan teman
- Agent tambahan (Cursor, Aider, dll)
