mod commands;
mod db;
mod math_fsrs;
mod math_glicko2;
mod models;

use commands::DbState;
use std::sync::Mutex;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = app.path().local_data_dir()?.join("CognitionLab2");
            std::fs::create_dir_all(&dir)?;
            let connection = db::open(&dir.join("cognition_lab.db"))?;
            app.manage(DbState(Mutex::new(connection)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_dashboard_data,
            commands::save_session,
            commands::upsert_persona,
            commands::review_persona,
            commands::save_hardware_profile
        ])
        .run(tauri::generate_context!())
        .expect("error while running Cognition Lab 2.0");
}