use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CognitiveRating {
    pub vector_id: String,
    pub rating: f64,
    pub rd: f64,
    pub volatility: f64,
    pub sessions_count: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineState {
    pub engine_id: String,
    pub vector_id: String,
    pub current_difficulty: f64,
    pub engine_rating: f64,
    pub engine_rd: f64,
    pub engine_volatility: f64,
    pub best_rt_bio_ms: Option<f64>,
    pub best_accuracy: f64,
    pub total_trials: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionLog {
    pub id: Option<i64>,
    pub engine_id: String,
    pub vector_id: String,
    pub timestamp: String,
    pub duration_sec: f64,
    pub trials_count: i64,
    pub accuracy: f64,
    pub mean_rt_raw_ms: f64,
    pub mean_rt_bio_ms: f64,
    pub rt_std_jitter_ms: f64,
    pub difficulty_start: f64,
    pub difficulty_end: f64,
    pub rating_before: f64,
    pub rating_after: f64,
    pub brier_score: Option<f64>,
    pub telemetry_json: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonaCard {
    pub card_id: String,
    pub seed: i64,
    pub full_name: String,
    pub role_motive: String,
    pub physical_markers: String,
    pub bio_hook: String,
    pub face_params_json: String,
    pub stability: f64,
    pub difficulty: f64,
    pub elapsed_days: f64,
    pub scheduled_days: f64,
    pub reps: i64,
    pub lapses: i64,
    pub state: i64,
    pub last_review: Option<String>,
    pub next_review: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HardwareProfile {
    pub refresh_rate_hz: f64,
    pub frame_interval_ms: f64,
    pub input_matrix_lag_ms: f64,
    pub audio_base_latency_ms: f64,
    pub low_spec_mode: bool,
    pub calibrated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardData {
    pub ratings: Vec<CognitiveRating>,
    pub engines: Vec<EngineState>,
    pub sessions: Vec<SessionLog>,
    pub hardware: HardwareProfile,
    pub personas: Vec<PersonaCard>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionResult {
    pub session_id: i64,
    pub rating_before: f64,
    pub rating_after: f64,
    pub engine_rating_before: f64,
    pub engine_rating_after: f64,
    pub outcome: f64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewInput {
    pub card_id: String,
    pub grade: i64,
    pub elapsed_days: f64,
}