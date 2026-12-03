# Notices

Apanih is licensed under the PolyForm Noncommercial License 1.0.0 (see LICENSE.md), with this required notice:

Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)

## Third-party code

None is included in this repository. Third-party parts keep their own licences; the PolyForm licence does not apply to them. If any code from mcp-video-analyzer is ever copied into this repository, it stays under its MIT licence and is marked as such in the file and listed here.

## Third-party tools

These are installed or run separately. Apanih does not ship them.

- **mcp-video-analyzer** by guimatheus92. MIT License · Copyright (c) 2026 Guilherme. Installed as a pinned dependency (v0.12.0), not included. It does the video extraction. https://github.com/guimatheus92/mcp-video-analyzer
- **yt-dlp**: Unlicense. Installed by the user; reads video details and free comments.
- **FFmpeg**: LGPL/GPL, depending on the build. Used through the engine; installed by the user.
- **Tesseract**: Apache-2.0. Used through tesseract.js inside the engine, to read text on screen.
- **Whisper**: MIT. Installed by the user; turns speech into text.

## Credits

- `Aya` ([@ayakohi](https://github.com/ayakohi)) made apanih-in-chat (the claude.ai chat skill in the chat folder) and its spill mode, and found the cloud-sandbox fixes and the wordless-clip limit in 0.2.0.
