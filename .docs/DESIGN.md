# DESIGN

Referensi visual yang sudah disetujui Rakha: [reference/demo-v3.html](reference/demo-v3.html) (buka di browser) dan [reference/demo-v3-preview.png](reference/demo-v3-preview.png). Kalau ragu, demo v3 yang jadi patokan.

## Konsep

"Wrapped 2026, tapi dilihat dari dalam terminal."

Bentuk dasarnya terinspirasi Spotify Wrapped 2026: latar hampir hitam, pita cahaya berlapis di atas dan bawah, gradien cair, cincin riak, grain, huruf lebar tebal, angka besar. Supaya tidak jadi tiruan, ada empat ciri khas:

1. **Pita dari karakter kode.** Cahaya tidak digambar sebagai gradien halus, tapi disusun dari karakter ASCII (` .:-=+*/<>{}#%@`). Ibarat mosaik dari huruf. Istilah teknisnya **ASCII shader**: shader menghitung terang tiap sel, lalu memilih karakter dari **glyph atlas** (satu gambar kecil berisi semua karakter).
2. **Status line atas ala terminal.** Kiri: tombol kembali, titik status, `nama-agent · nama-slide`. Kanan: progress story.
3. **Tombol bawah jadi prompt.** Bukan tombol "Next" biasa, tapi baris input terminal: `> lanjut_` dengan kursor berkedip.
4. **Judul diketik.** Judul muncul huruf per huruf seperti diketik, kursor blok di ujung.

Larangan: logo, nama, ikon, font, atau warna khas brand Spotify (hijau Spotify, font Spotify Mix/Circular).

## Palet per agent

Palet **mengikuti agent** dan **tidak bisa diganti user**. Satu slide hanya memakai satu palet. Tiap agent punya 3 varian (dipakai bergantian antar slide supaya tidak monoton).

Struktur tiap varian: `c[0..4]` = ramp gelap ke terang untuk shader, `t` = warna teks aksen, `g` = warna glow.

### Claude (oranye terakota + krem)

| Varian | c0 | c1 | c2 | c3 | c4 | t | g |
|---|---|---|---|---|---|---|---|
| 1 | `#0d0705` | `#6b2c17` | `#c15f3c` | `#e8916d` | `#f6e7d4` | `#f0a07f` | `#c15f3c` |
| 2 | `#120906` | `#8a3a1e` | `#d97757` | `#f2b38f` | `#fff4e6` | `#f4b08f` | `#d97757` |
| 3 | `#0a0605` | `#3d1a10` | `#a14a2c` | `#d97757` | `#f0e2cc` | `#e8916d` | `#7a3418` |

### Codex (monokrom)

| Varian | c0 | c1 | c2 | c3 | c4 | t | g |
|---|---|---|---|---|---|---|---|
| 1 | `#050505` | `#26272c` | `#6a6d78` | `#c3c6cf` | `#ffffff` | `#e9e9ec` | `#55575f` |
| 2 | `#060607` | `#1c1d22` | `#4b4e58` | `#9ea2ad` | `#f2f3f5` | `#d4d6dc` | `#3a3c44` |
| 3 | `#040404` | `#303238` | `#80838e` | `#dadce2` | `#ffffff` | `#ffffff` | `#6a6d78` |

### Gemini (biru, ungu, pink)

| Varian | c0 | c1 | c2 | c3 | c4 | t | g |
|---|---|---|---|---|---|---|---|
| 1 | `#04050f` | `#1b2a7a` | `#3d7bff` | `#a66cff` | `#ffb3c4` | `#8fb4ff` | `#3d7bff` |
| 2 | `#06040f` | `#2e1a7a` | `#8f5cff` | `#ff7fa6` | `#d8e4ff` | `#b79bff` | `#8f5cff` |
| 3 | `#03060e` | `#0f3a7a` | `#2f9bff` | `#7a8cff` | `#e6d9ff` | `#7fc1ff` | `#2f9bff` |

### Slide gabungan (combined / multi agent)

- Story gabungan memakai palet **agent paling aktif** untuk slide umum.
- Slide multi agent (Lineup, Head to head, Combo) boleh menampilkan beberapa agent, tapi **tiap agent di zona/kolomnya sendiri** dengan palet masing-masing. Tidak ada gradien yang mencampur dua palet.

### Netral (UI chrome)

| Token | Nilai | Pakai untuk |
|---|---|---|
| `--bg` | `#050407` | Latar luar stage |
| `--ink` | `#f2efe9` | Teks utama |
| `--ink-dim` | `rgba(242,239,233,.6)` | Teks sekunder |
| `--line` | `rgba(255,255,255,.12)` | Garis, border |

## Tipografi

| Peran | Font | Gaya |
|---|---|---|
| Judul, angka besar | Archivo variable | `font-stretch: 125%` (lebar), weight 800 sampai 900, letter-spacing -0.02em |
| Status line, prompt, label kecil, atlas ASCII | JetBrains Mono variable | weight 500 sampai 700 |
| Paragraf | Archivo | weight 500, `font-stretch: 100%` |

Skala (koordinat logis kanvas 1080x1920, lebar 1080 = 100%):
- Angka hero: 300px (28%)
- Judul XL: 140px (13%)
- Judul: 97px (9%)
- Body: 48px (4.4%)
- Label mono: 35px (3.2%)

Teks Inggris biasanya lebih pendek, Indonesia lebih panjang. Setiap teks di kanvas wajib punya lebar maksimal + wrap otomatis, dan dites dengan dua bahasa.

Font dibundel via `@fontsource-variable`, tidak dari internet.

## Layout stage

- Rasio 9:16. Slide digambar di kanvas dengan koordinat logis 1080x1920, diskalakan ke ukuran layar (lihat COMPONENTS.md §5).
- Status line dan prompt bar juga digambar di kanvas supaya ikut terekam di video.
- Desktop: stage di tengah, tinggi 100dvh maksimal, latar luar `--bg` dengan blur palet agent tipis.
- Mobile: stage penuh layar.
- Zona: status line (atas, 7cqh), konten (tengah), prompt bar (bawah, 9cqh). Pita shader hidup di belakang semua zona, paling terang di 20% atas dan bawah.

## Shader

Satu fragment shader layar penuh dengan beberapa **mode** (bentuk pita). Mode dipilih per slide.

| Mode | Bentuk | Cocok untuk |
|---|---|---|
| 0 Ripple | Cincin riak dari atas dan bawah | Cover, intro, angka besar |
| 1 Bands | Pita gelombang horizontal atas/bawah | Daftar (tools, models) |
| 2 Orbit | Pusaran spiral di tengah + pita | Persona, Agent Twin |
| 3 Blobs | Gumpalan cair | Time Machine, Dev Age |
| 4 Burst | Garis memancar dari tengah | Big day, reveal |

Uniform yang dipakai: resolusi, ukuran sel, waktu, mode, fade, **energy** (0..1 dari musik), palet 5 warna, glyph atlas.

Detail implementasi: lihat fungsi `field()` dan `main()` di demo v3. Port ke WebGL2, tambahkan transisi antar mode (morph 600ms, bukan potong).

## Grain

Tekstur noise statis 256×256 dibuat di memori dari seed tetap. Renderer menggambarnya di atas shader atau gradien dengan blend `overlay` dan opasitas 0.08, sebelum konten slide dan chrome kanvas.

## Gerak (motion)

Semua animasi ditulis sebagai **fungsi waktu** di kanvas (bukan CSS keyframe), supaya bisa direkam frame per frame dan hasilnya sama dengan layar.

- **Transisi slide:** bukan sekadar crossfade. Pita "menarik" (shader fade ke 0 lalu naik lagi dengan mode baru) + konten keluar ke atas, masuk dari bawah. Durasi 600 sampai 800ms.
- **Judul:** efek ketik 28 sampai 40 ms per karakter, kursor blok berkedip.
- **Angka:** count up easeOutQuart 1.2 detik, karakter acak sebelum mendarat (efek "decode").
- **Elemen masuk:** stagger dengan delay per elemen (ms), easing easeOutCubic.
- **Reaktif musik:** `energy` dari `AnalyserNode` (rata-rata frekuensi rendah) menggerakkan kecepatan riak dan terang pita. Beat besar (cue "impact") memicu kilatan karakter.
- `prefers-reduced-motion`: shader diperlambat 4x, ketik langsung tampil, transisi fade 200ms.

## Trading Cards

- Rasio kartu 5:7, sudut membulat, border tipis warna `t`.
- Efek holo: gradien kilau mengikuti posisi kursor/gyroscope, dibuat dari karakter ASCII juga (bukan foil pelangi umum).
- Isi: nama agent/model, "rarity" berdasarkan pemakaian, 3 stat (sesi, token, tool favorit), nomor seri `#001/365`.

## Kartu Summary dan export

- Render ke canvas 1080x1920.
- Layout ringkas: angka utama, top 3, persona, Dev Age, status line terminal sebagai header.
- Watermark kecil `npx @prunelabsco/agents-wrapped` di bawah.
