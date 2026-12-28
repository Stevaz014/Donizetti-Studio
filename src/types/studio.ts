export type StudioMode = "script-to-voice" | "record-and-edit";

export type InspectorTab = "voice" | "mastering" | "copilot";

export interface ScriptBlock {
  id: string;
  speaker: string;
  source: "ai-voice" | "recorded";
  startTime: number;
  endTime: number;
  text: string;
  audioPath?: string;
  isCut?: boolean;
  isGenerating?: boolean;
  hasFillers?: boolean;
}

export interface AudioTrack {
  id: string;
  name: string;
  role: "voice" | "guest" | "music";
  color: string;
  muted: boolean;
  solo: boolean;
  recordArmed: boolean;
  inputChannel: number; // 0-indexed physical channel
  volume: number;
  filePath?: string;
  autoDucking?: boolean;
  waveform: number[];
}

export interface AudioInputDeviceInfo {
  name: string;
  channels: number;
  sample_rate: number;
  is_default: boolean;
}

export interface VoiceProfile {
  id: string;
  name: string;
  category: "personal" | "preset";
  language: string;
  engine: "local-f5-tts" | "local-fish-speech" | "local-piper" | "api-elevenlabs";
  sampleDurationSec: number;
  samplePath?: string;
  presetId?: string;
  description?: string;
}

export interface MasteringSettings {
  noiseReduction: boolean;
  eqPreset: "podcast_warm" | "broadcast" | "raw";
  loudnessTarget: number;
  autoDucking: boolean;
}

export interface EnvStatus {
  ffmpeg_available: boolean;
  ffmpeg_version: string | null;
  ffprobe_available: boolean;
  python_available: boolean;
  python_version: string | null;
  arch: string;
  os: string;
}

export interface AiSettings {
  llmProvider: "ollama" | "gemini" | "openai";
  ollamaUrl: string;
  ollamaModel: string;
  apiKey: string;
  elevenLabsKey: string;
}
