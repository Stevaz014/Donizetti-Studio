use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Serialize)]
pub struct EnvStatus {
    pub ffmpeg_available: bool,
    pub ffmpeg_version: Option<String>,
    pub ffprobe_available: bool,
    pub python_available: bool,
    pub python_version: Option<String>,
    pub arch: String,
    pub os: String,
}

#[derive(Debug, Deserialize)]
pub struct MasteringOptions {
    pub input_path: String,
    pub output_path: String,
    pub noise_reduction: bool,
    pub loudness_target: f32,
    pub eq_preset: String,
}

#[derive(Debug, Serialize)]
pub struct MasteringResult {
    pub success: bool,
    pub output_path: String,
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct AudioMetadata {
    pub duration_secs: f64,
    pub sample_rate: u32,
    pub channels: u32,
    pub codec: String,
}

#[derive(Debug, Deserialize)]
pub struct TimeSegment {
    pub start: f64,
    pub end: f64,
}

fn find_binary(name: &str) -> Option<String> {
    let candidates = [
        format!("/opt/homebrew/bin/{}", name),
        format!("/usr/local/bin/{}", name),
        format!("/usr/bin/{}", name),
        name.to_string(),
    ];

    for candidate in candidates {
        if let Ok(output) = Command::new(&candidate).arg("-version").output() {
            if output.status.success() {
                return Some(candidate);
            }
        }
    }
    None
}

fn first_line(bytes: &[u8]) -> Option<String> {
    String::from_utf8_lossy(bytes)
        .lines()
        .next()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

#[tauri::command]
pub fn check_environment() -> EnvStatus {
    let ffmpeg_bin = find_binary("ffmpeg");
    let ffmpeg_version = ffmpeg_bin.as_ref().and_then(|bin| {
        Command::new(bin)
            .arg("-version")
            .output()
            .ok()
            .and_then(|o| first_line(&o.stdout))
    });

    let ffprobe_available = find_binary("ffprobe").is_some();

    let python_bin = find_binary("python3");
    let python_version = python_bin.as_ref().and_then(|bin| {
        Command::new(bin)
            .arg("--version")
            .output()
            .ok()
            .and_then(|o| first_line(&o.stdout))
    });

    EnvStatus {
        ffmpeg_available: ffmpeg_bin.is_some(),
        ffmpeg_version,
        ffprobe_available,
        python_available: python_bin.is_some(),
        python_version,
        arch: std::env::consts::ARCH.to_string(),
        os: std::env::consts::OS.to_string(),
    }
}

#[tauri::command]
pub fn probe_audio(path: String) -> Result<AudioMetadata, String> {
    let ffprobe = find_binary("ffprobe")
        .ok_or_else(|| "ffprobe non trovato. Installa ffmpeg con Homebrew.".to_string())?;

    let output = Command::new(ffprobe)
        .args([
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            &path,
        ])
        .output()
        .map_err(|e| format!("Errore avvio ffprobe: {}", e))?;

    if !output.status.success() {
        return Err("Impossibile leggere i metadati audio del file.".to_string());
    }

    let json: serde_json::Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| format!("Errore parsing JSON ffprobe: {}", e))?;

    let duration_secs = json["format"]["duration"]
        .as_str()
        .and_then(|s| s.parse::<f64>().ok())
        .unwrap_or(0.0);

    let stream = json["streams"]
        .as_array()
        .and_then(|arr| arr.iter().find(|s| s["codec_type"] == "audio"))
        .ok_or_else(|| "Nessuna traccia audio trovata nel file.".to_string())?;

    let sample_rate = stream["sample_rate"]
        .as_str()
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(44100);

    let channels = stream["channels"].as_u64().unwrap_or(2) as u32;
    let codec = stream["codec_name"]
        .as_str()
        .unwrap_or("unknown")
        .to_string();

    Ok(AudioMetadata {
        duration_secs,
        sample_rate,
        channels,
        codec,
    })
}

#[tauri::command]
pub fn master_audio(options: MasteringOptions) -> Result<MasteringResult, String> {
    let ffmpeg = find_binary("ffmpeg")
        .ok_or_else(|| "ffmpeg non trovato. Installa ffmpeg con `brew install ffmpeg`.".to_string())?;

    let mut filters: Vec<String> = vec!["highpass=f=80".to_string()];

    if options.noise_reduction {
        filters.push("afftdn=nf=-25".to_string());
    }

    match options.eq_preset.as_str() {
        "podcast_warm" => {
            filters.push("equalizer=f=180:t=q:w=1.2:g=2.5".to_string());
            filters.push("equalizer=f=3200:t=q:w=1.5:g=2.0".to_string());
        }
        "broadcast" => {
            filters.push("equalizer=f=120:t=q:w=1.0:g=3.0".to_string());
            filters.push("equalizer=f=4500:t=q:w=1.5:g=3.5".to_string());
        }
        _ => {}
    }

    filters.push("acompressor=threshold=-18dB:ratio=3:attack=10:release=120".to_string());
    filters.push(format!(
        "loudnorm=I={:.1}:TP=-1.5:LRA=11",
        options.loudness_target
    ));

    let filter_chain = filters.join(",");

    let output = Command::new(ffmpeg)
        .args([
            "-y",
            "-i",
            &options.input_path,
            "-af",
            &filter_chain,
            "-ar",
            "48000",
            &options.output_path,
        ])
        .output()
        .map_err(|e| format!("Errore esecuzione ffmpeg: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("FFmpeg ha restituito un errore: {}", stderr));
    }

    Ok(MasteringResult {
        success: true,
        output_path: options.output_path,
        message: format!(
            "Mastering completato a {:.1} LUFS",
            options.loudness_target
        ),
    })
}

#[tauri::command]
pub fn trim_audio_segments(
    input_path: String,
    output_path: String,
    segments: Vec<TimeSegment>,
) -> Result<String, String> {
    if segments.is_empty() {
        return Err("Nessun segmento da esportare.".to_string());
    }

    let ffmpeg = find_binary("ffmpeg")
        .ok_or_else(|| "ffmpeg non trovato.".to_string())?;

    let mut filter_parts = Vec::new();
    let mut concat_inputs = Vec::new();

    for (idx, seg) in segments.iter().enumerate() {
        if seg.end <= seg.start {
            continue;
        }
        filter_parts.push(format!(
            "[0:a]atrim=start={:.3}:end={:.3},asetpts=PTS-STARTPTS[a{}]",
            seg.start, seg.end, idx
        ));
        concat_inputs.push(format!("[a{}]", idx));
    }

    if concat_inputs.is_empty() {
        return Err("Segmenti non validi.".to_string());
    }

    let filter_complex = format!(
        "{};{}concat=n={}:v=0:a=1[outa]",
        filter_parts.join(";"),
        concat_inputs.join(""),
        concat_inputs.len()
    );

    let output = Command::new(ffmpeg)
        .args([
            "-y",
            "-i",
            &input_path,
            "-filter_complex",
            &filter_complex,
            "-map",
            "[outa]",
            &output_path,
        ])
        .output()
        .map_err(|e| format!("Errore avvio ffmpeg: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Errore taglio audio: {}", stderr));
    }

    Ok(output_path)
}

#[tauri::command]
pub fn read_audio_bytes(path: String) -> Result<Vec<u8>, String> {
    std::fs::read(&path).map_err(|e| format!("Impossibile leggere il file audio '{}': {}", path, e))
}
