import { useState } from "react";
import {
  Mic2,
  Sliders,
  FileText,
  Upload,
  Check,
  Wand2,
  FileAudio,
} from "lucide-react";
import {
  InspectorTab,
  MasteringSettings,
  ScriptBlock,
  VoiceProfile,
} from "../types/studio";

interface InspectorProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  voiceProfiles: VoiceProfile[];
  selectedVoiceId: string;
  onSelectVoice: (id: string) => void;
  onUploadVoiceSample: () => void;
  mastering: MasteringSettings;
  onMasteringChange: (next: MasteringSettings) => void;
  onApplyMastering: () => void;
  masteringStatus: string | null;
  blocks: ScriptBlock[];
}

export function Inspector({
  activeTab,
  onTabChange,
  voiceProfiles,
  selectedVoiceId,
  onSelectVoice,
  onUploadVoiceSample,
  mastering,
  onMasteringChange,
  onApplyMastering,
  masteringStatus,
  blocks,
}: InspectorProps) {
  const [copilotPrompt, setCopilotPrompt] = useState("");
  const [copilotOutput, setCopilotOutput] = useState<string | null>(null);

  const selectedVoice = voiceProfiles.find((v) => v.id === selectedVoiceId);

  const handleGenerateShowNotes = () => {
    const activeText = blocks
      .filter((b) => !b.isCut)
      .map((b) => `${b.speaker}: ${b.text}`)
      .join("\n");

    setCopilotOutput(
      `Titolo consigliato:\n"Dietro le quinte del Podcast: Voce e Mastering Locale"\n\nCapitoli:\n00:00 - Introduzione\n00:12 - Dal testo alla voce campionata\n00:28 - Mastering broadcast a -16 LUFS\n\nTesto analizzato (${activeText.length} caratteri).`,
    );
  };

  return (
    <aside className="w-84 shrink-0 bg-[#16181d] flex flex-col overflow-hidden select-none">
      {/* Tabs */}
      <div className="h-11 border-b border-[#272b33] px-2 flex items-center gap-1 bg-[#16181d] shrink-0">
        <button
          onClick={() => onTabChange("voice")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition ${
            activeTab === "voice"
              ? "bg-[#232730] text-[#e8c67a]"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Mic2 className="w-3.5 h-3.5" />
          Voce
        </button>
        <button
          onClick={() => onTabChange("mastering")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition ${
            activeTab === "mastering"
              ? "bg-[#232730] text-[#7ac4b7]"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          Mastering
        </button>
        <button
          onClick={() => onTabChange("copilot")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition ${
            activeTab === "copilot"
              ? "bg-[#232730] text-zinc-100"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Show Notes
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === "voice" && (
          <>
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                La mia Voce (Clonazione)
              </h3>
              <div className="space-y-2">
                {voiceProfiles
                  .filter((p) => p.category === "personal")
                  .map((profile) => (
                    <button
                      key={profile.id}
                      onClick={() => onSelectVoice(profile.id)}
                      className={`w-full text-left p-3 rounded-xl border transition ${
                        profile.id === selectedVoiceId
                          ? "bg-[#d4a853]/10 border-[#d4a853]/45"
                          : "bg-[#1b1e25] border-[#272b33] hover:border-[#343a46]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-zinc-100">
                          {profile.name}
                        </span>
                        {profile.id === selectedVoiceId && (
                          <Check className="w-4 h-4 text-[#d4a853]" />
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        {profile.language} · {profile.engine} ·{" "}
                        {profile.sampleDurationSec}s
                      </p>
                    </button>
                  ))}
              </div>
            </div>

            {selectedVoice?.category === "personal" && (
              <div className="p-3.5 rounded-xl bg-[#1b1e25] border border-[#272b33] space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                  <FileAudio className="w-4 h-4 text-[#d4a853]" />
                  Campione Vocale (15–60 sec)
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Carica un file WAV/MP3 pulito della tua voce senza musica di
                  sottofondo per clonarla in locale su Apple Silicon.
                </p>
                <button
                  onClick={onUploadVoiceSample}
                  className="w-full py-2 rounded-lg bg-[#252a34] hover:bg-[#2e3440] text-xs font-medium text-zinc-100 flex items-center justify-center gap-1.5 transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {selectedVoice?.samplePath
                    ? `Campione: ${selectedVoice.samplePath.split("/").pop()}`
                    : "Carica nuovo campione voce"}
                </button>
              </div>
            )}

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                Voci Pre-campionate (Pronte all&apos;uso)
              </h3>
              <div className="space-y-2">
                {voiceProfiles
                  .filter((p) => p.category === "preset")
                  .map((profile) => (
                    <button
                      key={profile.id}
                      onClick={() => onSelectVoice(profile.id)}
                      className={`w-full text-left p-3 rounded-xl border transition ${
                        profile.id === selectedVoiceId
                          ? "bg-[#4ea898]/12 border-[#4ea898]/50"
                          : "bg-[#1b1e25] border-[#272b33] hover:border-[#343a46]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-zinc-100">
                          {profile.name}
                        </span>
                        {profile.id === selectedVoiceId && (
                          <Check className="w-4 h-4 text-[#4ea898]" />
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        {profile.description ?? `${profile.language} · ${profile.engine}`}
                      </p>
                    </button>
                  ))}
              </div>
            </div>

            {selectedVoice && (
              <div className="p-3.5 rounded-xl bg-[#1b1e25] border border-[#272b33] space-y-3">
                <span className="text-xs font-medium text-zinc-300">
                  Parametri Sintesi
                </span>
                <div>
                  <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                    <span>Velocità parlato</span>
                    <span>1.00x</span>
                  </div>
                  <input
                    type="range"
                    min={0.8}
                    max={1.25}
                    step={0.05}
                    defaultValue={1.0}
                    className="w-full accent-[#d4a853] h-1 bg-[#262a33] rounded-lg"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                    <span>Espressività</span>
                    <span>Media</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    defaultValue={60}
                    className="w-full accent-[#d4a853] h-1 bg-[#262a33] rounded-lg"
                  />
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "mastering" && (
          <>
            <div className="p-3.5 rounded-xl bg-[#1b1e25] border border-[#272b33] space-y-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Catena Broadcast (Hindenburg-style)
              </h3>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-zinc-200">
                  Riduzione Rumore (FFmpeg)
                </span>
                <input
                  type="checkbox"
                  checked={mastering.noiseReduction}
                  onChange={(e) =>
                    onMasteringChange({
                      ...mastering,
                      noiseReduction: e.target.checked,
                    })
                  }
                  className="accent-[#4ea898] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs text-zinc-200">
                  Auto-Ducking Sigla
                </span>
                <input
                  type="checkbox"
                  checked={mastering.autoDucking}
                  onChange={(e) =>
                    onMasteringChange({
                      ...mastering,
                      autoDucking: e.target.checked,
                    })
                  }
                  className="accent-[#4ea898] w-4 h-4"
                />
              </label>

              <div>
                <span className="text-xs text-zinc-300 block mb-1.5">
                  Profilo EQ Voce
                </span>
                <select
                  value={mastering.eqPreset}
                  onChange={(e) =>
                    onMasteringChange({
                      ...mastering,
                      eqPreset: e.target.value as MasteringSettings["eqPreset"],
                    })
                  }
                  className="w-full bg-[#101215] border border-[#2d323d] rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-[#4ea898]"
                >
                  <option value="podcast_warm">Podcast Warm (Caldo)</option>
                  <option value="broadcast">Broadcast Radio (Presente)</option>
                  <option value="raw">Neutro (Solo Compressore)</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs text-zinc-300 mb-1">
                  <span>Target Loudness</span>
                  <span className="font-mono text-[#7ac4b7]">
                    {mastering.loudnessTarget} LUFS
                  </span>
                </div>
                <select
                  value={mastering.loudnessTarget}
                  onChange={(e) =>
                    onMasteringChange({
                      ...mastering,
                      loudnessTarget: Number(e.target.value),
                    })
                  }
                  className="w-full bg-[#101215] border border-[#2d323d] rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-[#4ea898]"
                >
                  <option value={-16}>
                    -16 LUFS (Standard Stereo Apple/Spotify)
                  </option>
                  <option value={-19}>-19 LUFS (Standard Mono Parlato)</option>
                  <option value={-14}>-14 LUFS (YouTube / Video)</option>
                </select>
              </div>
            </div>

            <button
              onClick={onApplyMastering}
              className="w-full py-2.5 rounded-xl bg-[#4ea898] hover:bg-[#5eb8a8] text-[#111317] font-semibold text-xs flex items-center justify-center gap-1.5 transition"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Testa Pipeline FFmpeg
            </button>

            {masteringStatus && (
              <p className="text-xs text-zinc-300 bg-[#1b1e25] border border-[#272b33] rounded-lg p-3">
                {masteringStatus}
              </p>
            )}
          </>
        )}

        {activeTab === "copilot" && (
          <>
            <div className="p-3.5 rounded-xl bg-[#1b1e25] border border-[#272b33] space-y-2.5">
              <div className="text-xs font-semibold text-zinc-200">
                Assistente Editoriale (Ollama / API)
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Genera scalette, migliora lo script o estrai automaticamente
                titoli, capitoli e show notes dalla puntata.
              </p>

              <textarea
                value={copilotPrompt}
                onChange={(e) => setCopilotPrompt(e.target.value)}
                rows={3}
                placeholder="Es: Scrivi un'intro di 30 secondi sul tema della puntata..."
                className="w-full bg-[#101215] border border-[#272b33] rounded-lg p-2.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-[#d4a853]"
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleGenerateShowNotes}
                  className="py-2 px-2.5 rounded-lg bg-[#d4a853]/15 hover:bg-[#d4a853]/25 border border-[#d4a853]/30 text-[#e8c67a] text-xs font-medium transition"
                >
                  Genera Show Notes
                </button>
                <button
                  onClick={handleGenerateShowNotes}
                  className="py-2 px-2.5 rounded-lg bg-[#252a34] hover:bg-[#2e3440] text-zinc-200 text-xs font-medium transition"
                >
                  Migliora Script
                </button>
              </div>
            </div>

            {copilotOutput && (
              <div className="p-3.5 rounded-xl bg-[#1b1e25] border border-[#272b33] text-xs text-zinc-200 whitespace-pre-line leading-relaxed">
                {copilotOutput}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
