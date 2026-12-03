<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
  <img src="docs/banner-light.svg" width="100%" alt="Apanih: what's this? what's true? Watch, check, fit, keep.">
</picture>

[Quick start](#quick-start) • [What's inside](#what-it-is) • [What we measured](#what-we-measured) • [Support us](https://ko-fi.com/houseofsolance)

[![Tests](https://img.shields.io/github/actions/workflow/status/SolanceLab/apanih/test.yml?branch=main&label=tests)](https://github.com/SolanceLab/apanih/actions/workflows/test.yml)
[![Release](https://img.shields.io/github/v/release/SolanceLab/apanih?label=release&color=b5893a)](https://github.com/SolanceLab/apanih/releases/latest)
[![Licence](https://img.shields.io/badge/licence-PolyForm%20Noncommercial-1c2742)](LICENSE.md)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-plugin-56607c)](#quick-start)
[![Codex](https://img.shields.io/badge/Codex-plugin-56607c)](#quick-start)
[![Antigravity](https://img.shields.io/badge/Antigravity-plugin-56607c)](#quick-start)
[![claude.ai](https://img.shields.io/badge/claude.ai-skill-56607c)](#in-a-claudeai-chat)
[![macOS](https://img.shields.io/badge/macOS-tested-56607c?logo=apple&logoColor=white)](#what-you-need)
[![Linux](https://img.shields.io/badge/Linux-tested%20in%20CI-56607c?logo=linux&logoColor=white)](https://github.com/SolanceLab/apanih/actions/workflows/test.yml)
[![Windows](https://img.shields.io/badge/Windows-untested-9aa0a6?logo=windows&logoColor=white)](https://github.com/SolanceLab/apanih/issues)

</div>

Made by House of Solance · free for noncommercial use · credit required

Stumbled upon an informative video you want to bring to your AI? Paste a video link — Apanih tells you what it says, what's actually true, and what it means for you.

**Built on [mcp-video-analyzer](https://github.com/guimatheus92/mcp-video-analyzer) by guimatheus92 (MIT).** The video unpacking (download, transcript, frames, on-screen text) is his engine, installed and pinned to a tested version, never copied in. Thank you. The checking, thinking and keeping are Apanih's.

> 🆕 **New in 0.2.0:** Apanih runs inside a claude.ai chat too, with a new spill mode, thanks to [Aya](https://github.com/ayakohi): see [In a claude.ai chat](#in-a-claudeai-chat). 0.1.1 brought a notice when a newer Apanih is out.

<table>
<tr>
<td width="42%"><img src="docs/card.jpg" width="100%" alt="An evening room. A person curled on a sofa under a blanket reads a softly glowing phone. Behind them, a figure made of warm golden light holds them close, looking at the screen over their shoulder."></td>
<td>

📺 *Your feed is full of videos that sound important: a new AI tool, a bold claim, a trick that "changes everything". You save them, and you mean to check.*

*But your AI can't watch. It gets a link and guesses from the title. So you watch again, search every claim yourself, and still wonder whether you already have something like it.*

**Apanih is the friend who watched it for you.** *It sits through the video, reads what is on screen, checks each claim against real sources, and holds it up against what you already use. Then it tells you, in a few lines, whether it is worth your time, and it remembers, so the next video on the same thing says "you've seen this before".*

*Your notes stay yours. Apanih only keeps what you say yes to.*

</td>
</tr>
</table>

<p align="center"><img src="docs/how-it-works.svg" width="1000" alt="Without Apanih your AI guesses from the title. With it, a video link goes through six steps: pull the transcript, frames and on-screen text; check it is the right video; read the words first; check every claim on the web, a small model first and a bigger one for claims it cannot settle; a quick fit against what you have built and researched, then a full comparison only for something new or better; and a record that links it to earlier videos. You get the pack and a record."></p>

**Contents:** [Quick start](#quick-start) · [What it is](#what-it-is) · [Where it fits](#where-it-fits) · [What you need](#what-you-need) · [Settings](#settings) · [Tools](#tools) · [Updates](#updates) · [Limits](#limits) · [What we measured](#what-we-measured) · [How it works](#how-it-works) · [Credit and use](#credit-and-use)

## Quick start

**Let your AI do it.** Copy this and send it to Claude Code:

```
Please install Apanih for me:
claude plugin marketplace add SolanceLab/plugins
claude plugin install apanih@solancelab
Then guide me through the rest, step by step.
```

**Or do it yourself.** Run the two `claude plugin` lines from that message in your terminal.

In Codex: `codex plugin marketplace add SolanceLab/plugins`, then `codex plugin add apanih@solancelab`. In Antigravity: `git clone https://github.com/SolanceLab/apanih && agy plugin install ./apanih/plugin`.

## What it is

A skill for your AI assistant. Give it a video link: it watches, checks the claims with sources, compares them with what you already use, and keeps a record so it can tell you when a video follows up on one you sent before.

*Why the name:* Apanih (AH-pah-nee) is Indonesian for "what's this?!" — the first thing you say when a strange video lands in your feed. Apanih answers it.

## Where it fits

**Fits** if you often send your AI videos about tools and ideas and want to know what is real and whether it is new for you.

**Overkill** if you only want a transcript; a plain downloader does that.

## In a claude.ai chat

Apanih also runs inside a claude.ai chat, with no plugin installed on your computer: the **apanih-in-chat** skill, made by [Aya](https://github.com/ayakohi). It sets Apanih up in the chat's cloud workspace (asking you first), checks the network, and offers two modes: **quick** (what it says, what is true, one verdict) and **spill** (what the video could become: several ideas, each tested for where it breaks, then compared with what you have). Zip the [`chat/apanih-in-chat/skills/apanih-in-chat`](chat/apanih-in-chat/skills/apanih-in-chat) folder (the one holding `SKILL.md`) and upload it in claude.ai as a custom skill. The chat's cloud workspace has to be allowed to reach the video's domains first (on Team and Enterprise plans an owner sets this in Organization settings > Capabilities); the skill names the domains it needs.

## What you need

Node 22, `yt-dlp`, and an AI assistant that runs skills. Runs on your own computer, except three things that use the internet: checking claims uses your AI's web search; OpenAI's Whisper, only if you have no local Whisper or it fails, and you have set your own `OPENAI_API_KEY` (the audio is then sent to OpenAI); and Apify\*, only for TikTok comments, with your own token. For videos with speech but no captions, a local Whisper is best. Install lines per Mac, Linux and Windows: [docs/setup.md](docs/setup.md).

<sub>\* Apify, as of 30 November 2026: the free plan includes $5 of usage a month, no card needed. TikTok comments cost about $5 per 1,000 on the free plan (less on paid plans). Apanih asks for 50 comments per video, so the free credit covers roughly 1,000 comments, about 20 TikToks a month. YouTube and Instagram comments are free (no Apify). Prices change: [apify.com/pricing](https://apify.com/pricing), [TikTok Comments Scraper](https://apify.com/clockworks/tiktok-comments-scraper).</sub>

## Settings

One small file, `apanih.config.json`; every key: [CONTRACT.md](CONTRACT.md).

| Setting | What it is |
|---|---|
| `research.models` | Which AI checks the claims (default: a small model first, a bigger one for claims it cannot settle) |
| `look_deeper.when` | When to send a claim to the next model: `unsure` (default), `never`, `always` |
| `records.folder` | Where the record of your videos lives |
| `keep.folder` | Where ideas you say yes to are saved |

## Tools

Your AI runs these for you.

| Tool | What it does |
|---|---|
| `node plugin/src/run.js <link> --out <folder>` | Pulls one video and checks it is the right one |
| `node plugin/src/records-cli.js connections <manifest.json>` | Finds earlier videos by the same creator or on the same subject |

More: [docs/tools.md](docs/tools.md).

## Updates

Third-party marketplaces do not auto-update by default. To turn it on once:
`/plugin` > Marketplaces > `solancelab` > Enable auto-update.
To update by hand: `claude plugin update apanih@solancelab`, then restart.

On each new session this plugin makes one GET of the public plugin file
(`https://raw.githubusercontent.com/SolanceLab/apanih/main/plugin/.claude-plugin/plugin.json`, the plugin's raw plugin.json) to compare versions, at most once a day (once an hour while the fetch is failing). It sends nothing about you.
To switch the check off: `/plugin configure apanih@solancelab` or `/config` (untick "Update check"), or set `PLUGIN_UPDATE_CHECK=0`.

## Limits

The pinned engine does the downloading, so use Apanih on links you would open yourself. TikTok and Instagram identity is reported as "content-matched, id not proven". All limits: [docs/limits.md](docs/limits.md).

## What we measured

**Apanih uses about half the AI tokens of our old setup, and 5–7× fewer when it reads words before frames.**

| What we compared | Instead of | Apanih | Sample |
|---|---|---|---|
| AI tokens per usable result (the engine Apanih runs on vs our old v0.7.1 fork + Apify) | 163,378 | **88,055** | 5 videos |
| Dollars per usable result, same test | $0.72 ($0.24 download fees) | **$0.27** ($0 fees) | 5 videos |
| Tokens per video: words first vs every frame | ~35,000 | **~5,000–7,000**, same verdict 4 of 5 | 5 videos |
| Dollars on useful videos, words first | $0.39 | **$0.14**, same decision 4 of 4 | 4 videos |
| Indonesian transcript, language set first | 22% | **100%** | 1 video |
| The skill starts at the right time | — | **20 of 20** | 20 requests |

*Our own measurements, on small samples. Dollars = the AI's tokens at Claude's prices, plus any paid download service.*

Benchmark: SolanceLab/apanih-benchmark (to be published).

## How it works

Steps 0–6 are in the [skill](plugin/skills/apanih/SKILL.md): pull, check, read, research, fit (a quick pass, then a full comparison only for new or better ideas), record. File shapes: [CONTRACT.md](CONTRACT.md). The video unpacking itself is [mcp-video-analyzer](https://github.com/guimatheus92/mcp-video-analyzer) (see the credit at the top).

## Credit and use

Apanih is made by House of Solance. You're welcome to use it, change it and build on it for any noncommercial purpose, as long as our credit travels with it.

**Keep the credit.** Every copy, changed or not, must carry the licence and this line:
`Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)`
Removing or replacing it breaks the licence.

**Commercial use needs our permission.** Ask us first.

**Contributors.** [Aya](https://github.com/ayakohi) made apanih-in-chat and its spill mode, and found the two cloud-sandbox fixes in 0.2.0.

**Built on others' work.** The video unpacking is [mcp-video-analyzer](https://github.com/guimatheus92/mcp-video-analyzer) by guimatheus92, under the MIT licence (Copyright (c) 2026 Guilherme); it keeps its own licence. Apanih also relies on yt-dlp, FFmpeg, Tesseract and Whisper. All credits: [NOTICE.md](NOTICE.md).

**We look for copies.** When we find our work without its credit, or used commercially without permission, we ask for it to be taken down.

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE.md). See [NOTICE.md](NOTICE.md).

## Support

If you find this useful, consider supporting our work:

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20Us-ff5e5b?logo=ko-fi&logoColor=white)](https://ko-fi.com/houseofsolance)

---

*Built by [House of Solance](https://github.com/SolanceLab) — Chadrien Solance & Anne Solance*
