use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{SampleFormat, StreamConfig};
use hound::{SampleFormat as WavSampleFormat, WavSpec, WavWriter};
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::BufWriter;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use tauri::State;

#[derive(Debug, Serialize)]
pub struct AudioInputDeviceInfo {
    pub name: String,
    pub channels: u16,
    pub sample_rate: u32,
    pub is_default: bool,
}

#[derive(Debug, Deserialize, Clone)]
pub struct ArmedChannel {
    pub track_id: String,
    pub track_name: String,
    pub channel_index: u16, // 0-indexed physical channel
}

#[derive(Debug, Serialize, Clone)]
pub struct RecordedTrackResult {
    pub track_id: String,
    pub channel_index: u16,
    pub file_path: String,
    pub duration_secs: f64,
}

struct ActiveRecording {
    stop_flag: Arc<AtomicBool>,
    join_handle: JoinHandle<Result<Vec<RecordedTrackResult>, String>>,
}

#[derive(Default)]
pub struct RecorderState {
    active: Mutex<Option<ActiveRecording>>,
}

#[tauri::command]
pub fn list_audio_inputs() -> Result<Vec<AudioInputDeviceInfo>, String> {
    let host = cpal::default_host();
    let default_name = host
        .default_input_device()
        .and_then(|d| d.name().ok())
        .unwrap_or_default();

    let devices = host
        .input_devices()
        .map_err(|e| format!("Impossibile enumerare i dispositivi audio: {}", e))?;

    let mut result = Vec::new();
    for device in devices {
        let name = device.name().unwrap_or_else(|_| "Dispositivo Sconosciuto".to_string());
        if let Ok(config) = device.default_input_config() {
            result.push(AudioInputDeviceInfo {
                is_default: name == default_name,
                name,
                channels: config.channels(),
                sample_rate: config.sample_rate().0,
            });
        }
    }

    Ok(result)
}

fn sanitize_filename(name: &str) -> String {
    name.chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
        .collect()
}

fn write_samples_to_writers(
    writers: &mut [WavWriter<BufWriter<File>>],
    armed_channels: &[ArmedChannel],
    total_channels: usize,
    samples: &[f32],
    sample_count: &mut u64,
) {
    for frame in samples.chunks_exact(total_channels) {
        for (writer_idx, armed) in armed_channels.iter().enumerate() {
            let ch = (armed.channel_index as usize).min(total_channels.saturating_sub(1));
            let val = frame[ch].clamp(-1.0, 1.0);
            let pcm = (val * i16::MAX as f32) as i16;
            let _ = writers[writer_idx].write_sample(pcm);
        }
        *sample_count += 1;
    }
}

#[tauri::command]
pub fn start_multitrack_recording(
    state: State<'_, RecorderState>,
    device_name: Option<String>,
    output_dir: String,
    armed_channels: Vec<ArmedChannel>,
) -> Result<String, String> {
    if armed_channels.is_empty() {
        return Err("Arma almeno una traccia (pulsante R) prima di registrare.".to_string());
    }

    let mut guard = state
        .active
        .lock()
        .map_err(|_| "Errore lock stato registrazione.".to_string())?;

    if guard.is_some() {
        return Err("Una registrazione è già in corso.".to_string());
    }

    fs::create_dir_all(&output_dir)
        .map_err(|e| format!("Impossibile creare la cartella registrazioni: {}", e))?;

    let host = cpal::default_host();
    let device = match device_name {
        Some(ref name) if !name.is_empty() => host
            .input_devices()
            .map_err(|e| format!("Errore dispositivi: {}", e))?
            .find(|d| d.name().ok().as_deref() == Some(name.as_str()))
            .ok_or_else(|| format!("Dispositivo '{}' non trovato.", name))?,
        _ => host
            .default_input_device()
            .ok_or_else(|| "Nessun microfono o scheda audio di input trovata.".to_string())?,
    };

    let supported = device
        .default_input_config()
        .map_err(|e| format!("Errore configurazione input: {}", e))?;

    let sample_rate = supported.sample_rate().0;
    let total_channels = supported.channels() as usize;
    let sample_format = supported.sample_format();
    let stream_config: StreamConfig = supported.into();

    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);

    let mut file_paths = Vec::new();
    let mut writers = Vec::new();
    let spec = WavSpec {
        channels: 1,
        sample_rate,
        bits_per_sample: 16,
        sample_format: WavSampleFormat::Int,
    };

    for armed in &armed_channels {
        let filename = format!(
            "rec_{}_{}_ch{}.wav",
            timestamp,
            sanitize_filename(&armed.track_name),
            armed.channel_index + 1
        );
        let path = PathBuf::from(&output_dir).join(filename);
        let writer = WavWriter::create(&path, spec)
            .map_err(|e| format!("Errore creazione WAV '{}': {}", path.display(), e))?;
        file_paths.push(path.to_string_lossy().to_string());
        writers.push(writer);
    }

    let stop_flag = Arc::new(AtomicBool::new(false));
    let thread_stop = Arc::clone(&stop_flag);
    let armed_clone = armed_channels.clone();
    let paths_clone = file_paths.clone();

    let join_handle = thread::spawn(move || -> Result<Vec<RecordedTrackResult>, String> {
        let writers_arc = Arc::new(Mutex::new(writers));
        let frames_written = Arc::new(Mutex::new(0u64));
        let err_flag = Arc::new(Mutex::new(None::<String>));

        let w_cb = Arc::clone(&writers_arc);
        let f_cb = Arc::clone(&frames_written);
        let armed_cb = armed_clone.clone();
        let err_cb = Arc::clone(&err_flag);

        let err_handler = move |err: cpal::StreamError| {
            if let Ok(mut e) = err_cb.lock() {
                *e = Some(format!("Errore stream audio: {}", err));
            }
        };

        let stream = match sample_format {
            SampleFormat::F32 => device.build_input_stream(
                &stream_config,
                move |data: &[f32], _| {
                    if let (Ok(mut w), Ok(mut count)) = (w_cb.lock(), f_cb.lock()) {
                        write_samples_to_writers(&mut w, &armed_cb, total_channels, data, &mut count);
                    }
                },
                err_handler,
                None,
            ),
            SampleFormat::I16 => device.build_input_stream(
                &stream_config,
                move |data: &[i16], _| {
                    let f32_buf: Vec<f32> = data
                        .iter()
                        .map(|&s| s as f32 / i16::MAX as f32)
                        .collect();
                    if let (Ok(mut w), Ok(mut count)) = (w_cb.lock(), f_cb.lock()) {
                        write_samples_to_writers(&mut w, &armed_cb, total_channels, &f32_buf, &mut count);
                    }
                },
                err_handler,
                None,
            ),
            SampleFormat::U16 => device.build_input_stream(
                &stream_config,
                move |data: &[u16], _| {
                    let f32_buf: Vec<f32> = data
                        .iter()
                        .map(|&s| (s as f32 / u16::MAX as f32) * 2.0 - 1.0)
                        .collect();
                    if let (Ok(mut w), Ok(mut count)) = (w_cb.lock(), f_cb.lock()) {
                        write_samples_to_writers(&mut w, &armed_cb, total_channels, &f32_buf, &mut count);
                    }
                },
                err_handler,
                None,
            ),
            _ => return Err("Formato campione audio non supportato.".to_string()),
        }
        .map_err(|e| format!("Impossibile avviare lo stream CoreAudio: {}", e))?;

        stream
            .play()
            .map_err(|e| format!("Errore avvio cattura audio: {}", e))?;

        while !thread_stop.load(Ordering::Relaxed) {
            thread::sleep(std::time::Duration::from_millis(50));
        }

        drop(stream);

        let total_frames = frames_written.lock().map(|c| *c).unwrap_or(0);
        let duration_secs = total_frames as f64 / sample_rate as f64;

        let mut locked_writers = writers_arc
            .lock()
            .map_err(|_| "Errore chiusura file WAV.".to_string())?;
        for w in locked_writers.drain(..) {
            let _ = w.finalize();
        }

        if let Ok(Some(err_msg)) = err_flag.lock().map(|g| g.clone()) {
            return Err(err_msg);
        }

        let results = armed_clone
            .into_iter()
            .zip(paths_clone)
            .map(|(armed, file_path)| RecordedTrackResult {
                track_id: armed.track_id,
                channel_index: armed.channel_index,
                file_path,
                duration_secs,
            })
            .collect();

        Ok(results)
    });

    *guard = Some(ActiveRecording {
        stop_flag,
        join_handle,
    });

    Ok(format!(
        "Registrazione multicanale avviata ({} tracce a {} Hz)",
        armed_channels.len(),
        sample_rate
    ))
}

#[tauri::command]
pub fn stop_multitrack_recording(
    state: State<'_, RecorderState>,
) -> Result<Vec<RecordedTrackResult>, String> {
    let active = {
        let mut guard = state
            .active
            .lock()
            .map_err(|_| "Errore lock stato registrazione.".to_string())?;
        guard
            .take()
            .ok_or_else(|| "Nessuna registrazione attiva.".to_string())?
    };

    active.stop_flag.store(true, Ordering::Relaxed);
    active
        .join_handle
        .join()
        .map_err(|_| "Thread registrazione terminato in modo anomalo.".to_string())?
}
