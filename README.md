<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" alt="Donizetti Studio Logo" width="112" />
</p>

<h1 align="center">Donizetti Studio</h1>

<p align="center">
  Open-source macOS podcast studio combining <strong>Descript-style text editing &amp; local voice cloning</strong> with <strong>Logic Pro / Hindenburg-style multitrack recording &amp; broadcast mastering</strong> — with zero subscriptions.
</p>

---

Dedicated to **Gaetano Donizetti**, the Bergamo-born master of the human voice.

## Features

- **`Script → Voice` Mode:** Write your script and synthesize speech using your own cloned voice sample or built-in Italian preset voices (`f5-tts` / `piper-tts` locally on Apple Silicon).
- **`Record & Edit` Mode:** Multichannel live recording via native CoreAudio (`cpal` + `hound`) with per-track Record Arm (`R`) and physical channel selection (`Ch 1`, `Ch 2`, ...), plus local transcription via `mlx-whisper`.
- **Broadcast Mastering (`FFmpeg`):** One-click audio chain with High-Pass Filter (`80 Hz`), noise reduction (`afftdn`), voice EQ presets, compressor, and loudness normalization (`-16 LUFS` stereo / `-19 LUFS` mono).
- **Integrated AI Copilot:** Connect **Ollama** (100% local) or external APIs to draft scripts, clean filler words, and generate episode titles, chapters, and show notes.
- **GitHub Releases Update Checker:** Built-in version check against `Stevaz014/Donizetti-Studio` releases.

---

## Tech Stack

- **Desktop Shell & Audio Engine:** Rust + [Tauri 2](https://v2.tauri.app/) + CoreAudio (`cpal`) + FFmpeg
- **Studio UI:** React + TypeScript + Tailwind CSS
- **Local AI Sidecar (optional):** Python (`mlx-whisper`, `f5-tts`, `piper-tts`)

---

## macOS Installation (`.dmg`)

1. Download `Donizetti Studio_0.1.3_aarch64.dmg` from the [Releases](https://github.com/Stevaz014/Donizetti-Studio/releases) page.
2. Open the `.dmg` and drag **Donizetti Studio** into your *Applications* folder.

> **Apple Silicon Note (M1/M2/M3/M4):** Since the app is not yet signed with an Apple Developer ID, macOS may show *"Donizetti Studio.app is damaged and can't be opened"* on first launch. To clear the browser quarantine flag once, run in Terminal:
> ```bash
> xattr -cr "/Applications/Donizetti Studio.app"
> ```

---

## Local Development

### Prerequisites
- Node.js 20+
- Rust (`rustup` / `cargo`)
- FFmpeg (`brew install ffmpeg`)

### Run in Development
```bash
npm install
npm run tauri dev
```

### Enable Local AI Sidecar (Optional)
```bash
cd python-ai
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

### Build `.dmg` Installer
```bash
npm run tauri build -- --bundles dmg
```
The `.dmg` bundle will be generated in `src-tauri/target/release/bundle/dmg/`.

---

## Roadmap

- [ ] **Guided Voice Sampling Wizard (Descript-style):** Built-in recording modal with a guided reading script to capture a clean 15–60s personal voice sample directly in-app.
- [ ] **UI & Visual Polish:** Refined pro-audio color palette, theme customization, and enhanced waveform/timeline ergonomics.
- [ ] **Native Auto-Updater (`tauri-plugin-updater`):** In-app automatic updates via `latest.json` on GitHub Releases with signed bundles.
- [ ] **Full Multitrack Mixing Playback:** Simultaneous Web Audio / CoreAudio playback across all timeline tracks with live Mute, Solo, and Volume automation.
- [ ] **Preset Voice Preview / Test:** Quick listen button in the Voice panel to audition built-in preset voices before generating a full block.
- [ ] **In-App Model Manager:** One-click download manager for heavy local AI models (`mlx-whisper`, `f5-tts`).
- [ ] **Advanced Export:** Automatic music/intro auto-ducking and chapter metadata embedding.
