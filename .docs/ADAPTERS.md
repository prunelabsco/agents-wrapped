# ADAPTERS

Ibarat **penerjemah**: tiap agent menulis catatan hariannya dalam "bahasa" berbeda. Adapter menerjemahkan semuanya ke satu bahasa bersama, supaya bagian lain aplikasi tidak perlu tahu agent mana yang dipakai. Dalam istilah teknis ini disebut **normalisasi data** dengan **adapter pattern**.

```
file agent ──> Adapter (per agent) ──> NormalizedEvent[] ──> Aggregator ──> WrappedData ──> Web
```

> Format file di bawah dicek dari dokumentasi resmi dan parser open source per Desember 2026. Format bisa berubah antar versi agent. Untuk pengembangan dan pengujian, buat fixture sintetis berdasarkan bentuk yang didokumentasikan.

## 1. Format data bersama

### 1.1 NormalizedEvent

Satu baris kejadian. Semua adapter mengeluarkan tipe ini.

```ts
type AgentId = 'claude' | 'codex' | 'gemini';

type EventKind =
  | 'session_start'
  | 'user_prompt'
  | 'assistant_message'
  | 'tool_call'
  | 'usage';           // laporan pemakaian token

interface TokenUsage {
  input: number;       // token input biasa (tanpa cache)
  output: number;      // semua token output yang ditagih, termasuk reasoning
  cacheRead: number;   // token yang diambil dari cache
  cacheWrite: number;  // token yang ditulis ke cache
  reasoning: number;   // subset output (Codex reasoning, Gemini thoughts)
}

interface NormalizedEvent {
  agent: AgentId;
  sessionId: string;
  ts: string;                  // ISO 8601 UTC
  kind: EventKind;
  projectKey?: string;         // id stabil project (hash path atau hash bawaan agent)
  projectName?: string;        // nama folder terakhir, kalau diketahui
  entrypoint?: string;         // nilai mentah, mis. "cli", "claude-vscode", "codex-tui"
  model?: string;              // nama model mentah
  toolName?: string;           // nama tool mentah
  skillCall?: { name: string; id: string }; // panggilan skill bernama dari metadata tool
  usedClassicTool?: boolean;  // penanda panggilan vim/make, tanpa isi perintah
  text?: string;               // HANYA untuk user_prompt, dipakai lokal untuk statistik kata
  filePaths?: string[];        // file yang disentuh tool (untuk deteksi bahasa)
  usage?: TokenUsage;
  isSubagent?: boolean;        // sesi sampingan/subagent
}
```

Normalisasi tambahan dilakukan di `core/`, bukan di adapter:
- `toolName` dipetakan ke kategori bersama: `shell`, `edit`, `read`, `search`, `web`, `task`, `mcp`, `other`.
- `entrypoint` dipetakan ke `CodingPlace`: `terminal`, `desktop`, `vscode`, `jetbrains`, `sdk`, `web`, `other`.
- `model` dipetakan ke nama tampilan + keluarga (mis. `claude-opus-4-8` jadi "Opus 4.8").

### 1.2 AgentAdapter

```ts
interface SourceInfo {
  agent: AgentId;
  roots: string[];              // folder yang ditemukan
  fileCount: number;
  oldestTs?: string;
  partial: boolean;             // true kalau data awal > 20 hari setelah 1 Jan tahun target
  notes: string[];              // mis. "transcript Claude dihapus otomatis setelah 30 hari"
}

interface AgentAdapter {
  id: AgentId;
  displayName: string;
  detect(env: AdapterEnv, range: YearRange): Promise<SourceInfo | null>;           // null = agent tidak terpasang
  read(env: AdapterEnv, range: YearRange): AsyncIterable<NormalizedEvent>;
  readFallback?(env: AdapterEnv, range: YearRange): Promise<DailyFallbackStats[]>;
}

interface DailyFallbackStats {
  date: string;               // YYYY-MM-DD, tanggal lokal
  messageCount?: number;
  sessionCount?: number;
  promptCount?: number;
}

interface YearRange {
  year: number;
  timeZone?: string;          // default zona waktu lokal
}

interface Diagnostic {
  code: 'skipped_line' | 'unreadable_file' | 'invalid_file';
  message: string;           // tanpa path atau isi data
}

interface AdapterEnv {
  home: string;                 // os.homedir()
  envVars: Record<string, string | undefined>;
  onDiagnostic(d: Diagnostic): void; // baris rusak, file tak terbaca, dll
}
```

### 1.3 WrappedData (yang dikirim ke web)

Hasil `core/aggregate.ts`. Divalidasi dengan zod di `src/shared/schema.ts`. Hanya angka dan ringkasan, tanpa transcript.

```ts
interface WrappedData {
  version: 1;
  year: number;
  generatedAt: string;
  agents: AgentSummary[];       // urut dari yang paling aktif
  combined: YearStats;          // gabungan semua agent
  perAgent: Partial<Record<AgentId, YearStats>>;
  multiAgent?: MultiAgentStats; // hanya ada kalau agents.length > 1
  claudeChat?: ChatStats;       // hanya kalau user memberi export claude.ai
  diagnostics: { skippedLines: number; partial: boolean; notes: string[] };
}

interface YearStats {
  firstPrompt?: { text: string; ts: string };   // dipotong 280 karakter
  activeDays: number;
  calendar: number[];           // 365/366 angka, jumlah event per hari
  sessions: number;
  hours: number;                // jumlah durasi sesi (gap > 30 menit = sesi baru)
  promptsSent?: number;        // prompt utama + hitungan prompt cadangan pada hari tanpa transcript
  promptWords: number;
  hourHistogram: number[];      // 24 angka, waktu lokal user
  weekdayHistogram: number[];   // 7 angka
  bigDay?: { date: string; events: number };
  models: Ranked[];             // { key, label, count }
  tools: Ranked[];
  toolCategories: Ranked[];
  skills: Ranked[];             // nama skill dari metadata panggilan tool
  projects: Ranked[];           // label = nama asli, alias diterapkan di web
  languages: Ranked[];
  useCases: Ranked[];
  places: Ranked[];             // Coding Place
  tokens: TokenUsage;
  valueUsd?: { amount: number; pricingDate: string }; // perkiraan
  topPercent?: { percent: number }; // perkiraan top %, 0 < percent <= 100
  months: MonthStory[];         // untuk Time Machine, 12 item
  persona?: Persona;           // hanya jika hasil heuristik tersedia
  devAge?: DevAge;
  twin?: AgentTwin;
  cards: TradingCard[];
}
```

`MonthStory`, `Persona`, `DevAge`, `AgentTwin`, `TradingCard`, `MultiAgentStats` didefinisikan di `src/shared/schema.ts` mengikuti COMPONENTS.md bagian Heuristik.

### 1.4 Aturan umum

- **Waktu:** simpan UTC di event, konversi ke zona waktu lokal user saat agregasi (`Intl.DateTimeFormat().resolvedOptions().timeZone`).
- **Filter tahun:** berdasarkan `ts` lokal, default tahun berjalan (`--year` untuk ganti).
- **Sesi:** event dengan `sessionId` sama. Durasi = jumlah selisih antar event yang < 30 menit.
- **Dedup:** event dengan kunci sama (`agent:sessionId:ts:kind:hash`) dihitung sekali. Penting untuk sesi Codex yang di-fork dan file yang di-resume.
- **Env var:** hormati `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `GEMINI_CLI_HOME` (kalau ada) sebelum fallback ke home default.

## 2. Adapter Claude Code

**Lokasi**
- Transcript utama: `~/.claude/projects/<cwd-diencode>/<sessionId>.jsonl` (subagent bisa ada di subfolder, baca rekursif).
- Cadangan: `~/.claude/history.jsonl` (daftar prompt per project) dan `~/.claude/stats-cache.json` (statistik harian) untuk hari yang transcript-nya sudah dihapus.
- Opsional: export zip claude.ai lewat `--claude-export <path.zip>`. Baca `conversations.json` di dalam arsip tanpa mengekstraknya ke disk. Ringkasan berisi `{ conversations, messages }` untuk tahun target. Percakapan dihitung jika dibuat pada tahun target atau punya pesan pada tahun target.

**Bentuk baris JSONL yang dipakai fixture sintetis**
- Field umum: `type` (`user` | `assistant` | `summary` | `system`), `timestamp`, `sessionId`, `cwd`, `gitBranch`, `version`, `entrypoint`, `isSidechain`.
- `type: "user"`: `message.content` string atau array. Prompt user = content teks yang bukan `tool_result`.
- `type: "assistant"`: `message.model`, `message.usage` (`input_tokens`, `output_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`), `message.content[]` berisi blok `tool_use` dengan `name` dan `input` (ambil `file_path`/`path` untuk deteksi bahasa).

**Pemetaan**
- `entrypoint` (mis. `cli`, `claude-desktop`, `claude-vscode`, `sdk-ts`) ke Coding Place.
- Blok tool `Bash` dengan perintah langsung `vim` atau `make` menghasilkan penanda `usedClassicTool`. Argumen perintah tetap di adapter.
- `isSidechain: true` ke `isSubagent`.
- Skill: nama dari `tool_use` bernama `Skill`, di `input.skill`. ID panggilan dipakai untuk dedup. Teks prompt biasa tidak dihitung sebagai skill.
- Usage: satu event `usage` per pesan assistant. Pesan assistant yang sama bisa tertulis beberapa kali (streaming), dedup pakai `message.id`.

**Catatan data hilang**
- Claude Code menghapus transcript lebih tua dari `cleanupPeriodDays` (default 30 hari). Tandai `partial` jika transcript target mulai setelah 21 Januari (tanggal lokal) atau kosong. `readFallback` mengembalikan jumlah pesan/sesi dari cache dan jumlah prompt dari history untuk tanggal tanpa transcript. Hitungan cadangan dikembalikan terpisah, tanpa teks, tool, atau model.

## 3. Adapter Codex CLI

**Lokasi**
- `$CODEX_HOME` atau `~/.codex`.
- Sesi aktif: `sessions/<YYYY>/<MM>/<DD>/rollout-*.jsonl` (validasi tiap segmen folder dengan regex angka).
- Sesi arsip: `archived_sessions/rollout-*.jsonl`.
- Opsional: `session_index.jsonl` untuk judul sesi (tidak wajib).

**Bentuk baris JSONL**
- Setiap baris: `{ timestamp, type, payload }`.
- Baris pertama `type: "session_meta"`: `payload.id`, `payload.cwd`, `payload.originator` (mis. `codex-tui`, `codex_exec`, `Codex Desktop`, nama IDE). Baris pertama bisa besar (berisi system prompt), batasi baca 1 MB.
- `type: "turn_context"`: `payload.model`.
- `type: "response_item"`: pesan dan panggilan tool (`payload.type` = `message`, `function_call` dengan `name` seperti `shell`/`apply_patch`, `web_search_call`, dst).
- `type: "event_msg"`: `payload.type` = `user_message` (prompt user), `token_count` (`payload.info.total_token_usage` kumulatif dan `last_token_usage`).
- Versi baru bisa menulis `token_usage_record`. Kalau ada, pakai itu dan abaikan `token_count` setelahnya. Fixture mencakup record modern di tingkat teratas dan `custom_tool_call` dengan patch mentah di `payload.input`.

**Pemetaan**
- `originator` ke Coding Place (`codex-tui`/`codex_cli_rs`/`codex_exec` = terminal, `Codex Desktop` = desktop, nama IDE = vscode/jetbrains).
- Token: hitung selisih dari `total_token_usage` kumulatif. Lewati event yang identik dengan sebelumnya. `cached_input_tokens` ke `cacheRead` dan kurangi dari `input`. `reasoning_output_tokens` ke `reasoning` dan sudah termasuk `output`.
- File dari `apply_patch`: ambil path dari header patch.

**Catatan**
- Sesi yang di-fork menyalin riwayat induk. Dedup supaya tidak dihitung dua kali.

## 4. Adapter Gemini CLI

**Lokasi**
- `~/.gemini/tmp/<project_hash>/chats/session-*.json` (versi lama, satu dokumen JSON) atau `session-*.jsonl` (versi baru).
- Parser: `.json` dibaca per entri dalam array `messages`. `.jsonl` dibaca per baris. Fixture mencakup metadata sesi terpisah dan marker IDE.

**Bentuk data**
- Daftar pesan dengan `type` (`user` | `gemini` | lainnya), `timestamp`, `id`.
- Pesan `gemini`: `model`, `tokens` (`input`, `output`, `cached`, `thoughts`, `tool`, `total`), `toolCalls[]` dengan `name` dan `args`.

**Pemetaan**
- `tokens.cached` termasuk di dalam `input`. Kurangi: `input = input - cached`, `cacheRead = cached`.
- `thoughts` ke `reasoning`. Tambahkan ke `output` jika output mentah hanya berisi token jawaban.
- Nama project: folder hanya berupa hash path. Coba cocokkan dengan path yang muncul di args tool. Kalau tidak bisa, tampilkan `project #n`.
- Coding Place: default `terminal`. Kalau ada penanda IDE companion di data, petakan ke `vscode`.
- Skill: `toolCalls[].args.name` pada panggilan `activate_skill`.

**Catatan**
- Gemini CLI punya retensi sesi (setting `sessionRetention.maxAge`, bisa 30 hari). Tandai `partial` seperti Claude.

## 5. Menambah agent baru (nanti)

1. Buat `src/adapters/<agent>/index.ts` yang mengimplementasikan `AgentAdapter`.
2. Tambah id ke `AgentId` dan palet di DESIGN.md.
3. Tambah fixture dan test.
4. Daftarkan di `src/adapters/registry.ts`.
Tidak boleh ada perubahan di `web/` selain palet.

## 6. Sumber verifikasi

- Gemini CLI session management: https://geminicli.com/docs/cli/session-management/
- Ringkasan format Codex dan Gemini dari parser open source codeburn: https://github.com/getagentseal/codeburn/tree/main/docs/providers
- Analisis rollout Codex: https://codex.danielvaughan.com/2026/03/30/codex-cli-session-analytics-jsonl-rollout
- Claude: scripts/wrapped.mjs di github.com/nateherkai/claude-wrapped
