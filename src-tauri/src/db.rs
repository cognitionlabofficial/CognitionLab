use crate::models::*;
use chrono::Utc;
use rusqlite::{params, Connection, Result};
use std::path::Path;

const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS cognitive_ratings (
    vector_id TEXT PRIMARY KEY,
    rating REAL NOT NULL DEFAULT 1500.0,
    rd REAL NOT NULL DEFAULT 350.0,
    volatility REAL NOT NULL DEFAULT 0.06,
    sessions_count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS engine_states (
    engine_id TEXT PRIMARY KEY,
    vector_id TEXT NOT NULL,
    current_difficulty REAL NOT NULL DEFAULT 10.0,
    engine_rating REAL NOT NULL DEFAULT 1500.0,
    engine_rd REAL NOT NULL DEFAULT 350.0,
    engine_volatility REAL NOT NULL DEFAULT 0.06,
    best_rt_bio_ms REAL,
    best_accuracy REAL DEFAULT 0.0,
    total_trials INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS session_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    engine_id TEXT NOT NULL,
    vector_id TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    duration_sec REAL NOT NULL,
    trials_count INTEGER NOT NULL,
    accuracy REAL NOT NULL,
    mean_rt_raw_ms REAL NOT NULL,
    mean_rt_bio_ms REAL NOT NULL,
    rt_std_jitter_ms REAL NOT NULL,
    difficulty_start REAL NOT NULL,
    difficulty_end REAL NOT NULL,
    rating_before REAL NOT NULL,
    rating_after REAL NOT NULL,
    brier_score REAL,
    telemetry_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS persona_cards (
    card_id TEXT PRIMARY KEY,
    seed INTEGER NOT NULL,
    full_name TEXT NOT NULL,
    role_motive TEXT NOT NULL,
    physical_markers TEXT NOT NULL,
    bio_hook TEXT NOT NULL,
    face_params_json TEXT NOT NULL,
    stability REAL NOT NULL DEFAULT 0.0,
    difficulty REAL NOT NULL DEFAULT 5.0,
    elapsed_days REAL NOT NULL DEFAULT 0.0,
    scheduled_days REAL NOT NULL DEFAULT 0.0,
    reps INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    state INTEGER NOT NULL DEFAULT 0,
    last_review TEXT,
    next_review TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS hardware_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    refresh_rate_hz REAL NOT NULL DEFAULT 60.0,
    frame_interval_ms REAL NOT NULL DEFAULT 16.67,
    input_matrix_lag_ms REAL NOT NULL DEFAULT 8.0,
    audio_base_latency_ms REAL NOT NULL DEFAULT 15.0,
    low_spec_mode INTEGER NOT NULL DEFAULT 1,
    calibrated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_engine_time ON session_logs(engine_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_personas_due ON persona_cards(next_review);
"#;

pub const VECTORS: [&str; 5] = ["SPEED", "COMPUTE", "FLUID_IQ", "SOCIAL_MEMORY", "EPISTEMIC_LOGIC"];
pub const ENGINES: [(&str, &str); 20] = [
    ("E01", "SPEED"), ("E02", "SPEED"), ("E03", "SPEED"), ("E04", "SPEED"),
    ("E05", "COMPUTE"), ("E06", "COMPUTE"), ("E07", "FLUID_IQ"), ("E08", "COMPUTE"),
    ("E09", "SOCIAL_MEMORY"), ("E10", "SOCIAL_MEMORY"), ("E11", "SOCIAL_MEMORY"), ("E12", "SOCIAL_MEMORY"),
    ("E13", "EPISTEMIC_LOGIC"), ("E14", "EPISTEMIC_LOGIC"), ("E15", "EPISTEMIC_LOGIC"), ("E16", "EPISTEMIC_LOGIC"),
    ("E17", "SPEED"), ("E18", "COMPUTE"), ("E19", "FLUID_IQ"), ("E20", "EPISTEMIC_LOGIC"),
];

pub fn open(path: &Path) -> Result<Connection> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).ok();
    }
    let conn = Connection::open(path)?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "synchronous", "NORMAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    conn.execute_batch(SCHEMA)?;
    seed(&conn)?;
    Ok(conn)
}

fn seed(conn: &Connection) -> Result<()> {
    let now = Utc::now().to_rfc3339();
    for vector in VECTORS {
        conn.execute("INSERT OR IGNORE INTO cognitive_ratings(vector_id, updated_at) VALUES(?1, ?2)", params![vector, now])?;
    }
    for (engine, vector) in ENGINES {
        conn.execute("INSERT OR IGNORE INTO engine_states(engine_id, vector_id, updated_at) VALUES(?1, ?2, ?3)", params![engine, vector, now])?;
    }
    conn.execute("INSERT OR IGNORE INTO hardware_profile(id, calibrated_at) VALUES(1, ?1)", params![now])?;
    Ok(())
}

pub fn dashboard(conn: &Connection) -> Result<DashboardData> {
    let mut rating_stmt = conn.prepare("SELECT vector_id, rating, rd, volatility, sessions_count, updated_at FROM cognitive_ratings ORDER BY vector_id")?;
    let ratings = rating_stmt.query_map([], |r| Ok(CognitiveRating {
        vector_id: r.get(0)?, rating: r.get(1)?, rd: r.get(2)?, volatility: r.get(3)?,
        sessions_count: r.get(4)?, updated_at: r.get(5)?,
    }))?.collect::<Result<Vec<_>>>()?;
    let mut engine_stmt = conn.prepare("SELECT engine_id, vector_id, current_difficulty, engine_rating, engine_rd, engine_volatility, best_rt_bio_ms, best_accuracy, total_trials, updated_at FROM engine_states ORDER BY engine_id")?;
    let engines = engine_stmt.query_map([], |r| Ok(EngineState {
        engine_id: r.get(0)?, vector_id: r.get(1)?, current_difficulty: r.get(2)?,
        engine_rating: r.get(3)?, engine_rd: r.get(4)?, engine_volatility: r.get(5)?,
        best_rt_bio_ms: r.get(6)?, best_accuracy: r.get(7)?, total_trials: r.get(8)?, updated_at: r.get(9)?,
    }))?.collect::<Result<Vec<_>>>()?;
    let mut session_stmt = conn.prepare("SELECT id, engine_id, vector_id, timestamp, duration_sec, trials_count, accuracy, mean_rt_raw_ms, mean_rt_bio_ms, rt_std_jitter_ms, difficulty_start, difficulty_end, rating_before, rating_after, brier_score, telemetry_json FROM session_logs ORDER BY id DESC LIMIT 500")?;
    let mut sessions = session_stmt.query_map([], |r| Ok(SessionLog {
        id: r.get(0)?, engine_id: r.get(1)?, vector_id: r.get(2)?, timestamp: r.get(3)?,
        duration_sec: r.get(4)?, trials_count: r.get(5)?, accuracy: r.get(6)?,
        mean_rt_raw_ms: r.get(7)?, mean_rt_bio_ms: r.get(8)?, rt_std_jitter_ms: r.get(9)?,
        difficulty_start: r.get(10)?, difficulty_end: r.get(11)?, rating_before: r.get(12)?,
        rating_after: r.get(13)?, brier_score: r.get(14)?, telemetry_json: r.get(15)?,
    }))?.collect::<Result<Vec<_>>>()?;
    sessions.reverse();
    let hardware = conn.query_row("SELECT refresh_rate_hz, frame_interval_ms, input_matrix_lag_ms, audio_base_latency_ms, low_spec_mode, calibrated_at FROM hardware_profile WHERE id=1", [], |r| Ok(HardwareProfile {
        refresh_rate_hz: r.get(0)?, frame_interval_ms: r.get(1)?, input_matrix_lag_ms: r.get(2)?,
        audio_base_latency_ms: r.get(3)?, low_spec_mode: r.get::<_, i64>(4)? == 1, calibrated_at: r.get(5)?,
    }))?;
    let mut persona_stmt = conn.prepare("SELECT card_id, seed, full_name, role_motive, physical_markers, bio_hook, face_params_json, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, last_review, next_review FROM persona_cards ORDER BY next_review")?;
    let personas = persona_stmt.query_map([], persona_from_row)?.collect::<Result<Vec<_>>>()?;
    Ok(DashboardData { ratings, engines, sessions, hardware, personas })
}

pub fn persona_from_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<PersonaCard> {
    Ok(PersonaCard {
        card_id: r.get(0)?, seed: r.get(1)?, full_name: r.get(2)?, role_motive: r.get(3)?,
        physical_markers: r.get(4)?, bio_hook: r.get(5)?, face_params_json: r.get(6)?,
        stability: r.get(7)?, difficulty: r.get(8)?, elapsed_days: r.get(9)?,
        scheduled_days: r.get(10)?, reps: r.get(11)?, lapses: r.get(12)?, state: r.get(13)?,
        last_review: r.get(14)?, next_review: r.get(15)?,
    })
}

pub fn save_session(conn: &mut Connection, session: &SessionLog, target_rt_ms: f64, practice: bool) -> Result<SessionResult> {
    let tx = conn.transaction()?;
    let (engine_rating, engine_rd, engine_volatility, old_best_rt, old_best_accuracy): (f64, f64, f64, Option<f64>, f64) = tx.query_row(
        "SELECT engine_rating, engine_rd, engine_volatility, best_rt_bio_ms, best_accuracy FROM engine_states WHERE engine_id=?1",
        params![session.engine_id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)))?;
    let (vector_rating, vector_rd, vector_volatility): (f64, f64, f64) = tx.query_row(
        "SELECT rating, rd, volatility FROM cognitive_ratings WHERE vector_id=?1",
        params![session.vector_id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?;
    let avg_difficulty = (session.difficulty_start + session.difficulty_end) * 0.5;
    let opponent = 1000.0 + avg_difficulty * 18.0;
    let outcome = crate::math_glicko2::session_outcome(session.accuracy, session.mean_rt_bio_ms, target_rt_ms);
    let (new_engine, new_vector) = if practice {
        (
            (engine_rating, engine_rd, engine_volatility),
            (vector_rating, vector_rd, vector_volatility),
        )
    } else {
        (
            crate::math_glicko2::update(engine_rating, engine_rd, engine_volatility, opponent, 65.0, outcome),
            crate::math_glicko2::update(vector_rating, vector_rd, vector_volatility, opponent, 65.0, outcome),
        )
    };
    let now = Utc::now().to_rfc3339();
    let best_rt = Some(old_best_rt.map_or(session.mean_rt_bio_ms, |v| v.min(session.mean_rt_bio_ms)));
    tx.execute("UPDATE engine_states SET current_difficulty=?2, engine_rating=?3, engine_rd=?4, engine_volatility=?5, best_rt_bio_ms=?6, best_accuracy=?7, total_trials=total_trials+?8, updated_at=?9 WHERE engine_id=?1",
        params![session.engine_id, session.difficulty_end.clamp(1.0, 100.0), new_engine.0, new_engine.1, new_engine.2, best_rt, old_best_accuracy.max(session.accuracy), session.trials_count, now])?;
    if !practice {
        tx.execute("UPDATE cognitive_ratings SET rating=?2, rd=?3, volatility=?4, sessions_count=sessions_count+1, updated_at=?5 WHERE vector_id=?1",
            params![session.vector_id, new_vector.0, new_vector.1, new_vector.2, now])?;
    }
    tx.execute("INSERT INTO session_logs(engine_id, vector_id, timestamp, duration_sec, trials_count, accuracy, mean_rt_raw_ms, mean_rt_bio_ms, rt_std_jitter_ms, difficulty_start, difficulty_end, rating_before, rating_after, brier_score, telemetry_json) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15)",
        params![session.engine_id, session.vector_id, session.timestamp, session.duration_sec, session.trials_count, session.accuracy, session.mean_rt_raw_ms, session.mean_rt_bio_ms, session.rt_std_jitter_ms, session.difficulty_start, session.difficulty_end, vector_rating, new_vector.0, session.brier_score, session.telemetry_json])?;
    let id = tx.last_insert_rowid();
    tx.commit()?;
    Ok(SessionResult {
        session_id: id,
        rating_before: vector_rating,
        rating_after: new_vector.0,
        engine_rating_before: engine_rating,
        engine_rating_after: new_engine.0,
        outcome,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn memory_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(SCHEMA).unwrap();
        seed(&conn).unwrap();
        conn
    }

    #[test]
    fn seeds_all_vectors_and_engines() {
        let conn = memory_db();
        let vectors: i64 = conn.query_row("SELECT COUNT(*) FROM cognitive_ratings", [], |r| r.get(0)).unwrap();
        let engines: i64 = conn.query_row("SELECT COUNT(*) FROM engine_states", [], |r| r.get(0)).unwrap();
        assert_eq!(vectors, 5);
        assert_eq!(engines, 20);
    }

    #[test]
    fn session_updates_engine_vector_and_history() {
        let mut conn = memory_db();
        let session = SessionLog {
            id: None, engine_id: "E01".into(), vector_id: "SPEED".into(), timestamp: Utc::now().to_rfc3339(),
            duration_sec: 12.0, trials_count: 40, accuracy: 0.85, mean_rt_raw_ms: 390.0,
            mean_rt_bio_ms: 360.0, rt_std_jitter_ms: 24.0, difficulty_start: 10.0,
            difficulty_end: 14.0, rating_before: 1500.0, rating_after: 1500.0,
            brier_score: None, telemetry_json: "{}".into(),
        };
        let result = save_session(&mut conn, &session, 500.0, false).unwrap();
        assert_eq!(result.session_id, 1);
        let count: i64 = conn.query_row("SELECT total_trials FROM engine_states WHERE engine_id='E01'", [], |r| r.get(0)).unwrap();
        assert_eq!(count, 40);
    }

    #[test]
    fn practice_session_saves_stats_without_changing_elo() {
        let mut conn = memory_db();
        let session = SessionLog {
            id: None, engine_id: "E01".into(), vector_id: "SPEED".into(), timestamp: Utc::now().to_rfc3339(),
            duration_sec: 12.0, trials_count: 40, accuracy: 0.85, mean_rt_raw_ms: 390.0,
            mean_rt_bio_ms: 360.0, rt_std_jitter_ms: 24.0, difficulty_start: 10.0,
            difficulty_end: 14.0, rating_before: 0.0, rating_after: 0.0,
            brier_score: None, telemetry_json: "{\"sessionMode\":\"practice\"}".into(),
        };
        let result = save_session(&mut conn, &session, 500.0, true).unwrap();
        assert_eq!(result.rating_before, 1500.0);
        assert_eq!(result.rating_after, 1500.0);
        assert_eq!(result.engine_rating_before, 1500.0);
        assert_eq!(result.engine_rating_after, 1500.0);

        let (rating, rd, sessions_count): (f64, f64, i64) = conn.query_row(
            "SELECT rating, rd, sessions_count FROM cognitive_ratings WHERE vector_id='SPEED'",
            [], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?))).unwrap();
        assert_eq!((rating, rd, sessions_count), (1500.0, 350.0, 0));

        let (engine_rating, engine_rd, difficulty, trials, best_accuracy): (f64, f64, f64, i64, f64) = conn.query_row(
            "SELECT engine_rating, engine_rd, current_difficulty, total_trials, best_accuracy FROM engine_states WHERE engine_id='E01'",
            [], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?))).unwrap();
        assert_eq!((engine_rating, engine_rd, difficulty, trials, best_accuracy), (1500.0, 350.0, 14.0, 40, 0.85));

        let (rating_before, rating_after): (f64, f64) = conn.query_row(
            "SELECT rating_before, rating_after FROM session_logs WHERE id=?1",
            params![result.session_id], |r| Ok((r.get(0)?, r.get(1)?))).unwrap();
        assert_eq!((rating_before, rating_after), (1500.0, 1500.0));
    }
}
