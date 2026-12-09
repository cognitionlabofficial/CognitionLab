pub const W: [f64; 17] = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];

#[inline]
pub fn retrievability(elapsed_days: f64, stability: f64) -> f64 {
    if stability <= 0.0 {
        return 0.0;
    }
    (1.0 + (19.0 / 81.0) * (elapsed_days.max(0.0) / stability)).powf(-0.5)
}

#[inline]
pub fn next_interval(stability: f64) -> f64 {
    ((81.0 / 19.0) * stability * (0.90_f64.powf(-2.0) - 1.0)).round().max(1.0)
}

fn initial_stability(grade: i64) -> f64 {
    W[(grade.clamp(1, 4) - 1) as usize].max(0.1)
}

fn initial_difficulty(grade: i64) -> f64 {
    (W[4] - (grade as f64 - 3.0) * W[5]).clamp(1.0, 10.0)
}

fn next_difficulty(difficulty: f64, grade: i64) -> f64 {
    let linear = difficulty - W[6] * (grade as f64 - 3.0);
    (W[7] * initial_difficulty(4) + (1.0 - W[7]) * linear).clamp(1.0, 10.0)
}

fn recall_stability(difficulty: f64, stability: f64, retrievability: f64, grade: i64) -> f64 {
    let hard_penalty = if grade == 2 { W[15] } else { 1.0 };
    let easy_bonus = if grade == 4 { W[16] } else { 1.0 };
    stability * (1.0 + W[8].exp() * (11.0 - difficulty) * stability.powf(-W[9])
        * ((1.0 - retrievability) * W[10]).exp_m1() * hard_penalty * easy_bonus)
}

fn forget_stability(difficulty: f64, stability: f64, retrievability: f64) -> f64 {
    W[11] * difficulty.powf(-W[12]) * ((stability + 1.0).powf(W[13]) - 1.0)
        * ((1.0 - retrievability) * W[14]).exp()
}

#[derive(Debug, Clone)]
pub struct MemoryState {
    pub stability: f64,
    pub difficulty: f64,
    pub elapsed_days: f64,
    pub scheduled_days: f64,
    pub reps: i64,
    pub lapses: i64,
    pub state: i64,
}

pub fn review(previous: &MemoryState, grade: i64, elapsed_days: f64) -> MemoryState {
    let grade = grade.clamp(1, 4);
    let (stability, difficulty) = if previous.reps == 0 || previous.stability <= 0.0 {
        (initial_stability(grade), initial_difficulty(grade))
    } else {
        let r = retrievability(elapsed_days, previous.stability);
        let d = next_difficulty(previous.difficulty, grade);
        let s = if grade == 1 {
            forget_stability(previous.difficulty, previous.stability, r)
        } else {
            recall_stability(previous.difficulty, previous.stability, r, grade)
        };
        (s.max(0.05), d)
    };
    let scheduled_days = if grade == 1 { 1.0 } else { next_interval(stability) };
    MemoryState {
        stability,
        difficulty,
        elapsed_days,
        scheduled_days,
        reps: previous.reps + 1,
        lapses: previous.lapses + i64::from(grade == 1),
        state: if grade == 1 { 3 } else if previous.reps == 0 { 1 } else { 2 },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn retention_and_interval_are_monotonic() {
        assert!(retrievability(1.0, 2.0) > retrievability(5.0, 2.0));
        assert!(next_interval(10.0) > next_interval(2.0));
    }

    #[test]
    fn review_updates_state() {
        let state = MemoryState { stability: 0.0, difficulty: 5.0, elapsed_days: 0.0, scheduled_days: 0.0, reps: 0, lapses: 0, state: 0 };
        let next = review(&state, 3, 0.0);
        assert!(next.stability > 0.0 && next.scheduled_days >= 1.0);
    }
}