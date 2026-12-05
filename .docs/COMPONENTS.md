# COMPONENTS

Peta modul dan komponen. Ibarat denah rumah: ruangan apa saja, isinya apa, dan pintu mana yang menghubungkan.

## 1. Alur besar

```
npx @prunelabsco/agents-wrapped
   │
   ├─ cli/main.ts          baca flag, cetak banner
   ├─ adapters/registry    deteksi agent yang terpasang
   ├─ adapters/*           baca file → NormalizedEvent (streaming)
   ├─ core/aggregate       NormalizedEvent → WrappedData
   ├─ cli/server           server 127.0.0.1:<port acak>, sajikan dist/web + /api/data?t=<token>
   ├─ open(browser)
   └─ tunggu sinyal "done" dari web atau idle 30 menit → matikan server, exit
```

## 2. CLI (`src/cli/`)

| File | Tugas |
|---|---|
| `main.ts` | Entry. Parsing flag dengan commander. |
| `scan.ts` | Jalankan semua adapter paralel, tampilkan progress (jumlah file, agent ditemukan). |
| `server.ts` | `node:http`. Route: `/` (index.html), `/assets/*`, `/api/data`, `/api/done` (POST, mematikan server). Cek token di setiap request. |
| `banner.ts` | Teks sambutan dan ringkasan di terminal. |

Flag:

| Flag | Fungsi |
|---|---|
| `--year <n>` | Tahun target (default tahun berjalan) |
| `--agent <list>` | Batasi agent, mis. `claude,codex` |
| `--claude-export <zip>` | Tambah data export claude.ai |
| `--hide-projects` | Default toggle sembunyikan nama project = aktif |
| `--json <file>` | Simpan WrappedData ke file, tanpa buka browser |
| `--no-open` | Jangan buka browser otomatis, cetak URL saja |
| `--port <n>` | Paksa port tertentu |
| `--lang <en\|id>` | Paksa bahasa UI (default: ikut locale sistem) |
| `--demo` | Pakai data palsu (fixture), tanpa membaca folder agent |

## 3. Core (`src/core/`)

| File | Tugas |
|---|---|
| `aggregate.ts` | Orkestrasi agregasi per agent + gabungan |
| `sessions.ts` | Kelompokkan event jadi sesi, hitung durasi |
| `time.ts` | Zona waktu lokal, histogram jam/hari, kalender |
| `normalize/tools.ts` | Nama tool → kategori |
| `normalize/places.ts` | entrypoint/originator → Coding Place |
| `normalize/models.ts` | Nama model mentah → label + keluarga |
| `normalize/languages.ts` | Ekstensi file → bahasa |
| `pricing.ts` | Tabel harga per model **dengan tanggal**. Hasil selalu berlabel perkiraan. |
| `heuristics/*.ts` | Persona, Dev Age, Agent Twin, use case, top %, Time Machine, Trading Cards |

### Estimasi nilai API

`pricing.ts` memakai tarif standar token teks dalam USD yang diverifikasi 4 Desember 2026. Estimasi dihitung per event `usage`, dengan ambang konteks yang berlaku untuk seluruh request. Pakai cache write 5 menit untuk Claude dan 30 menit untuk GPT-6.2 karena event menyimpan hitungan token tanpa durasi retensi. Biaya penyimpanan cache dan biaya tool di luar estimasi. `valueUsd` kosong jika pemakaian token tidak tersedia atau ada tarif yang tidak diketahui.

- [Claude Platform pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [OpenAI GPT-6.2 Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol), [GPT-6.2 Astra](https://developers.openai.com/api/docs/models/gpt-6.2-astra), [GPT-5.2-Codex](https://developers.openai.com/api/docs/models/gpt-5.2-codex), [GPT-5.1-Codex](https://developers.openai.com/api/docs/models/gpt-5.1-codex), dan [panduan token reasoning](https://developers.openai.com/api/docs/guides/reasoning)
- [Gemini Developer API pricing](https://aistudio.google.com/docs/pricing)

### Heuristik

Semua heuristik: fungsi murni (input stats, output hasil), deterministik, punya unit test, dan bobotnya ditaruh di satu objek konstanta supaya mudah disetel.

- **Persona** (dari claude-wrapped): kode 4 huruf, minimal dua prompt utama dan satu sesi dari transcript. Builder jika jumlah edit melebihi baca + cari, selain itu Explorer. Delegator jika ada event subagent atau tool delegasi eksplisit, selain itu Solo. Owl jika minimal separuh prompt utama jatuh pukul 22.00–05.59 waktu lokal, selain itu Lark. Deep jika rata-rata sesi transcript minimal 30 menit, selain itu Quick. Peta 16 kode ada di `heuristics/persona-names.ts`. Nama EN/ID ada di i18n.
- **Dev Age**: minimal tiga prompt utama dari transcript, mulai dari 35. Mayoritas prompt pukul 22.00–05.59 memberi −10. Rata-rata maksimal enam kata atau slang di minimal separuh prompt memberi −12. Emoji di minimal separuh prompt memberi −9. Ungkapan sopan di minimal separuh prompt memberi +16. Rata-rata minimal 30 kata memberi +19. Pemakaian `vim`/`make` yang tercatat memberi +27. Batasi hasil ke 12–95 dan kirim kode alasan dengan bobot absolut tertinggi. Slide, Summary, dan PNG yang menampilkan umur menyertakan disclaimer bahwa hasilnya untuk hiburan.
- **Agent Twin** (Q1 dikunci): kembaran = arketipe developer fiktif, bukan tokoh nyata. Daftar 12 sampai 16 arketipe di `heuristics/twin-archetypes.ts`, masing-masing punya nama lucu, deskripsi 1 kalimat, dan vektor ideal. Cara pilih: vektor gaya kerja (jam, panjang prompt, rasio tool, delegasi) dibandingkan dengan daftar arketipe fiktif pakai cosine similarity.
- **Time Machine**: 12 `MonthStory` berisi stat utama bulan itu + kalimat naratif dari template berdasarkan perubahan terbesar dibanding bulan sebelumnya (mis. "Bulan ini kamu mulai menyerahkan refactor ke agent").
- **Trading Cards**: satu kartu per agent dan per model teratas (maks 6). Rarity: Common/Rare/Epic/Legendary dari persentil pemakaian.
- **Top %**: ambil tingkat tertinggi yang tercapai pada benchmark sintetis jumlah hari aktif. Ambang 1, 15, 45, 90, 180, dan 260 hari masing-masing memberi top 100%, 50%, 25%, 10%, 5%, dan 1%. Data kosong atau parsial melewati slide. Gabungan memakai status cakupan rekap, dan per agent memakai status cakupan sumber agent tersebut. Label "perkiraan".
- **Use cases**: klasifikasi kata kunci EN/ID dari prompt utama yang sudah dideduplikasi. Maksimal satu kategori per prompt dengan prioritas test, refactor, docs, deploy, data, UI, lalu bug/fix. CLI mengirim hitungan agregat.

## 4. Web (`web/src/`)

```
web/src/
├─ main.tsx
├─ app/
│  ├─ App.tsx              ambil /api/data, pilih mode (gabungan / per agent)
│  └─ DataContext.tsx
├─ player/
│  ├─ Player.tsx           state story: indeks slide, pause, kecepatan
│  ├─ ProgressBar.tsx
│  ├─ StatusLine.tsx       baris atas ala terminal
│  ├─ PromptBar.tsx        baris bawah "> lanjut_"
│  ├─ gestures.ts          tap kiri/kanan, hold pause, keyboard
│  └─ SpeedControl.tsx     0.75x / 1x / 1.5x
├─ stage/
│  ├─ Stage.tsx            container 9:16, memegang <canvas> + overlay DOM
│  ├─ renderer.ts          loop render: shader WebGL lalu lapisan 2D, dipakai layar DAN export
│  ├─ shader/              field.glsl, main.glsl, atlas.ts, gl.ts
│  ├─ scene/               helper gambar 2D: text, number, bar, list, card, grain
│  └─ A11yLayer.tsx        teks tersembunyi untuk screen reader (aria-live)
├─ audio/
│  ├─ music.ts             player WebAudio dengan jam story global
│  ├─ song.ts              lagu generatif Neon Commit, lapisan per energy, riser, impact
│  └─ analyser.ts          energy realtime → shader
├─ slides/
│  ├─ registry.ts          daftar slide + when() + durasi + mode shader + varian palet
│  ├─ core/                Cover, Intro, FirstPrompt, Days, Quiz, ... Summary
│  ├─ new/                 CodingPlace, DevAge, TimeMachine, AgentTwin, TradingCards
│  └─ multi/               Lineup, HeadToHead, Combo
├─ fx/                     fungsi waktu murni: typeText(t), countUp(t), decode(t), stagger(i, t)
├─ export/
│  ├─ worker.ts            render offline frame per frame (OffscreenCanvas di Web Worker)
│  ├─ encode-mp4.ts        mediabunny + WebCodecs (jalur utama, lebih cepat dari realtime)
│  ├─ encode-realtime.ts   MediaRecorder WebM (fallback kalau WebCodecs tidak ada)
│  ├─ audio-offline.ts     render musik lewat OfflineAudioContext supaya sinkron dengan frame
│  ├─ gif.ts               gifenc, klip pendek
│  ├─ png.ts               kartu summary / trading card 1080x1920
│  ├─ filename.ts          agents-wrapped-<tahun>-<agent>[-<slide>].<ext>
│  └─ ExportSheet.tsx      UI preset + preview + progress + batal + toggle sembunyikan project
├─ privacy/alias.ts        nama project → alias
├─ theme/                  tokens.css, palettes.ts
└─ i18n/                 en.ts (sumber utama), id.ts, detect.ts
```

### Kontrak slide

```ts
interface SlideDef {
  id: string;
  when?: (d: ViewData) => boolean;   // false = slide dilewati
  duration: number;                  // ms pada kecepatan 1x
  shaderMode: 0 | 1 | 2 | 3 | 4;
  paletteVariant: 0 | 1 | 2;
  energy: 0 | 1 | 2 | 3 | 4;         // intensitas musik
  cue?: 'riser' | 'impact';
  interactive?: boolean;             // Quiz, Time Machine: timer pause saat user berinteraksi
  draw: (s: SceneCtx, t: number, p: SlideProps) => void; // gambar slide pada waktu t (ms)
  a11y: (p: SlideProps) => string;    // teks untuk screen reader
  Overlay?: React.FC<SlideProps>;    // hanya kontrol klik (tombol Quiz, pilihan bulan Time Machine)
}
```

Aturan `draw`:
- **Fungsi murni dari waktu.** Ibarat flipbook: diberi nomor halaman (t), selalu menggambar gambar yang sama. Tidak boleh pakai `Date.now()`, `setTimeout`, atau state animasi tersembunyi. Ini yang membuat export bisa lompat frame dan hasilnya identik dengan layar.
- Koordinat logis 1080x1920. Renderer yang mengskalakan ke ukuran layar dan `devicePixelRatio`.
- Teks dari `p.t('key')` (i18n), angka diformat dengan `Intl.NumberFormat(p.locale)`.
- `Overlay` hanya untuk menerima klik. Tampilannya tetap digambar oleh `draw` supaya ikut terekam.

`ViewData` = `YearStats` agent yang sedang ditonton + info multi agent + preferensi (alias project, kecepatan).

## 5. Render dan export (Q2, dikunci Rakha 4 Des 2026)

### Satu jalur render

Yang tampil di layar dan yang direkam adalah **satu lukisan yang sama**. Istilahnya *single render path*.

- Lapisan bawah: shader WebGL (pita ASCII).
- Lapisan atas: Canvas 2D (teks, angka, bar, kartu, grain).
- `renderer.ts` dipakai oleh Player (realtime, `requestAnimationFrame`) dan oleh export (offline, waktu dikontrol).
- React hanya untuk chrome dan kontrol: tombol, ExportSheet, SpeedControl, Overlay klik.
- Aksesibilitas: `A11yLayer` menaruh teks `a11y()` slide aktif di elemen tersembunyi dengan `aria-live`.

### Export yang nyaman

Prinsip: user tidak perlu paham format video. Pilih preset, tunggu sebentar, file tersimpan.

| Preset | Output | Catatan |
|---|---|---|
| Story (default) | MP4 H.264 + AAC, 1080x1920, 30 fps, maksimal 60 detik | Pilihan highlight yang tersedia, diakhiri Summary. Durasi prompt awal sekitar 2,5–6 detik pada 1× sesuai panjang teks. Scene ini dilewati saat nama project disembunyikan. |
| Satu slide | MP4 sama, hanya slide aktif | Untuk share satu momen |
| Klip GIF | GIF 540x960, 12 fps, maks 6 detik | Tanpa suara, ukuran kecil |
| Kartu | PNG 1080x1920 | Summary atau satu Trading Card |

Alur:
1. Tombol "Export" di akhir story dan di menu.
2. ExportSheet: pilih preset, toggle "sembunyikan nama project" (terlihat jelas, default mengikuti `--hide-projects`), toggle suara.
3. Preview frame pertama dan terakhir.
4. Render **lebih cepat dari realtime**: Web Worker + OffscreenCanvas menggambar frame per frame, `VideoEncoder` (WebCodecs) meng-encode, mediabunny membungkus jadi MP4. Musik dirender lewat `OfflineAudioContext` dengan seed yang sama supaya sinkron.
5. Progress bar dengan persen + estimasi sisa waktu, tombol batal. UI tidak macet.
6. Selesai: file langsung terunduh dengan nama otomatis, contohnya `agents-wrapped-2026-claude.mp4`, `agents-wrapped-2026-claude-dev-age.gif`.

Target ukuran: story 60 detik di bawah 20 MB (bitrate video sekitar 6 Mbps, audio 128 kbps).

Fallback:
- Tidak ada `VideoEncoder` atau codec H.264 tidak didukung: rekam realtime dengan `MediaRecorder` (WebM, atau MP4 kalau `isTypeSupported('video/mp4')`). UI memberi tahu bahwa proses berjalan sepanjang durasi story.
- Tidak ada `OffscreenCanvas` di worker: render di main thread dengan potongan kecil per frame supaya UI tetap responsif.

## 6. Fallback

| Kondisi | Fallback |
|---|---|
| WebGL2 tidak ada | WebGL1 |
| WebGL tidak ada sama sekali | Gradien CSS statis pakai palet agent |
| Audio diblokir browser | Klik prompt mulai di cover atau tekan Enter untuk mengaktifkan suara dan putar otomatis. `?mute` melewati aktivasi suara otomatis. Visual tetap jalan dengan energy dari timer saat suara mati. |
| Tidak ada agent terdeteksi | CLI tampilkan pesan jelas + saran `--demo` |
| Data kosong untuk slide | Slide dilewati lewat `when()` |
| WebCodecs tidak ada | Export realtime via MediaRecorder |
