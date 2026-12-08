# Agents Wrapped

Agents Wrapped turns a year of local Claude Code, Codex, and Gemini CLI activity into a vertical story. See when you worked, which models and tools you used, how your habits changed month by month, and which fictional developer archetype fits your work.

[Bahasa Indonesia](README.id.md)

## Try it

Use Node.js 22 or later. Nothing to install first. This builds a recap from the history on your own machine.

```sh
npx @prunelabsco/agents-wrapped
```

The CLI checks for known agent commands and history folders, then asks which histories to read before opening the token-protected viewer on `127.0.0.1`. Use `--agent` to choose ahead of time, including in scripts. OpenCode can be detected in your PATH and currently has no recap adapter. The default year is the current local year.

To look around first, run the demo. It uses bundled synthetic data.

```sh
npx @prunelabsco/agents-wrapped --demo
npx @prunelabsco/agents-wrapped --demo --agent claude --lang id
```

### Or ask your coding agent

Paste this into Claude Code, Codex, or Gemini CLI.

```text
Run Agents Wrapped on my local history. Check that Node.js is 22 or later, then run `npx -y @prunelabsco/agents-wrapped --agent claude,codex,gemini`, keeping only the agents I use. It starts a local viewer, so run it in the background, keep it running, and give me the full URL it prints. Don't read or upload my history files yourself.
```

| Option                               | What it does                                                        |
| ------------------------------------ | ------------------------------------------------------------------- |
| `--year 2026`                        | Select a recap year.                                                |
| `--agent claude,codex,gemini`        | Choose which agents to scan.                                        |
| `--lang en` or `--lang id`           | Choose the initial viewer language.                                 |
| `--hide-projects`                    | Start with project aliases enabled in the viewer and export dialog. |
| `--claude-export path/to/export.zip` | Add Claude.ai conversation and message counts from your own export. |
| `--json path/to/recap.wrapped.json`  | Write aggregate data to a new file and skip the viewer.             |
| `--no-open`                          | Print the viewer URL so you can open it manually.                   |
| `--port 7072`                        | Bind the viewer to a specific local port.                           |

### Run from source

To try a local checkout, install the pinned dependencies and build first.

```sh
pnpm install --frozen-lockfile
pnpm build
node dist/cli.js --demo --port 7072
```

## Watch and share

Tap either side or use the arrow keys to move. Hold a navigation area or press Space to pause. Use **Auto-play** to play through the story, and **Sound** to turn on the generative soundtrack. If more than one agent contributed, the filter and the final slide let you open each agent’s recap.

Use **Export** to preview a portrait Story MP4, a single-slide MP4, a short GIF, or a PNG card. Story includes selected highlights and runs for up to 60 seconds. Supported browsers produce H.264 video with optional AAC sound. Other browsers can record in real time in a compatible format. Trading Cards can also be downloaded individually from their slide. The project alias option skips the first prompt in Story and hides its text in single-slide exports.

| Trading Card                                              | Time Machine                                                                     |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| ![Trading Card in the local viewer](.docs/media/demo.png) | ![Time Machine cycling through synthetic monthly activity](.docs/media/demo.gif) |

The app processes history on your machine. The viewer receives aggregates and a short first-prompt excerpt. A JSON export can contain the excerpt and project labels. Figures are based on available records, so deleted or missing history can leave gaps. Rankings, Dev Age, and Agent Twin are estimates or playful interpretations.

Claude Code deletes CLI session transcripts older than 30 days by default, so a recap may only cover the last month. Sessions from the Claude desktop app are kept. To keep more history from now on, set `cleanupPeriodDays` in `~/.claude/settings.json`, for example to `365`. Transcripts that were already deleted cannot be recovered.

## Development

`pnpm dev` runs the synthetic viewer on `127.0.0.1:7072`. Open `/?demo` for Claude or `/?demo=multi` for all three agents. Run `pnpm lint`, `pnpm test`, `pnpm build`, and `pnpm e2e` to verify changes. The MP4 playback tests require Chromium with H.264 and AAC encoding support.

[MIT license](LICENSE)
