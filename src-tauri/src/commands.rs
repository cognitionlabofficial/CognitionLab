use crate::{db, math_fsrs, models::*};
use chrono::{Duration, Utc};
use rusqlite::{params, Connection};
use std::sync::Mutex;
use tauri::State;

pub struct DbState(pub Mutex<Connection>);

#[tauri::command]
pub fn get_dashboard_data(state: State<'_, DbState>) -> Result<DashboardData, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::dashboard(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_session(state: State<'_, DbState>, session: SessionLog, target_rt_ms: f64, practice: bool) -> Result<SessionResult, String> {
    let mut conn = state.0.lock().map_err(|e| e.to_string())?;
    db::save_session(&mut conn, &session, target_rt_ms, practice).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn upsert_persona(state: State<'_, DbState>, persona: PersonaCard) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute("INSERT INTO persona_cards(card_id,seed,full_name,role_motive,physical_markers,bio_hook,face_params_json,stability,difficulty,elapsed_days,scheduled_days,reps,lapses,state,last_review,next_review) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16) ON CONFLICT(card_id) DO UPDATE SET full_name=excluded.full_name,role_motive=excluded.role_motive,physical_markers=excluded.physical_markers,bio_hook=excluded.bio_hook,face_params_json=excluded.face_params_json", params![persona.card_id,persona.seed,persona.full_name,persona.role_motive,persona.physical_markers,persona.bio_hook,persona.face_params_json,persona.stability,persona.difficulty,persona.elapsed_days,persona.scheduled_days,persona.reps,persona.lapses,persona.state,persona.last_review,persona.next_review]).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn review_persona(state: State<'_, DbState>, input: ReviewInput) -> Result<PersonaCard, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    let mut card = conn.query_row("SELECT card_id,seed,full_name,role_motive,physical_markers,bio_hook,face_params_json,stability,difficulty,elapsed_days,scheduled_days,reps,lapses,state,last_review,next_review FROM persona_cards WHERE card_id=?1", params![input.card_id], db::persona_from_row).map_err(|e| e.to_string())?;
    let previous = math_fsrs::MemoryState { stability: card.stability, difficulty: card.difficulty, elapsed_days: card.elapsed_days, scheduled_days: card.scheduled_days, reps: card.reps, lapses: card.lapses, state: card.state };
    let next = math_fsrs::review(&previous, input.grade, input.elapsed_days);
    let now = Utc::now();
    card.stability = next.stability;
    card.difficulty = next.difficulty;
    card.elapsed_days = next.elapsed_days;
    card.scheduled_days = next.scheduled_days;
    card.reps = next.reps;
    card.lapses = next.lapses;
    card.state = next.state;
    card.last_review = Some(now.to_rfc3339());
    card.next_review = (now + Duration::milliseconds((next.scheduled_days * 86_400_000.0) as i64)).to_rfc3339();
    conn.execute("UPDATE persona_cards SET stability=?2,difficulty=?3,elapsed_days=?4,scheduled_days=?5,reps=?6,lapses=?7,state=?8,last_review=?9,next_review=?10 WHERE card_id=?1", params![card.card_id,card.stability,card.difficulty,card.elapsed_days,card.scheduled_days,card.reps,card.lapses,card.state,card.last_review,card.next_review]).map_err(|e| e.to_string())?;
    Ok(card)
}

#[tauri::command]
pub fn save_hardware_profile(state: State<'_, DbState>, profile: HardwareProfile) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute("UPDATE hardware_profile SET refresh_rate_hz=?1,frame_interval_ms=?2,input_matrix_lag_ms=?3,audio_base_latency_ms=?4,low_spec_mode=?5,calibrated_at=?6 WHERE id=1", params![profile.refresh_rate_hz,profile.frame_interval_ms,profile.input_matrix_lag_ms,profile.audio_base_latency_ms,profile.low_spec_mode as i64,profile.calibrated_at]).map_err(|e| e.to_string())?;
    Ok(())
}