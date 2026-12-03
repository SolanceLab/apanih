# Changelog

## 0.2.0

- **Apanih in a claude.ai chat.** A new skill, apanih-in-chat (in `chat/`), runs Apanih inside a claude.ai chat's cloud workspace: it checks the network first, asks before installing, and works around the blocked on-screen-text language files. It adds **spill mode**: several different ideas for what a video could become, each tested for where it breaks and what it costs, a second model's check when one is reachable (or a plain "single-model" line), and comparison with your tools last. Made by Aya ([@ayakohi](https://github.com/ayakohi)).
- **Known limit, written down.** Short wordless clips whose caption is mostly hashtags fail the same-video check by design; see [docs/limits.md](docs/limits.md). Found by Aya.

## 0.1.1

- **Update notice.** On a new session Apanih says when a newer version is out. It asks GitHub once a day for the version number only and sends nothing about you. Turn it off in the plugin settings or with `PLUGIN_UPDATE_CHECK=0`.

## 0.1.0 (unreleased)

First version, built in pieces:

- **a. Accuracy check and pinned engine.** A thin wrapper around mcp-video-analyzer v0.12.0 reads the video's language first, then checks the result is the right video before anything uses it.
- **b. Junk guard.** A transcript that looks like noise is marked untrusted; the bundle is kept.
- **c. Comments.** YouTube and Instagram through yt-dlp; TikTok through Apify only when allowed.
- **d. Text-first reading.** The reading sheet puts the transcript and screen text first.
- **e. The skill.** Steps 0-6: research with cited verdicts, a two-pass fit check, and a record of every video with follow-up, related and pattern lines. Settings live in one small file.
- **e2. Public skill and plugin.** The skill, a consistency test and a trigger-eval suite (20 cases).

Fixes on 30 Nov:

- Related matching finds a same-video-subject match.
- The reading sheet drops screen-text noise lines and reports how many.
- The records folder refuses hard links, non-plain logs and folders others can write to.
- The output folder must be empty, owned by you and not writable by others.

Known limits are in the README.
