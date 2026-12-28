import { useState } from "react";
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { AiSettings, EnvStatus } from "../types/studio";
import {
  APP_VERSION,
  checkForUpdates,
  UpdateCheckResult,
} from "../utils/updater";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  envStatus: EnvStatus | null;
  aiSettings: AiSettings;
  onSaveAiSettings: (next: AiSettings) => void;
  initialUpdateResult: UpdateCheckResult | null;
  onUpdateResultChange: (res: UpdateCheckResult) => void;
}

export function SettingsModal({
  isOpen,
  onClose,
  envStatus,
  aiSettings,
  onSaveAiSettings,
  initialUpdateResult,
  onUpdateResultChange,
}: SettingsModalProps) {
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  if (!isOpen) return null;

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    const res = await checkForUpdates();
    onUpdateResultChange(res);
    setCheckingUpdate(false);
  };

  const handleOpenExternal = async (url: string) => {
    try {
      await openUrl(url);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#151820] border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#d4a853]" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Impostazioni Motori Audio & AI
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* System Diagnostics */}
          <div className="p-4 rounded-xl bg-[#0f1116] border border-zinc-800 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Diagnostica Sistema ({envStatus?.os} / {envStatus?.arch})
            </h3>
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">FFmpeg (Mastering & Tagli)</span>
              {envStatus?.ffmpeg_available ? (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Installato
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Non trovato
                </span>
              )}
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">Python 3 (Sidecar Voice AI)</span>
              {envStatus?.python_available ? (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {envStatus.python_version}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Non trovato
                </span>
              )}
            </div>
          </div>

          {/* AI Copilot Provider */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Motore AI Copilot (Integrato)
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {(["ollama", "gemini", "openai"] as const).map((provider) => (
                <button
                  key={provider}
                  onClick={() =>
                    onSaveAiSettings({ ...aiSettings, llmProvider: provider })
                  }
                  className={`py-2 px-3 rounded-lg border text-xs font-medium capitalize transition ${
                    aiSettings.llmProvider === provider
                      ? "bg-amber-500/15 border-amber-500/50 text-amber-300"
                      : "bg-[#0f1116] border-zinc-800 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {provider === "ollama" ? "Ollama (Locale)" : provider}
                </button>
              ))}
            </div>

            {aiSettings.llmProvider === "ollama" ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">
                    URL Ollama
                  </label>
                  <input
                    type="text"
                    value={aiSettings.ollamaUrl}
                    onChange={(e) =>
                      onSaveAiSettings({
                        ...aiSettings,
                        ollamaUrl: e.target.value,
                      })
                    }
                    className="w-full bg-[#0f1116] border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-100"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">
                    Modello
                  </label>
                  <input
                    type="text"
                    value={aiSettings.ollamaModel}
                    onChange={(e) =>
                      onSaveAiSettings({
                        ...aiSettings,
                        ollamaModel: e.target.value,
                      })
                    }
                    className="w-full bg-[#0f1116] border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-100"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">
                  API Key ({aiSettings.llmProvider})
                </label>
                <input
                  type="password"
                  placeholder="sk-..."
                  value={aiSettings.apiKey}
                  onChange={(e) =>
                    onSaveAiSettings({ ...aiSettings, apiKey: e.target.value })
                  }
                  className="w-full bg-[#0f1116] border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-100"
                />
              </div>
            )}
          </div>

          {/* Updates via GitHub Releases */}
          <div className="p-4 rounded-xl bg-[#0f1116] border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Aggiornamenti (GitHub Releases)
                </h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Versione installata: v{APP_VERSION}
                </p>
              </div>
              <button
                onClick={handleCheckUpdates}
                disabled={checkingUpdate}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#232730] hover:bg-[#2d323e] text-xs font-medium text-zinc-100 transition disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${checkingUpdate ? "animate-spin" : ""}`}
                />
                {checkingUpdate ? "Controllo..." : "Controlla Aggiornamenti"}
              </button>
            </div>

            {initialUpdateResult && (
              <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-3">
                <span
                  className={`text-xs ${
                    initialUpdateResult.status === "available"
                      ? "text-[#e8c67a] font-medium"
                      : initialUpdateResult.status === "error"
                        ? "text-rose-400"
                        : "text-zinc-300"
                  }`}
                >
                  {initialUpdateResult.message}
                </span>

                {(initialUpdateResult.dmgUrl ||
                  initialUpdateResult.releaseUrl) && (
                  <button
                    onClick={() =>
                      handleOpenExternal(
                        initialUpdateResult.dmgUrl ??
                          initialUpdateResult.releaseUrl!,
                      )
                    }
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#d4a853] hover:bg-[#e0b865] text-[#111317] text-[11px] font-semibold shrink-0 transition"
                  >
                    <ExternalLink className="w-3 h-3" />
                    {initialUpdateResult.dmgUrl ? "Scarica .dmg" : "Apri Release"}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Optional Cloud Voice API */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Voice Cloning Cloud (Opzionale - BYOK)
            </h3>
            <input
              type="password"
              placeholder="ElevenLabs API Key (lascia vuoto per usare solo modelli locali)"
              value={aiSettings.elevenLabsKey}
              onChange={(e) =>
                onSaveAiSettings({
                  ...aiSettings,
                  elevenLabsKey: e.target.value,
                })
              }
              className="w-full bg-[#0f1116] border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100"
            />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-zinc-800 bg-[#12151c] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e0b865] text-[#111317] font-semibold text-xs transition"
          >
            Salva e Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
