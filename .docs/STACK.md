# STACK

Versi dicek dari npm registry dan nodejs.org pada **4 Desember 2026**. Saat scaffold, pakai versi ini (atau patch terbaru di major yang sama). Kalau ada major baru, jangan naik otomatis: catat dulu di PLAN.md.

## Runtime

| Item | Versi | Kenapa |
|---|---|---|
| Node.js | `>=22` (dev pakai 26 LTS "Lithium", 26.14.0) | `npx` user bisa masih di Node 22. Tes CI di 22 dan 26. |
| pnpm | 12.26.0 | Package manager. Kunci lewat field `packageManager`. |
| TypeScript | 7.0.2 | Versi native (compiler berbasis Go), cepat. `strict: true`. |

## Bagian 1: CLI (jalan di Node)

Ibarat "petugas gudang": dia yang masuk ke folder riwayat agent, membaca, merangkum, lalu menyerahkan hasilnya ke halaman web.

| Paket | Versi | Fungsi |
|---|---|---|
| commander | 15.1.0 | Parsing flag CLI (`--year`, `--agent`, dst) |
| picocolors | 1.1.1 | Warna teks di terminal |
| open | 11.0.4 | Membuka browser default |
| fast-glob | 3.3.3 | Mencari file transcript (`**/*.jsonl`) |
| yauzl | 3.4.0 | Membaca export zip claude.ai tanpa mengekstrak semua |
| zod | 4.6.7 | Validasi bentuk data (skema), dipakai bersama oleh CLI dan web |
| tsdown | 0.23.8 | Bundler CLI jadi satu file `dist/cli.js` |

HTTP server pakai `node:http` bawaan (tanpa Express). Baca file baris per baris pakai `node:readline` + `fs.createReadStream` supaya file transcript besar tidak memenuhi memori.

## Bagian 2: Web (story player)

Ibarat "panggung": menerima ringkasan data lalu menampilkannya sebagai pertunjukan.

| Paket | Versi | Fungsi |
|---|---|---|
| vite | 8.4.1 | Dev server + build web |
| @vitejs/plugin-react | 6.3.1 | Integrasi React di Vite |
| react / react-dom | 19.3.1 | Chrome dan kontrol (tombol, ExportSheet, overlay). Slide sendiri digambar di kanvas. |
| @fontsource-variable/archivo | 5.3.0 | Font judul lebar tebal (dibundel, bukan dari Google CDN) |
| @fontsource-variable/jetbrains-mono | 5.3.0 | Font mono untuk status line, prompt, atlas ASCII |
| mediabunny | 1.66.5 | Membungkus hasil encode WebCodecs jadi file MP4 (jalur export utama, lebih cepat dari realtime) |
| gifenc | 1.0.3 | Encode GIF klip pendek |

Catatan:
- **WebGL shader ditulis manual** (WebGL2, fallback WebGL1), tanpa three.js. Shader cuma satu quad layar penuh, library 3D terlalu berat untuk itu.
- **Tanpa Tailwind.** Styling pakai CSS Modules + CSS variables (design token di DESIGN.md). Alasannya slide sangat custom dan banyak animasi keyframe, utility class justru bikin ribet.
- **Tanpa library i18n.** Cukup objek `en.ts`/`id.ts` bertipe + `Intl` bawaan untuk format angka dan tanggal. Dua bahasa tidak butuh i18next.
- **Tanpa state library.** React state + context cukup. Kalau nanti butuh, pertimbangkan dulu, jangan tambah otomatis.
- `mp4-muxer` sengaja **tidak dipakai**: sudah deprecated, diganti mediabunny.

## Bagian 3: Kualitas

| Paket | Versi | Fungsi |
|---|---|---|
| vitest | 5.1.2 | Unit test adapter, aggregator, heuristik |
| @playwright/test | 1.65.2 | Tes E2E: buka halaman `?demo`, klik semua slide, screenshot |
| eslint | 10.16.0 | Lint (flat config) |
| prettier | 3.10.2 | Format kode |

## Struktur repo (satu package)

Satu package npm saja, bukan monorepo. Lebih sederhana untuk `npx`.

```
agents-wrapped/
├─ src/
│  ├─ cli/          # entry CLI, flag, server lokal
│  ├─ adapters/     # claude/, codex/, gemini/ (lihat ADAPTERS.md)
│  ├─ core/         # tipe bersama, aggregator, heuristik (persona, dev age, twin)
│  └─ shared/       # skema zod WrappedData, dipakai CLI dan web
├─ web/             # aplikasi Vite + React (story player)
├─ fixtures/        # contoh data palsu per agent untuk test
├─ tests/
├─ .docs/
└─ package.json     # "name": "@prunelabsco/agents-wrapped", "bin": { "agents-wrapped": "dist/cli.js" }
```

Hasil build:
- `dist/cli.js` dari tsdown
- `dist/web/` dari `vite build`
- `files` di package.json berisi `dist/`, kedua README, LICENSE, dan media README. Salinan lisensi dependensi yang dibundel ikut di `dist/web/licenses/`.
- Package scoped wajib `"publishConfig": { "access": "public" }` supaya bisa dipublish gratis.

## Lisensi

MIT (dikunci Rakha, 4 Des 2026).
