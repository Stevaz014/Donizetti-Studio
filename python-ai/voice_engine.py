#!/usr/bin/env python3
"""Donizetti Studio — Local AI Voice Cloning & Transcription Sidecar."""

import argparse
import json
import os
import sys


def check_pkg(name: str) -> bool:
    try:
        __import__(name)
        return True
    except ImportError:
        return False


def cmd_status() -> int:
    payload = {
        "status": "ready",
        "backends": {
            "mlx": check_pkg("mlx"),
            "mlx_whisper": check_pkg("mlx_whisper"),
            "f5_tts": check_pkg("f5_tts"),
            "torch": check_pkg("torch"),
        },
    }
    print(json.dumps(payload))
    return 0


def cmd_transcribe(input_path: str, language: str) -> int:
    if not os.path.exists(input_path):
        print(json.dumps({"error": f"File audio non trovato: {input_path}"}))
        return 1

    if not check_pkg("mlx_whisper"):
        print(
            json.dumps(
                {
                    "error": (
                        "mlx-whisper non installato nel virtualenv Python. "
                        "Esegui: cd python-ai && python3 -m venv .venv && "
                        "source .venv/bin/activate && pip install -r requirements.txt"
                    )
                }
            )
        )
        return 1

    import mlx_whisper  # type: ignore

    result = mlx_whisper.transcribe(
        input_path,
        path_or_hf_repo="mlx-community/whisper-medium-mlx",
        language=language,
    )

    segments = [
        {
            "start": float(seg.get("start", 0.0)),
            "end": float(seg.get("end", 0.0)),
            "text": str(seg.get("text", "")).strip(),
        }
        for seg in result.get("segments", [])
        if str(seg.get("text", "")).strip()
    ]

    print(json.dumps({"segments": segments}))
    return 0


def cmd_synthesize(
    text: str, ref_audio: str, out_path: str, engine: str, preset: str = ""
) -> int:
    if not text.strip():
        print(json.dumps({"error": "Il testo da sintetizzare è vuoto."}))
        return 1

    if engine == "local-piper":
        if not (check_pkg("piper") or check_pkg("piper_tts")):
            print(
                json.dumps(
                    {
                        "error": (
                            "Motore Piper non trovato nelle risorse dell'app."
                        )
                    }
                )
            )
            return 1

        model_name = preset or "it_IT-paola-medium"
        bundled_dir = os.environ.get("DONIZETTI_VOICES_DIR", "")
        user_models_dir = os.path.expanduser(
            "~/Library/Application Support/Donizetti Studio/models"
        )
        os.makedirs(user_models_dir, exist_ok=True)

        candidates = []
        if bundled_dir:
            candidates.append(os.path.join(bundled_dir, f"{model_name}.onnx"))
        candidates.append(os.path.join(user_models_dir, f"{model_name}.onnx"))

        model_path = next((p for p in candidates if os.path.exists(p)), "")

        if not model_path:
            print(
                json.dumps(
                    {
                        "error": (
                            f"Modello preset '{model_name}.onnx' non trovato. "
                            f"La voce inclusa nell'app è 'it_IT-paola-medium'; "
                            f"puoi mettere altri modelli .onnx in {user_models_dir}."
                        )
                    }
                )
            )
            return 1

        import wave
        try:
            from piper_tts.voice import PiperVoice  # type: ignore
        except ImportError:
            from piper.voice import PiperVoice  # type: ignore

        voice = PiperVoice.load(model_path)
        with wave.open(out_path, "wb") as wav_file:
            if hasattr(voice, "synthesize_wav"):
                voice.synthesize_wav(text, wav_file)
            else:
                voice.synthesize(text, wav_file)

        print(
            json.dumps(
                {
                    "success": True,
                    "output_path": out_path,
                    "message": f"Audio generato ({model_name}) → {out_path}",
                }
            )
        )
        return 0

    if not ref_audio or not os.path.exists(ref_audio):
        print(
            json.dumps(
                {
                    "error": "Seleziona prima un file audio campione della tua voce (15–60s) nel pannello Voce."
                }
            )
        )
        return 1

    if engine == "local-f5-tts":
        if not check_pkg("f5_tts"):
            print(
                json.dumps(
                    {
                        "error": (
                            "f5-tts non installato in python-ai/.venv. "
                            "Installalo con: pip install f5-tts"
                        )
                    }
                )
            )
            return 1

        from f5_tts.api import F5TTS  # type: ignore

        tts = F5TTS()
        tts.infer(
            ref_file=ref_audio,
            ref_text="",
            gen_text=text,
            file_wave=out_path,
        )
        print(
            json.dumps(
                {
                    "success": True,
                    "output_path": out_path,
                    "message": "Audio generato con F5-TTS locale.",
                }
            )
        )
        return 0

    print(
        json.dumps(
            {
                "error": f"Motore '{engine}' non ancora configurato in locale. Usa 'local-f5-tts'."
            }
        )
    )
    return 1


def main() -> int:
    parser = argparse.ArgumentParser(description="Donizetti Studio AI Sidecar")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("status", help="Check installed local AI packages")

    tr = sub.add_parser("transcribe", help="Transcribe audio with mlx-whisper")
    tr.add_argument("--input", required=True)
    tr.add_argument("--language", default="it")

    sy = sub.add_parser("synthesize", help="Synthesize speech from cloned voice")
    sy.add_argument("--text", required=True)
    sy.add_argument("--ref", default="")
    sy.add_argument("--out", required=True)
    sy.add_argument("--engine", default="local-f5-tts")
    sy.add_argument("--preset", default="")

    args = parser.parse_args()

    if args.command == "status":
        return cmd_status()
    if args.command == "transcribe":
        return cmd_transcribe(args.input, args.language)
    if args.command == "synthesize":
        return cmd_synthesize(args.text, args.ref, args.out, args.engine, args.preset)

    return 1


if __name__ == "__main__":
    sys.exit(main())
