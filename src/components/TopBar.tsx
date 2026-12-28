import {
  Play,
  Pause,
  SkipBack,
  Circle,
  Mic,
  FileText,
  Download,
  Settings,
} from "lucide-react";
import { EnvStatus, StudioMode } from "../types/studio";
import { DonizettiLogo } from "./DonizettiLogo";

interface TopBarProps {
  projectName: string;
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  isPlaying: boolean;
  isRecording: boolean;
  onTogglePlay: () => void;
  onToggleRecord: () => void;
  onResetPlayhead: () => void;
  currentTime: number;
  loudnessTarget: number;
  envStatus: EnvStatus | null;
  updateAvailableVersion?: string | null;
  onOpenSettings: () => void;
  onExportMaster: () => void;
}

function formatTimecode(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const frames = Math.floor((seconds % 1) * 100);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(frames).padStart(2, "0")}`;
}

export function TopBar({
  projectName,
  mode,
  onModeChange,
  isPlaying,
  isRecording,
  onTogglePlay,
  onToggleRecord,
  onResetPlayhead,
  currentTime,
  loudnessTarget,
  envStatus,
  updateAvailableVersion,
  onOpenSettings,
  onExportMaster,
}: TopBarProps) {
  return (
    <header className="h-14 border-b border-[#111316] bg-gradient-to-b from-[#2b2e33] to-[#212327] px-3.5 flex items-center justify-between select-none shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
      {/* Left: Brand + Mode Switch */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2.5 pr-3 border-r border-[#343840]">
          <DonizettiLogo className="w-7 h-7 shrink-0" />
          <div className="leading-none">
            <span className="font-semibold text-[13px] tracking-tight text-zinc-100 block">
              Donizetti Studio
            </span>
            <span className="text-[10px] text-zinc-400 truncate block mt-0.5 max-w-[160px]">
              {projectName}
            </span>
          </div>
        </div>

        {/* Logic-style segmented control */}
        <div className="bg-[#17191c] p-0.5 rounded-md border border-[#111214] shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)] flex items-center">
          <button
            onClick={() => onModeChange("script-to-voice")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition ${
              mode === "script-to-voice"
                ? "bg-[#343840] text-zinc-100 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <FileText className="w-3 h-3" />
            Script → Voce
          </button>
          <button
            onClick={() => onModeChange("record-and-edit")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition ${
              mode === "record-and-edit"
                ? "bg-[#343840] text-zinc-100 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Mic className="w-3 h-3" />
            Registra & Edita
          </button>
        </div>
      </div>

      {/* Center: Transport + Logic Pro LCD Display */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center bg-[#1b1d21] rounded-md border border-[#111214] p-0.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)]">
          <button
            onClick={onResetPlayhead}
            title="Torna all'inizio"
            className="px-2 py-1.5 text-zinc-300 hover:text-white hover:bg-[#2c3037] rounded transition"
          >
            <SkipBack className="w-3.5 h-3.5 fill-current" />
          </button>
          <button
            onClick={onTogglePlay}
            title={isPlaying ? "Pausa (Spazio)" : "Riproduci (Spazio)"}
            className={`px-2.5 py-1.5 rounded transition ${
              isPlaying
                ? "bg-[#3b82f6] text-white"
                : "text-zinc-200 hover:bg-[#2c3037]"
            }`}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
          </button>
          <button
            onClick={onToggleRecord}
            title={
              isRecording
                ? "Ferma registrazione multicanale"
                : "Avvia registrazione multicanale (tracce armate R)"
            }
            className={`px-2.5 py-1.5 rounded transition ${
              isRecording
                ? "bg-rose-600 text-white animate-pulse"
                : "text-rose-500 hover:bg-[#2c3037]"
            }`}
          >
            <Circle className="w-3 h-3 fill-current" />
          </button>
        </div>

        {/* Logic-style Inset LCD */}
        <div className="h-9 px-4 rounded-md bg-[#111316] border border-[#353942] shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)] flex items-center gap-4">
          <div className="flex flex-col items-center leading-none">
            <span className="font-mono text-[14px] font-semibold tracking-wider text-[#e5e7eb]">
              {formatTimecode(currentTime)}
            </span>
            <span className="text-[9px] uppercase tracking-widest text-zinc-500 mt-0.5">
              Timecode
            </span>
          </div>

          <div className="h-5 w-px bg-[#262a31]" />

          <div className="flex flex-col items-center leading-none">
            <span className="font-mono text-[11px] font-medium text-[#d4a853]">
              48.0 kHz
            </span>
            <span className="text-[9px] uppercase tracking-widest text-zinc-500 mt-0.5">
              Sample
            </span>
          </div>

          <div className="h-5 w-px bg-[#262a31]" />

          <div className="flex flex-col items-center leading-none">
            <span className="font-mono text-[11px] font-medium text-[#6ec4a7]">
              {loudnessTarget.toFixed(1)} LUFS
            </span>
            <span className="text-[9px] uppercase tracking-widest text-zinc-500 mt-0.5">
              Target
            </span>
          </div>
        </div>
      </div>

      {/* Right: Tools & Export */}
      <div className="flex items-center gap-2">
        {updateAvailableVersion && (
          <button
            onClick={onOpenSettings}
            className="px-2.5 py-1.5 rounded-md bg-[#d4a853]/15 border border-[#d4a853]/40 text-[#e8c67a] hover:bg-[#d4a853]/25 text-[11px] font-medium transition"
            title="Nuova versione disponibile su GitHub"
          >
            Aggiorna {updateAvailableVersion}
          </button>
        )}
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1b1d21] border border-[#353942] hover:bg-[#2a2d34] text-[11px] text-zinc-300 transition"
          title="Stato motori audio e AI"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              envStatus?.ffmpeg_available ? "bg-[#6ec4a7]" : "bg-[#d4a853]"
            }`}
          />
          <span>{envStatus?.ffmpeg_available ? "FFmpeg OK" : "Preview"}</span>
        </button>

        <button
          onClick={onOpenSettings}
          className="p-1.5 rounded-md bg-[#1b1d21] border border-[#353942] hover:bg-[#2a2d34] text-zinc-300 hover:text-white transition"
          title="Impostazioni"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onExportMaster}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#d4a853] hover:bg-[#e0b865] text-[#111317] font-semibold text-[11px] transition shadow-sm"
        >
          <Download className="w-3.5 h-3.5" />
          Esporta Master
        </button>
      </div>
    </header>
  );
}
