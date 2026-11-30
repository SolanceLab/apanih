# Apanih contract

## Doors it offers

| Door | What it answers |
|---|---|
| `node plugin/src/run.js <url> --out <dir>` | Pulls one video into `<dir>`. Prints one JSON line `{ok, out, language, label, failed}`. Exit 0 = accuracy check passed, 2 = check failed (bundle kept), 1 = error. `<dir>` must be new or empty and not writable by others. |
| `node plugin/src/records-cli.js connections <manifest.json>` | Reads the records and prints follow-up, related and pattern links for that video (JSON). |
| `node plugin/src/records-cli.js append <entry.json>` | Appends one entry to the records log. Prints the stored entry (JSON). |
| `plugin/skills/apanih/SKILL.md` | The steps 0-6 an AI assistant follows. |

## Data it owns

| File | What is in it |
|---|---|
| `<dir>/manifest.json` | `requested_url`, `engine_version`, `language`, `ocr_language`, `meta` (url, id, extractor, uploader, title, description, ...), `accuracy` (`ok`, `label`, `checks[]`), `transcript_check` (`verdict`), `transcript_trusted`, `comments` (`status`, `source`, `count_on_platform`, `returned`), `bundle`, `frames_attached`, `thin`, `files`, `started_at`, `finished_at`. |
| `<dir>/bundle.md` | The reading sheet: video details, transcript, screen text, frames, comments, accuracy result. |
| `<dir>/analyzer.json`, `engine.log`, `comments.json` | Raw engine result, engine log, fetched comments. |
| `<records folder>/` | An owner-only, append-only log of one entry per video: `url`, `id`, `extractor`, `uploader`, `title`, `topic_words`, `verdict`, `verdict_reason`, `pack`, optional `potential` and `revisit_when`. |
| `<keep folder>/` | Where ideas the user keeps are written. |

## Settings and secrets it needs

Named here, never valued. Settings are read from `apanih.config.json` (or the path in `APANIH_CONFIG`) as data only.

| Name | What it is |
|---|---|
| `research.models` | List of 1-5 model names for research. Default `["haiku", "sonnet"]`. The research worker's tools are fixed in code and cannot be set. |
| `look_deeper.when` | `unsure`, `never` or `always`. Default `unsure`. |
| `records.folder` | Where the records log lives. Default `./apanih-records`. |
| `keep.folder` | Where kept ideas go. Default `./apanih-ideas`. |
| `APANIH_CONFIG` | Path to the settings file. |
| `APANIH_NPX`, `APANIH_YTDLP` | Use other `npx` or `yt-dlp` binaries. |
| `APANIH_APIFY_TOKEN` / `APIFY_TOKEN` | Optional. Lets TikTok comments be fetched through Apify. |
