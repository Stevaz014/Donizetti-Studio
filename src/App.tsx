import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { TopBar } from "./components/TopBar";
import { ScriptEditor } from "./components/ScriptEditor";
import { Timeline } from "./components/Timeline";
import { Inspector } from "./components/Inspector";
import { SettingsModal } from "./components/SettingsModal";
import { checkForUpdates, UpdateCheckResult } from "./utils/updater";
import {
  AiSettings,
  AudioInputDeviceInfo,
  AudioTrack,
  EnvStatus,
  InspectorTab,
  MasteringSettings,
  ScriptBlock,
  StudioMode,
  VoiceProfile,
} from "./types/studio";

const INITIAL_BLOCKS: ScriptBlock[] = [
  {
    id: "b1",
    speaker: "Stefano (Voce AI)",
    source: "ai-voice",
    startTime: 0,
    endTime: 12,
    text: "Benvenuti in una nuova puntata! Oggi vi racconto come ho sostituito tre abbonamenti costosi costruendo il mio studio podcast personale.",
  },
  {
    id: "b2",
    speaker: "Stefano (Registrato)",
    source: "recorded",
    startTime: 12,
    endTime: 28,
    hasFillers: true,
    text: "Ehm, la cosa più comoda è poter scrivere un testo e generare la voce campionata, oppure registrare dal vivo e tagliare le pause direttamente dal testo.",
  },
  {
    id: "b3",
    speaker: "Stefano (Voce AI)",
    source: "ai-voice",
    startTime: 28,
    endTime: 42,
    text: "E infine con un clic applichiamo riduzione rumore, compressore vocale e normalizzazione a -16 LUFS.",
  },
];

const INITIAL_TRACKS: AudioTrack[] = [
  {
    id: "t1",
    name: "Voce Principale",
    role: "voice",
    color: "#d4a853",
    muted: false,
    solo: false,
    recordArmed: true,
    inputChannel: 0,
    volume: 90,
    waveform: [
      0.3, 0.7, 0.85, 0.5, 0.2, 0.6, 0.9, 0.75, 0.4, 0.15, 0.55, 0.8, 0.92,
      0.6, 0.35, 0.25, 0.7, 0.88, 0.65, 0.45, 0.8, 0.72, 0.5, 0.3, 0.6, 0.85,
      0.7, 0.4, 0.2, 0.55, 0.78, 0.62, 0.35, 0.2, 0.5, 0.75,
    ],
  },
  {
    id: "t2",
    name: "Ospite / Intervista",
    role: "guest",
    color: "#4ea898",
    muted: false,
    solo: false,
    recordArmed: true,
    inputChannel: 1,
    volume: 85,
    waveform: [
      0.1, 0.1, 0.12, 0.1, 0.4, 0.7, 0.65, 0.3, 0.1, 0.1, 0.1, 0.1, 0.55, 0.8,
      0.72, 0.45, 0.2, 0.1, 0.1, 0.1, 0.12, 0.6, 0.75, 0.5, 0.2, 0.1, 0.1,
      0.1, 0.45, 0.68, 0.52, 0.25, 0.1, 0.1, 0.1, 0.1,
    ],
  },
  {
    id: "t3",
    name: "Sigla & Musica",
    role: "music",
    color: "#6b8cae",
    muted: false,
    solo: false,
    recordArmed: false,
    inputChannel: 0,
    volume: 35,
    autoDucking: true,
    waveform: [
      0.85, 0.9, 0.88, 0.75, 0.35, 0.22, 0.2, 0.2, 0.22, 0.2, 0.2, 0.2, 0.2,
      0.22, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.22, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2,
      0.2, 0.2, 0.2, 0.3, 0.55, 0.78, 0.88, 0.82, 0.6,
    ],
  },
];

const INITIAL_VOICES: VoiceProfile[] = [
  {
    id: "v1",
    name: "Stefano (Voce Principale)",
    category: "personal",
    language: "Italiano",
    engine: "local-f5-tts",
    sampleDurationSec: 32,
  },
  {
    id: "v2",
    name: "Stefano (Narratore Caldo)",
    category: "personal",
    language: "Italiano",
    engine: "local-fish-speech",
    sampleDurationSec: 45,
  },
  {
    id: "preset-paola",
    name: "Paola — Studio Femminile",
    category: "preset",
    language: "Italiano",
    engine: "local-piper",
    presetId: "it_IT-paola-medium",
    sampleDurationSec: 0,
    description: "Voce chiara per intro, citazioni e annunci (Piper ONNX)",
  },
  {
    id: "preset-riccardo",
    name: "Riccardo — Speaker Radio",
    category: "preset",
    language: "Italiano",
    engine: "local-piper",
    presetId: "it_IT-riccardo-x_low",
    sampleDurationSec: 0,
    description: "Timbro maschile veloce per stacchi e rubriche (Piper ONNX)",
  },
];

interface RecordedTrackResult {
  track_id: string;
  channel_index: number;
  file_path: string;
  duration_secs: number;
}

interface AudioMetadata {
  duration_secs: number;
  sample_rate: number;
  channels: number;
  codec: string;
}

interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export function App() {
  const [mode, setMode] = useState<StudioMode>("script-to-voice");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("voice");
  const [blocks, setBlocks] = useState<ScriptBlock[]>(INITIAL_BLOCKS);
  const [activeBlockId, setActiveBlockId] = useState<string | null>("b1");
  const [tracks, setTracks] = useState<AudioTrack[]>(INITIAL_TRACKS);
  const [inputDevices, setInputDevices] = useState<AudioInputDeviceInfo[]>([]);
  const [selectedDeviceName, setSelectedDeviceName] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(60);
  const [zoom, setZoom] = useState(1);
  const [voiceProfiles, setVoiceProfiles] =
    useState<VoiceProfile[]>(INITIAL_VOICES);
  const [selectedVoiceId, setSelectedVoiceId] = useState("v1");
  const [mastering, setMastering] = useState<MasteringSettings>({
    noiseReduction: true,
    eqPreset: "podcast_warm",
    loudnessTarget: -16,
    autoDucking: true,
  });
  const [masteringStatus, setMasteringStatus] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [envStatus, setEnvStatus] = useState<EnvStatus | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioObjectUrlRef = useRef<string | null>(null);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(
    null,
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiSettings, setAiSettings] = useState<AiSettings>({
    llmProvider: "ollama",
    ollamaUrl: "http://localhost:11434",
    ollamaModel: "llama3.2",
    apiKey: "",
    elevenLabsKey: "",
  });

  useEffect(() => {
    invoke<EnvStatus>("check_environment")
      .then(setEnvStatus)
      .catch(() => setEnvStatus(null));

    invoke<AudioInputDeviceInfo[]>("list_audio_inputs")
      .then((devices) => {
        setInputDevices(devices);
        const def = devices.find((d) => d.is_default) ?? devices[0];
        if (def) setSelectedDeviceName(def.name);
      })
      .catch(() => setInputDevices([]));

    checkForUpdates()
      .then(setUpdateResult)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === "Space" &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!isPlaying && !isRecording) return;
    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        if (isPlaying && prev + 0.1 >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return prev + 0.1;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [isPlaying, isRecording, totalDuration]);

  const handleToggleRecord = async () => {
    if (!isRecording) {
      const armed = tracks
        .filter((t) => t.recordArmed)
        .map((t) => ({
          track_id: t.id,
          track_name: t.name,
          channel_index: t.inputChannel,
        }));

      try {
        const msg = await invoke<string>("start_multitrack_recording", {
          deviceName: selectedDeviceName || null,
          outputDir: "/tmp/donizetti-recordings",
          armedChannels: armed,
        });
        setIsRecording(true);
        setCurrentTime(0);
        setStatusBanner(msg);
      } catch (err) {
        setStatusBanner(`Registrazione: ${String(err)}`);
      }
    } else {
      try {
        const results = await invoke<RecordedTrackResult[]>(
          "stop_multitrack_recording",
        );
        setIsRecording(false);
        setTracks((prev) =>
          prev.map((t) => {
            const rec = results.find((r) => r.track_id === t.id);
            return rec ? { ...t, filePath: rec.file_path } : t;
          }),
        );
        if (results.length > 0 && results[0].duration_secs > 1) {
          setTotalDuration(Math.max(60, Math.ceil(results[0].duration_secs)));
        }
        setStatusBanner(
          `Salvate ${results.length} tracce WAV in /tmp/donizetti-recordings`,
        );
      } catch (err) {
        setIsRecording(false);
        setStatusBanner(`Stop registrazione: ${String(err)}`);
      }
    }
  };

  const handleImportAudio = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: "Audio",
            extensions: ["wav", "mp3", "m4a", "flac", "aac", "ogg"],
          },
        ],
      });
      if (!selected || Array.isArray(selected)) return;

      const meta = await invoke<AudioMetadata>("probe_audio", {
        path: selected,
      });

      setTracks((prev) =>
        prev.map((t, idx) =>
          idx === 0 ? { ...t, filePath: selected } : t,
        ),
      );
      if (meta.duration_secs > 0) {
        setTotalDuration(Math.ceil(meta.duration_secs));
      }
      setStatusBanner(
        `Importato ${selected.split("/").pop()} (${meta.duration_secs.toFixed(1)}s · ${meta.sample_rate} Hz · ${meta.channels}ch). Avvio trascrizione...`,
      );

      // Try local Whisper transcription if sidecar is configured
      try {
        const segments = await invoke<TranscriptSegment[]>(
          "transcribe_audio_local",
          {
            inputPath: selected,
            language: "it",
          },
        );
        if (segments.length > 0) {
          setBlocks(
            segments.map((seg, i) => ({
              id: `tr-${i}`,
              speaker: "Voce Importata",
              source: "recorded",
              startTime: seg.start,
              endTime: seg.end,
              text: seg.text,
              audioPath: selected,
            })),
          );
          setStatusBanner(
            `Trascrizione completata: ${segments.length} blocchi caricati.`,
          );
        }
      } catch (trErr) {
        setStatusBanner(
          `Audio importato (${meta.duration_secs.toFixed(1)}s). Trascrizione locale: ${String(trErr)}`,
        );
      }
    } catch (err) {
      setStatusBanner(
        `Importazione disponibile nell'app desktop Tauri (${String(err)})`,
      );
    }
  };

  const handleUploadVoiceSample = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [{ name: "Audio", extensions: ["wav", "mp3", "m4a"] }],
      });
      if (!selected || Array.isArray(selected)) return;

      const meta = await invoke<AudioMetadata>("probe_audio", {
        path: selected,
      });
      setVoiceProfiles((prev) =>
        prev.map((v) =>
          v.id === selectedVoiceId
            ? {
                ...v,
                samplePath: selected,
                sampleDurationSec: Math.round(meta.duration_secs),
              }
            : v,
        ),
      );
      setStatusBanner(
        `Campione voce caricato (${Math.round(meta.duration_secs)}s): ${selected.split("/").pop()}`,
      );
    } catch (err) {
      setStatusBanner(
        `Caricamento campione disponibile nell'app desktop Tauri (${String(err)})`,
      );
    }
  };

  const playAudioFile = async (filePath: string) => {
    try {
      const bytes = await invoke<number[]>("read_audio_bytes", {
        path: filePath,
      });
      const blob = new Blob([new Uint8Array(bytes)], { type: "audio/wav" });
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      }
      const url = URL.createObjectURL(blob);
      audioObjectUrlRef.current = url;

      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setIsPlaying(false);
      setIsPlaying(true);
      await audio.play();
    } catch (err) {
      setIsPlaying(false);
      setStatusBanner(`Riproduzione: ${String(err)}`);
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      return;
    }

    const activeBlock = blocks.find((b) => b.id === activeBlockId);
    const firstBlockWithAudio = blocks.find((b) => b.audioPath && !b.isCut);
    const firstTrackWithFile = tracks.find((t) => t.filePath && !t.muted);
    const targetPath =
      activeBlock?.audioPath ??
      firstBlockWithAudio?.audioPath ??
      firstTrackWithFile?.filePath;

    if (targetPath) {
      void playAudioFile(targetPath);
    } else {
      setIsPlaying(true);
    }
  };

  const handleGenerateVoiceForBlock = async (id: string) => {
    const block = blocks.find((b) => b.id === id);
    const voice = voiceProfiles.find((v) => v.id === selectedVoiceId);
    if (!block) return;

    setBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, isGenerating: true } : b)),
    );

    try {
      const outPath = `/tmp/donizetti-tts-${id}.wav`;
      const res = await invoke<{
        success: boolean;
        output_path: string;
        message: string;
      }>("synthesize_voice_local", {
        text: block.text,
        refAudioPath: voice?.samplePath ?? "",
        outputPath: outPath,
        engine: voice?.engine ?? "local-f5-tts",
        presetId: voice?.presetId ?? null,
      });
      setBlocks((prev) =>
        prev.map((b) =>
          b.id === id
            ? {
                ...b,
                isGenerating: false,
                source: "ai-voice",
                audioPath: res.output_path,
              }
            : b,
        ),
      );
      setStatusBanner(res.message);
      await playAudioFile(res.output_path);
    } catch (err) {
      setBlocks((prev) =>
        prev.map((b) => (b.id === id ? { ...b, isGenerating: false } : b)),
      );
      setStatusBanner(`Sintesi vocale: ${String(err)}`);
    }
  };

  const handleRemoveFillers = () => {
    setBlocks((prev) =>
      prev.map((b) => ({
        ...b,
        hasFillers: false,
        text: b.text.replace(/\b(Ehm|ehm|cioè),?\s*/g, ""),
      })),
    );
  };

  const handleAddBlock = () => {
    const lastEnd = blocks.length > 0 ? blocks[blocks.length - 1].endTime : 0;
    const nextBlock: ScriptBlock = {
      id: `b-${Date.now()}`,
      speaker: "Stefano (Voce AI)",
      source: "ai-voice",
      startTime: lastEnd,
      endTime: lastEnd + 10,
      text: "",
    };
    setBlocks((prev) => [...prev, nextBlock]);
    setActiveBlockId(nextBlock.id);
  };

  const handleApplyMastering = async () => {
    const inputPath = tracks.find((t) => t.filePath)?.filePath;
    if (!inputPath) {
      setMasteringStatus(
        "Importa o registra prima una traccia audio per eseguire il mastering FFmpeg.",
      );
      return;
    }

    try {
      const outPath = await save({
        defaultPath: "episodio_master_16LUFS.wav",
        filters: [{ name: "WAV Audio", extensions: ["wav"] }],
      });
      if (!outPath) return;

      setMasteringStatus("Elaborazione FFmpeg in corso...");
      const res = await invoke<{
        success: boolean;
        output_path: string;
        message: string;
      }>("master_audio", {
        options: {
          input_path: inputPath,
          output_path: outPath,
          noise_reduction: mastering.noiseReduction,
          loudness_target: mastering.loudnessTarget,
          eq_preset: mastering.eqPreset,
        },
      });
      setMasteringStatus(`${res.message} → ${res.output_path}`);
      setStatusBanner(res.message);
      await playAudioFile(res.output_path);
    } catch (err) {
      setMasteringStatus(`Errore mastering: ${String(err)}`);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#141619] text-zinc-100 overflow-hidden">
      <TopBar
        projectName="Episodio 01 — Il mio Studio Podcast"
        mode={mode}
        onModeChange={setMode}
        isPlaying={isPlaying}
        isRecording={isRecording}
        onTogglePlay={handleTogglePlay}
        onToggleRecord={handleToggleRecord}
        onResetPlayhead={() => {
          audioRef.current?.pause();
          if (audioRef.current) audioRef.current.currentTime = 0;
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        currentTime={currentTime}
        loudnessTarget={mastering.loudnessTarget}
        envStatus={envStatus}
        updateAvailableVersion={
          updateResult?.status === "available"
            ? updateResult.latestVersion
            : null
        }
        onOpenSettings={() => setSettingsOpen(true)}
        onExportMaster={() => {
          setInspectorTab("mastering");
          handleApplyMastering();
        }}
      />

      {statusBanner && (
        <div className="px-4 py-1.5 bg-[#1d2026] border-b border-[#2a2e38] flex items-center justify-between text-xs text-zinc-200 shrink-0">
          <span className="truncate">{statusBanner}</span>
          <button
            onClick={() => setStatusBanner(null)}
            className="text-zinc-400 hover:text-zinc-100 ml-3 text-[11px]"
          >
            Chiudi
          </button>
        </div>
      )}

      <main className="flex-1 flex min-h-0 overflow-hidden">
        <ScriptEditor
          mode={mode}
          blocks={blocks}
          activeBlockId={activeBlockId}
          onSelectBlock={(block) => {
            setActiveBlockId(block.id);
            setCurrentTime(block.startTime);
          }}
          onUpdateBlockText={(id, text) =>
            setBlocks((prev) =>
              prev.map((b) => (b.id === id ? { ...b, text } : b)),
            )
          }
          onToggleCutBlock={(id) =>
            setBlocks((prev) =>
              prev.map((b) => (b.id === id ? { ...b, isCut: !b.isCut } : b)),
            )
          }
          onGenerateVoiceForBlock={handleGenerateVoiceForBlock}
          onAddBlock={handleAddBlock}
          onRemoveFillers={handleRemoveFillers}
          onImportAudioPrompt={handleImportAudio}
        />

        <Inspector
          activeTab={inspectorTab}
          onTabChange={setInspectorTab}
          voiceProfiles={voiceProfiles}
          selectedVoiceId={selectedVoiceId}
          onSelectVoice={setSelectedVoiceId}
          onUploadVoiceSample={handleUploadVoiceSample}
          mastering={mastering}
          onMasteringChange={setMastering}
          onApplyMastering={handleApplyMastering}
          masteringStatus={masteringStatus}
          blocks={blocks}
        />
      </main>

      <Timeline
        tracks={tracks}
        inputDevices={inputDevices}
        selectedDeviceName={selectedDeviceName}
        onSelectDevice={setSelectedDeviceName}
        currentTime={currentTime}
        totalDuration={totalDuration}
        zoom={zoom}
        onZoomChange={setZoom}
        onSeek={setCurrentTime}
        onToggleMute={(id) =>
          setTracks((prev) =>
            prev.map((t) => (t.id === id ? { ...t, muted: !t.muted } : t)),
          )
        }
        onToggleSolo={(id) =>
          setTracks((prev) =>
            prev.map((t) => (t.id === id ? { ...t, solo: !t.solo } : t)),
          )
        }
        onToggleRecordArm={(id) =>
          setTracks((prev) =>
            prev.map((t) =>
              t.id === id ? { ...t, recordArmed: !t.recordArmed } : t,
            ),
          )
        }
        onInputChannelChange={(id, channelIndex) =>
          setTracks((prev) =>
            prev.map((t) =>
              t.id === id ? { ...t, inputChannel: channelIndex } : t,
            ),
          )
        }
        onVolumeChange={(id, volume) =>
          setTracks((prev) =>
            prev.map((t) => (t.id === id ? { ...t, volume } : t)),
          )
        }
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        envStatus={envStatus}
        aiSettings={aiSettings}
        onSaveAiSettings={setAiSettings}
        initialUpdateResult={updateResult}
        onUpdateResultChange={setUpdateResult}
      />
    </div>
  );
}

export default App;
