# Donizetti Studio

> Studio di produzione podcast open-source per macOS: **editing da testo e voice cloning** stile Descript unito a **timeline multitraccia e mastering broadcast** stile Hindenburg, senza abbonamenti.

Dedicato a **Gaetano Donizetti**, maestro bergamasco della voce umana.

---

## Funzionalità principali (Architettura)

- **Modalità `Script → Voce`:** Scrivi lo script e genera il parlato con la tua voce campionata (in locale su Apple Silicon o tramite API BYOK opzionale).
- **Modalità `Registra & Edita`:** Trascrizione sincronizzata con `whisper.cpp` / `mlx-whisper`, pulizia rapida di silenzi e filler words, tagli audio direttamente dal testo.
- **Mastering Broadcast (`FFmpeg`):** Riduzione rumore, High-Pass Filter, EQ vocale, compressore e normalizzazione automatica a **-16 LUFS** (stereo) / **-19 LUFS** (mono).
- **AI Copilot Integrato:** Supporto a **Ollama** (locale) o API esterne per generare scalette, titoli, capitoli e show notes.

---

## Stack Tecnologico

- **Desktop & Audio Engine:** Rust + [Tauri 2](https://v2.tauri.app/) + FFmpeg
- **Interfaccia Studio:** React + TypeScript + Tailwind CSS
- **Motore AI Locale (opzionale):** Python Sidecar (MLX / Whisper / F5-TTS / Fish Speech)

---

## Sviluppo locale (macOS Apple Silicon)

### Prerequisiti
- Node.js 20+
- Rust (`rustup` / `cargo`)
- FFmpeg (`brew install ffmpeg`)

### Avvio in sviluppo
```bash
npm install
npm run tauri dev
```

### Generazione installer `.dmg`
```bash
npm run tauri build
```
Il file `.dmg` verrà generato in `src-tauri/target/release/bundle/dmg/`.

---

## Roadmap

- [ ] **Aggiornamento automatico nativo (`tauri-plugin-updater`):** sostituzione automatica dell'app in-app tramite `latest.json` su GitHub Releases e firma crittografica dei pacchetti.
- [ ] **Riproduzione multitraccia sincronizzata:** playback diretto delle tracce registrate, importate e sintetizzate con Mute, Solo e Volume in tempo reale.
- [ ] **Model Manager in-app:** download guidato con un clic dei modelli AI locali (`mlx-whisper`, `f5-tts`, `piper-tts`).
- [ ] **Esportazione avanzata:** auto-ducking automatico della sigla e scrittura capitoli nei metadati del file finale.

