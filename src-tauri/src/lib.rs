mod ai;
mod audio;
mod recorder;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(recorder::RecorderState::default())
        .invoke_handler(tauri::generate_handler![
            audio::check_environment,
            audio::probe_audio,
            audio::master_audio,
            audio::trim_audio_segments,
            audio::read_audio_bytes,
            recorder::list_audio_inputs,
            recorder::start_multitrack_recording,
            recorder::stop_multitrack_recording,
            ai::check_ai_sidecar,
            ai::transcribe_audio_local,
            ai::synthesize_voice_local
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
