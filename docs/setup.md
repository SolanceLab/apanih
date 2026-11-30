# Setup

## What you need

Node 22, `yt-dlp` and `npx`, and an AI assistant that can run the skill. Optional: an Apify token for TikTok comments.

**Speech-to-text (Whisper), for videos with speech but no captions.** The pinned engine uses captions when the video has them. When it has none, it transcribes the audio with a local Whisper if it finds one; without one, the transcript can come back empty even though the video has speech. The engine looks for the `WHISPER_BIN` environment variable, then `whisper` on your PATH. Install one:

- Mac: `brew install openai-whisper`
- Linux: `pipx install openai-whisper` (needs `ffmpeg`)
- Windows: `pip install openai-whisper` (needs `ffmpeg`)

Check with `whisper --help`. If it lives elsewhere, set `WHISPER_BIN` to its full path.

**Audio can leave your machine.** If local Whisper is missing or fails and `OPENAI_API_KEY` is set in your environment, the pinned engine sends the audio to OpenAI's Whisper API. For local-only runs, start Apanih with that variable unset, for example `env -u OPENAI_API_KEY node plugin/src/run.js <url> --out <dir>`, and keep it out of the assistant's environment.

