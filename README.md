# dsh-nk-sound

A notification sound for the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) Web GUI: hear when a turn finishes, even when the tab is in the background.

> **Fork & attribution**: this is a fork of [yuunisan/dsh-plugin-sound](https://github.com/yuunisan/dsh-plugin-sound) (v0.1.5, MIT). It keeps the original turn-finish trigger, policy switches, and bring-your-own-sound support, and replaces the single built-in chime with a **preset bank** of six synthesized sounds (ding-dong doorbell default), updated for current DSH releases. All credit for the original design belongs to its author.

## Sounds

Every built-in sound is synthesized in the page with the Web Audio API — the package ships **no audio bytes**, so there is nothing to license and nothing to download. All are short (under ~0.7 s).

| Preset | What it is |
| --- | --- |
| **Ding-dong** *(default)* | Descending two-tone doorbell with a soft bell shimmer |
| Pop | Rising-falling bubble-pop blip |
| Bubble | Upward "blop" with a tiny glint |
| Sparkle | Four quick high pings climbing an octave |
| Chirp | Two bird-like double chirps |
| Coin | Gentle two-note step up |

Pick one in the settings panel (each row has a ▶ preview button), or bring your own:

- **Imported file** — WAV / OGG / MP3 (≤ 2 MB, ≤ 3 s), stored in browser storage only.
- **Direct audio URL** — https links (plain http only for localhost); a dead URL falls back to the selected preset rather than silence.

## When it rings

The trigger is the Host's own turn-finish status push — the same signal behind the completion badge — so it fires once per prompt. Three policy switches keep it polite:

- Only when the window is **not focused** (default on).
- Only for the **main session**, never background subagent sessions (default on).
- Skip turns **shorter than N seconds** (default 2 s).

## Install

Requires DSH 0.4.x (0.4.0-rc.1 or newer).

```bash
dsh plugin add github:AnthonyMura/dsh-nk-sound
```

Then refresh the Web GUI (Ctrl+Shift+R). A bell button appears at the right edge, vertically centered; click it for the settings panel (master switch, source, preset, volume, policy, Test sound).

## Notes

- The settings panel renders in its own shadow root, so it carries no styles into the host page and depends on no DSH slot ids.
- You are responsible for the rights to any audio you import or link; nothing is uploaded anywhere.
- Built from TypeScript sources with `tsdown`; `lib/` is committed so GitHub installs need no build step.

## License

MIT — see [LICENSE](./LICENSE) (original copyright © yuunisan, retained per MIT terms).
