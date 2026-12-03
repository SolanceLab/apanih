# Known limits


- **Downloads are done by the pinned engine,** not by Apanih. Apanih checks the link you give it; it cannot police the engine's own network requests.
- **The link check is not network protection.** It reads the host name only; a public-looking name can still point at a private address, and redirects are followed by the engine. Run Apanih only on links you would open yourself. (Planned: resolve the address and refuse private ranges before fetching.)
- **Same-video proof:** for TikTok and Instagram the pinned engine does not return the video id it resolved, so Apanih reports the identity as "not proven" and relies on a content check (the video's title and caption words must appear in what was transcribed or read on screen).
- **Wordless clips:** because of that content check, a short TikTok or Instagram clip with no speech and almost no on-screen text, whose caption is mostly hashtags, fails by design (exit 2): too few caption words can be found. Example: a 13-second clip with no speech and the caption "Crazy in dummy #samsung #zflip6 #viral #hinge #fyp" matched 1 of 6 words. Found by Aya, 3 Dec 2026.
- **macOS folder ACLs:** Apanih refuses output folders others can write to by their mode bits, but does not read macOS ACLs. Use a folder only you can write to.
- **The records folder** is checked for symlinks before anything is created, and the log is kept owner-only. If someone else can rename folders on the path while Apanih runs, a record could still land outside it: keep the records folder somewhere only you can write to.
- **Screen-text noise filter:** lines that are mostly single letters or bare number grids are dropped before the AI reads them (the sheet says how many). Known misses: a unit written with a space before a symbol ("20 °C"), and numbers in non-Latin digit scripts ("१२० FPS"); such a line may be dropped.

- **Deep research mode may send claim text to research helpers.** In deep mode the claims being checked can be passed to separate research helpers, in addition to your AI's own web search.
