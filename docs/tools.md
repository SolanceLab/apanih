# Tools

## Tools

- `node plugin/src/run.js <url> --out <dir>`: pull one video.
- `node plugin/src/records-cli.js connections|append <file>`: read and write the records.

### Run by hand

```
node plugin/src/run.js <url> --out <dir>
```

Needs Node 22, `yt-dlp` and `npx`. It reads the video's language first, runs the pinned engine, then checks the result is the right video before anything uses it. Writes `manifest.json`, `analyzer.json` and `engine.log` to `<dir>`. Exit 0 = check passed, 2 = check failed (bundle kept), 1 = error.

The link is checked to be a public http(s) link. Apanih does not police downloads: the pinned engine does its own fetching and Apanih cannot limit where it connects. Use it on links you trust. Apanih's own `yt-dlp` call ignores your yt-dlp config.

Set `APANIH_NPX` or `APANIH_YTDLP` to use other binaries.

