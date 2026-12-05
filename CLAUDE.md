# CLAUDE.md

Instruksi untuk AI agent (Claude Code, Codex, atau lainnya) yang mengerjakan repo **Agents Wrapped**.

## Apa project ini

CLI `npx @prunelabsco/agents-wrapped` yang membaca riwayat AI coding agent (Claude Code, Codex CLI, Gemini CLI) di laptop user, lalu membuka halaman web lokal berisi story "Wrapped" tahunan dengan visual ASCII shader. Semua data diproses lokal.

## Baca dulu sebelum kerja

Wajib baca sesuai kebutuhan tugas:

| File | Isi | Baca kalau |
|---|---|---|
| [.docs/OVERVIEW.md](.docs/OVERVIEW.md) | Tujuan, target user, daftar slide | Selalu, di awal sesi |
| [.docs/PLAN.md](.docs/PLAN.md) | Fase, checklist, pertanyaan terbuka | Selalu, di awal sesi |
| [.docs/RULES.md](.docs/RULES.md) | Aturan coding, privasi, git | Selalu, di awal sesi |
| [.docs/STACK.md](.docs/STACK.md) | Versi paket, struktur repo | Menambah dependency atau file baru |
| [.docs/ADAPTERS.md](.docs/ADAPTERS.md) | Format data bersama, adapter per agent | Menyentuh `src/adapters` atau `src/core` |
| [.docs/COMPONENTS.md](.docs/COMPONENTS.md) | Peta modul, kontrak slide, heuristik, export | Menyentuh `web/` atau `src/core/heuristics` |
| [.docs/DESIGN.md](.docs/DESIGN.md) | Palet per agent, font, shader, motion | Menyentuh visual apa pun |
| [.docs/reference/demo-v3.html](.docs/reference/demo-v3.html) | Demo visual yang disetujui | Membuat shader, stage, status line, prompt bar |

## Aturan setiap sesi

1. Mulai dengan membaca PLAN.md, kerjakan item pertama yang belum dicentang di fase aktif. Jangan lompat fase.
2. Kalau item menyentuh pertanyaan terbuka (Q1 sampai Q5) yang belum dikunci, berhenti dan tanya Rakha.
3. Privasi di atas segalanya: tidak ada request jaringan keluar, folder agent read-only, web hanya menerima data agregat (RULES.md §1).
4. Jangan pernah membaca atau menampilkan isi transcript asli Rakha ke chat. Untuk menguji, pakai fixture atau `--demo`.
5. Palet ikut agent, tidak dicampur, tanpa aset/brand Spotify (DESIGN.md).
6. Teks UI selalu lewat i18n (Inggris + Indonesia), slide digambar di kanvas dengan `draw()` murni dari waktu. Kode dan commit dalam Bahasa Inggris (RULES.md §4).
7. Setelah selesai satu item: jalankan `pnpm lint && pnpm test`, centang item di PLAN.md, commit (Conventional Commits).
8. Jangan push, publish npm, atau buat PR tanpa izin Rakha.
9. Jangan tambah dependency di luar STACK.md tanpa menjelaskan alasannya.
10. Kalau menemukan bentuk data agent yang beda dari ADAPTERS.md, update ADAPTERS.md dan tambah fixture di commit yang sama.
11. Akhiri sesi dengan ringkasan singkat: apa yang selesai, apa berikutnya, ada blocker apa.

## Gaya komunikasi dengan Rakha

- Bahasa Indonesia, singkat, langsung ke poin.
- Jelaskan istilah teknis dengan bahasa awam dulu, lalu sebut istilahnya.
- Tanpa em-dash.
- Sebelum perubahan besar (struktur baru, refactor lintas modul), kasih ringkasan rencana dan tanya "Mau lanjut?".

## Perintah

```bash
pnpm dev        # web dev server + data demo
pnpm build      # build CLI + web ke dist/
pnpm test       # vitest
pnpm e2e        # playwright (pakai --trace off kecuali debug)
pnpm lint
node dist/cli.js --demo   # coba hasil build
```
