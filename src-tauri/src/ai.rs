use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::process::Command;
use tauri::Manager;

#[derive(Debug, Serialize, Deserialize)]
pub struct AiSidecarStatus {
    pub status: String,
    pub python_path: String,
    pub mlx: bool,
    pub mlx_whisper: bool,
    pub f5_tts: bool,
    pub torch: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TranscriptSegment {
    pub start: f64,
    pub end: f64,
    pub text: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SynthesisResult {
    pub success: bool,
    pub output_path: String,
    pub message: String,
}

fn resolve_sidecar_paths(app: &tauri::AppHandle) -> (String, PathBuf, Option<PathBuf>, Option<PathBuf>) {
    let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    let mut candidates = vec![
        cwd.join("python-ai"),
        cwd.join("..").join("python-ai"),
    ];

    let res_dir = app.path().resource_dir().ok();
    if let Some(ref r) = res_dir {
        candidates.push(r.join("python-ai"));
    }

    let sidecar_dir = candidates
        .into_iter()
        .find(|p| p.join("voice_engine.py").exists())
        .unwrap_or_else(|| PathBuf::from("python-ai"));

    let mut venv_candidates = vec![sidecar_dir.join(".venv").join("bin").join("python3")];
    if let Some(home) = std::env::var_os("HOME") {
        venv_candidates.push(
            PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("Donizetti Studio")
                .join("python-ai")
                .join(".venv")
                .join("bin")
                .join("python3"),
        );
    }

    let python_bin = venv_candidates
        .into_iter()
        .find(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|| "/usr/bin/python3".to_string());

    let libs_candidates = [
        res_dir.as_ref().map(|r| r.join("resources").join("python-libs")),
        res_dir.as_ref().map(|r| r.join("python-libs")),
        Some(cwd.join("src-tauri").join("resources").join("python-libs")),
        Some(cwd.join("resources").join("python-libs")),
    ];
    let python_libs = libs_candidates
        .into_iter()
        .flatten()
        .find(|p| p.exists());

    let voices_candidates = [
        res_dir.as_ref().map(|r| r.join("resources").join("voices")),
        res_dir.as_ref().map(|r| r.join("voices")),
        Some(cwd.join("src-tauri").join("resources").join("voices")),
        Some(cwd.join("resources").join("voices")),
    ];
    let voices_dir = voices_candidates
        .into_iter()
        .flatten()
        .find(|p| p.exists());

    (
        python_bin,
        sidecar_dir.join("voice_engine.py"),
        python_libs,
        voices_dir,
    )
}

fn build_python_command(
    python_bin: &str,
    script_path: &PathBuf,
    python_libs: &Option<PathBuf>,
    voices_dir: &Option<PathBuf>,
) -> Command {
    let mut cmd = Command::new(python_bin);
    cmd.arg(script_path);
    if let Some(libs) = python_libs {
        let existing = std::env::var("PYTHONPATH").unwrap_or_default();
        let combined = if existing.is_empty() {
            libs.to_string_lossy().to_string()
        } else {
            format!("{}:{}", libs.to_string_lossy(), existing)
        };
        cmd.env("PYTHONPATH", combined);
    }
    if let Some(voices) = voices_dir {
        cmd.env("DONIZETTI_VOICES_DIR", voices);
    }
    cmd
}

#[tauri::command]
pub fn check_ai_sidecar(app: tauri::AppHandle) -> Result<AiSidecarStatus, String> {
    let (python_bin, script_path, python_libs, voices_dir) = resolve_sidecar_paths(&app);
    if !script_path.exists() {
        return Err(format!(
            "Script AI non trovato in {}",
            script_path.display()
        ));
    }

    let output = build_python_command(&python_bin, &script_path, &python_libs, &voices_dir)
        .arg("status")
        .output()
        .map_err(|e| format!("Errore avvio Python AI: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Sidecar AI errore: {}", stderr));
    }

    let json: serde_json::Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| format!("Risposta JSON non valida dal sidecar: {}", e))?;

    Ok(AiSidecarStatus {
        status: json["status"].as_str().unwrap_or("unknown").to_string(),
        python_path: python_bin,
        mlx: json["backends"]["mlx"].as_bool().unwrap_or(false),
        mlx_whisper: json["backends"]["mlx_whisper"].as_bool().unwrap_or(false),
        f5_tts: json["backends"]["f5_tts"].as_bool().unwrap_or(false),
        torch: json["backends"]["torch"].as_bool().unwrap_or(false),
    })
}

#[tauri::command]
pub fn transcribe_audio_local(
    app: tauri::AppHandle,
    input_path: String,
    language: Option<String>,
) -> Result<Vec<TranscriptSegment>, String> {
    let (python_bin, script_path, python_libs, voices_dir) = resolve_sidecar_paths(&app);
    let lang = language.unwrap_or_else(|| "it".to_string());

    let output = build_python_command(&python_bin, &script_path, &python_libs, &voices_dir)
        .args(["transcribe", "--input", &input_path, "--language", &lang])
        .output()
        .map_err(|e| format!("Errore avvio trascrizione: {}", e))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let parsed: serde_json::Value = serde_json::from_str(&stdout).map_err(|_| {
        let stderr = String::from_utf8_lossy(&output.stderr);
        format!("Trascrizione fallita: {} {}", stdout, stderr)
    })?;

    if let Some(err) = parsed["error"].as_str() {
        return Err(err.to_string());
    }

    let segments = serde_json::from_value::<Vec<TranscriptSegment>>(parsed["segments"].clone())
        .map_err(|e| format!("Errore parsing segmenti trascrizione: {}", e))?;

    Ok(segments)
}

#[tauri::command]
pub fn synthesize_voice_local(
    app: tauri::AppHandle,
    text: String,
    ref_audio_path: String,
    output_path: String,
    engine: String,
    preset_id: Option<String>,
) -> Result<SynthesisResult, String> {
    let (python_bin, script_path, python_libs, voices_dir) = resolve_sidecar_paths(&app);

    let mut args = vec![
        "synthesize".to_string(),
        "--text".to_string(),
        text,
        "--ref".to_string(),
        ref_audio_path,
        "--out".to_string(),
        output_path.clone(),
        "--engine".to_string(),
        engine,
    ];

    if let Some(preset) = preset_id {
        if !preset.is_empty() {
            args.push("--preset".to_string());
            args.push(preset);
        }
    }

    let output = build_python_command(&python_bin, &script_path, &python_libs, &voices_dir)
        .args(&args)
        .output()
        .map_err(|e| format!("Errore avvio sintesi vocale: {}", e))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let parsed: serde_json::Value = serde_json::from_str(&stdout).map_err(|_| {
        let stderr = String::from_utf8_lossy(&output.stderr);
        format!("Sintesi fallita: {} {}", stdout, stderr)
    })?;

    if let Some(err) = parsed["error"].as_str() {
        return Err(err.to_string());
    }

    Ok(SynthesisResult {
        success: parsed["success"].as_bool().unwrap_or(false),
        output_path: parsed["output_path"]
            .as_str()
            .unwrap_or(&output_path)
            .to_string(),
        message: parsed["message"]
            .as_str()
            .unwrap_or("Sintesi completata")
            .to_string(),
    })
}
