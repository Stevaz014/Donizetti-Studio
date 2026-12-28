import { useEffect, useRef } from "react";
import { ZoomIn, ZoomOut, Mic } from "lucide-react";
import { AudioInputDeviceInfo, AudioTrack } from "../types/studio";

interface TimelineProps {
  tracks: AudioTrack[];
  inputDevices: AudioInputDeviceInfo[];
  selectedDeviceName: string;
  onSelectDevice: (name: string) => void;
  currentTime: number;
  totalDuration: number;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onSeek: (time: number) => void;
  onToggleMute: (id: string) => void;
  onToggleSolo: (id: string) => void;
  onToggleRecordArm: (id: string) => void;
  onInputChannelChange: (id: string, channelIndex: number) => void;
  onVolumeChange: (id: string, volume: number) => void;
}

interface WaveformCanvasProps {
  waveform: number[];
  color: string;
  muted: boolean;
}

function WaveformCanvas({ waveform, color, muted }: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    const midY = height / 2;
    const samples = 140;
    const step = width / samples;

    ctx.fillStyle = color;
    ctx.globalAlpha = muted ? 0.25 : 0.85;

    for (let i = 0; i < samples; i++) {
      const idx = Math.floor((i / samples) * waveform.length);
      const baseAmp = waveform[idx] ?? 0.2;
      const jitter = 0.85 + Math.sin(i * 1.9) * 0.15;
      const barH = Math.max(2, baseAmp * jitter * (height * 0.82));
      const x = i * step;
      ctx.fillRect(x, midY - barH / 2, Math.max(1.2, step - 1.5), barH);
    }

    ctx.globalAlpha = 0.2;
    ctx.fillRect(0, midY, width, 0.5);
  }, [waveform, color, muted]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}

export function Timeline({
  tracks,
  inputDevices,
  selectedDeviceName,
  onSelectDevice,
  currentTime,
  totalDuration,
  zoom,
  onZoomChange,
  onSeek,
  onToggleMute,
  onToggleSolo,
  onToggleRecordArm,
  onInputChannelChange,
  onVolumeChange,
}: TimelineProps) {
  const playheadPercent = Math.min(
    100,
    Math.max(0, (currentTime / totalDuration) * 100),
  );
  const rulerMarks = [0, 10, 20, 30, 40, 50, 60];
  const selectedDevice = inputDevices.find((d) => d.name === selectedDeviceName);
  const maxChannels = Math.max(2, selectedDevice?.channels ?? 2);

  return (
    <section className="h-64 border-t border-[#111316] bg-[#16181c] flex flex-col select-none shrink-0">
      {/* Logic-style Arrangement Toolbar */}
      <div className="h-9 px-3 border-b border-[#252830] bg-[#202227] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
            Tracce
          </span>
          <div className="flex items-center gap-1.5 bg-[#16181c] border border-[#2d313a] rounded px-2 py-0.5">
            <Mic className="w-3 h-3 text-zinc-400" />
            <select
              value={selectedDeviceName}
              onChange={(e) => onSelectDevice(e.target.value)}
              className="bg-transparent text-[11px] text-zinc-200 focus:outline-none max-w-[220px]"
              title="Scheda audio / Dispositivo di ingresso"
            >
              {inputDevices.length === 0 ? (
                <option value="">Microfono di sistema (Default)</option>
              ) : (
                inputDevices.map((dev) => (
                  <option key={dev.name} value={dev.name} className="bg-[#1b1d22]">
                    {dev.name} ({dev.channels} ch · {dev.sample_rate} Hz)
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onZoomChange(Math.max(0.5, zoom - 0.25))}
            className="p-1 rounded hover:bg-[#2d3139] text-zinc-400 hover:text-zinc-100 transition"
            title="Riduci zoom"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] font-mono text-zinc-400 w-9 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => onZoomChange(Math.min(2.5, zoom + 0.25))}
            className="p-1 rounded hover:bg-[#2d3139] text-zinc-400 hover:text-zinc-100 transition"
            title="Aumenta zoom"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Tracks + Ruler */}
      <div className="flex-1 overflow-y-auto relative bg-[#141619]">
        {/* Ruler */}
        <div className="flex h-6 bg-[#1b1d22] border-b border-[#272a32]">
          <div className="w-60 shrink-0 border-r border-[#272a32] px-3 flex items-center justify-between text-[10px] font-mono text-zinc-500">
            <span>CANALI</span>
            <span>IN / VOL</span>
          </div>
          <div
            className="flex-1 relative cursor-pointer"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / rect.width;
              onSeek(
                Math.max(0, Math.min(totalDuration, ratio * totalDuration)),
              );
            }}
          >
            {rulerMarks.map((sec) => (
              <div
                key={sec}
                style={{ left: `${(sec / totalDuration) * 100}%` }}
                className="absolute top-0 bottom-0 border-l border-[#2c303a] pl-1 flex items-center text-[10px] font-mono text-zinc-500"
              >
                00:{String(sec).padStart(2, "0")}
              </div>
            ))}
            <div
              className="absolute top-0 -translate-x-1/2 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[7px] border-t-zinc-100 pointer-events-none"
              style={{ left: `${playheadPercent}%` }}
            />
          </div>
        </div>

        {/* Track Rows */}
        <div className="divide-y divide-[#22252c]">
          {tracks.map((track) => (
            <div key={track.id} className="flex h-15">
              {/* Logic Pro Track Header */}
              <div className="w-60 shrink-0 border-r border-[#272a32] bg-[#1e2026] px-2.5 py-1.5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-1 h-4 rounded-sm shrink-0"
                      style={{ backgroundColor: track.color }}
                    />
                    <span className="text-[11px] font-medium text-zinc-200 truncate">
                      {track.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => onToggleRecordArm(track.id)}
                      className={`w-5 h-4 rounded-[3px] text-[10px] font-bold flex items-center justify-center border transition ${
                        track.recordArmed
                          ? "bg-rose-600 border-rose-400 text-white"
                          : "bg-[#2a2d35] border-[#383c46] text-zinc-400 hover:text-zinc-200"
                      }`}
                      title="Record Arm (Registra su questa traccia)"
                    >
                      R
                    </button>
                    <button
                      onClick={() => onToggleMute(track.id)}
                      className={`w-5 h-4 rounded-[3px] text-[10px] font-bold flex items-center justify-center border transition ${
                        track.muted
                          ? "bg-[#3b82f6] border-[#60a5fa] text-white"
                          : "bg-[#2a2d35] border-[#383c46] text-zinc-400 hover:text-zinc-200"
                      }`}
                      title="Mute"
                    >
                      M
                    </button>
                    <button
                      onClick={() => onToggleSolo(track.id)}
                      className={`w-5 h-4 rounded-[3px] text-[10px] font-bold flex items-center justify-center border transition ${
                        track.solo
                          ? "bg-[#eab308] border-[#facc15] text-zinc-950"
                          : "bg-[#2a2d35] border-[#383c46] text-zinc-400 hover:text-zinc-200"
                      }`}
                      title="Solo"
                    >
                      S
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={track.inputChannel}
                    onChange={(e) =>
                      onInputChannelChange(track.id, Number(e.target.value))
                    }
                    className="bg-[#141619] border border-[#2d313a] rounded px-1 py-0.5 text-[10px] font-mono text-zinc-300 focus:outline-none"
                    title="Canale fisico di ingresso"
                  >
                    {Array.from({ length: maxChannels }, (_, idx) => (
                      <option key={idx} value={idx}>
                        Ch {idx + 1}
                      </option>
                    ))}
                  </select>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={track.volume}
                    onChange={(e) =>
                      onVolumeChange(track.id, Number(e.target.value))
                    }
                    className="w-full accent-zinc-300 h-1 bg-[#121417] rounded-lg cursor-pointer"
                  />
                  <span className="text-[10px] font-mono text-zinc-400 w-6 text-right">
                    {track.volume}
                  </span>
                </div>
              </div>

              {/* Region Lane */}
              <div
                className="flex-1 relative bg-[#141619] p-1 cursor-pointer overflow-hidden"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = (e.clientX - rect.left) / rect.width;
                  onSeek(
                    Math.max(0, Math.min(totalDuration, ratio * totalDuration)),
                  );
                }}
              >
                <div
                  className="w-full h-full rounded-[4px] border overflow-hidden flex flex-col"
                  style={{
                    borderColor: `${track.color}60`,
                    backgroundColor: `${track.color}18`,
                  }}
                >
                  <div
                    className="h-3.5 px-1.5 flex items-center justify-between text-[9px] font-medium text-zinc-950 shrink-0"
                    style={{
                      backgroundColor: `${track.color}cc`,
                    }}
                  >
                    <span>
                      {track.name} · Ch {track.inputChannel + 1}
                    </span>
                    {track.filePath && (
                      <span className="truncate max-w-[220px] font-mono opacity-80">
                        {track.filePath.split("/").pop()}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-h-0 px-1">
                    <WaveformCanvas
                      waveform={track.waveform}
                      color={track.color}
                      muted={track.muted}
                    />
                  </div>
                </div>

                {/* Playhead Line */}
                <div
                  className="absolute top-0 bottom-0 w-px bg-zinc-100 pointer-events-none shadow-[0_0_6px_rgba(255,255,255,0.5)]"
                  style={{ left: `${playheadPercent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
