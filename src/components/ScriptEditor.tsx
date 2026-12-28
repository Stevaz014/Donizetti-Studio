import {
  Wand2,
  Scissors,
  Plus,
  Volume2,
  Trash2,
  RotateCcw,
  Upload,
} from "lucide-react";
import { ScriptBlock, StudioMode } from "../types/studio";

interface ScriptEditorProps {
  mode: StudioMode;
  blocks: ScriptBlock[];
  activeBlockId: string | null;
  onSelectBlock: (block: ScriptBlock) => void;
  onUpdateBlockText: (id: string, text: string) => void;
  onToggleCutBlock: (id: string) => void;
  onGenerateVoiceForBlock: (id: string) => void;
  onAddBlock: () => void;
  onRemoveFillers: () => void;
  onImportAudioPrompt: () => void;
}

function formatShortTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function ScriptEditor({
  mode,
  blocks,
  activeBlockId,
  onSelectBlock,
  onUpdateBlockText,
  onToggleCutBlock,
  onGenerateVoiceForBlock,
  onAddBlock,
  onRemoveFillers,
  onImportAudioPrompt,
}: ScriptEditorProps) {
  return (
    <section className="flex-1 flex flex-col min-w-0 bg-[#181a1e] border-r border-[#111316] overflow-hidden">
      {/* Descript-style Document Header */}
      <div className="h-10 px-4 border-b border-[#252830] flex items-center justify-between bg-[#1e2025] shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            {mode === "script-to-voice"
              ? "Documento Script"
              : "Trascrizione Audio"}
          </span>
          <span className="text-[11px] text-zinc-600">·</span>
          <span className="text-[11px] text-zinc-500">
            {blocks.filter((b) => !b.isCut).length} segmenti attivi
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onImportAudioPrompt}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#272a31] hover:bg-[#31353e] text-[11px] text-zinc-200 transition"
          >
            <Upload className="w-3 h-3 text-zinc-400" />
            Importa
          </button>
          <button
            onClick={onRemoveFillers}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#272a31] hover:bg-[#31353e] text-[11px] text-zinc-200 transition"
            title="Rileva e taglia automaticamente pause ed 'ehm/cioè'"
          >
            <Scissors className="w-3 h-3 text-[#6ec4a7]" />
            Pulisci Filler
          </button>
          <button
            onClick={onAddBlock}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#d4a853]/15 hover:bg-[#d4a853]/25 text-[#e8c67a] border border-[#d4a853]/30 text-[11px] font-medium transition"
          >
            <Plus className="w-3 h-3" />
            Aggiungi
          </button>
        </div>
      </div>

      {/* Descript-style Flowing Document Sheet */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-1">
          {blocks.map((block) => {
            const isActive = block.id === activeBlockId;
            return (
              <div
                key={block.id}
                onClick={() => onSelectBlock(block)}
                className={`group relative flex gap-5 px-4 py-3 rounded-lg transition cursor-text ${
                  block.isCut
                    ? "opacity-40"
                    : isActive
                      ? "bg-[#21242b] ring-1 ring-[#d4a853]/40"
                      : "hover:bg-[#1d2026]"
                }`}
              >
                {/* Left Margin: Speaker & Timestamp */}
                <div className="w-36 shrink-0 pt-0.5 select-none">
                  <div
                    className={`text-xs font-semibold truncate ${
                      block.source === "ai-voice"
                        ? "text-[#d4a853]"
                        : "text-[#6ec4a7]"
                    }`}
                  >
                    {block.speaker}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    {formatShortTime(block.startTime)} →{" "}
                    {formatShortTime(block.endTime)}
                  </div>
                </div>

                {/* Right: Flowing Editable Text */}
                <div className="flex-1 min-w-0">
                  <textarea
                    value={block.text}
                    onChange={(e) => onUpdateBlockText(block.id, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    rows={2}
                    className={`w-full bg-transparent resize-none text-[15px] leading-relaxed focus:outline-none ${
                      block.isCut
                        ? "line-through text-zinc-500"
                        : "text-zinc-100 placeholder:text-zinc-600"
                    }`}
                    placeholder="Scrivi il testo o importa una registrazione..."
                  />
                </div>

                {/* Subtle Hover Actions */}
                <div className="flex items-start gap-1 opacity-0 group-hover:opacity-100 transition shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onGenerateVoiceForBlock(block.id);
                    }}
                    disabled={block.isGenerating}
                    className="flex items-center gap-1 px-2 py-1 rounded bg-[#2b2f38] hover:bg-[#d4a853] hover:text-[#111317] text-[11px] text-zinc-200 transition disabled:opacity-50"
                    title="Genera o rigenera con voce campionata"
                  >
                    {block.isGenerating ? (
                      <Wand2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Volume2 className="w-3 h-3" />
                    )}
                    <span>{block.isGenerating ? "..." : "Voce"}</span>
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleCutBlock(block.id);
                    }}
                    className="p-1.5 rounded bg-[#2b2f38] hover:bg-rose-950/70 hover:text-rose-300 text-zinc-400 transition"
                    title={block.isCut ? "Ripristina" : "Taglia"}
                  >
                    {block.isCut ? (
                      <RotateCcw className="w-3 h-3" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
