pub const SCALE: f64 = 173.7178;
pub const TAU: f64 = 0.5;
pub const EPSILON: f64 = 0.000001;

#[derive(Debug, Clone, Copy)]
pub struct Rating {
    pub mu: f64,
    pub phi: f64,
    pub sigma: f64,
}

impl Rating {
    pub fn from_glicko(rating: f64, rd: f64, volatility: f64) -> Self {
        Self {
            mu: (rating - 1500.0) / SCALE,
            phi: rd / SCALE,
            sigma: volatility,
        }
    }

    pub fn to_glicko(self) -> (f64, f64, f64) {
        (self.mu * SCALE + 1500.0, self.phi * SCALE, self.sigma)
    }
}

#[inline]
fn g(phi: f64) -> f64 {
    1.0 / (1.0 + 3.0 * phi * phi / (std::f64::consts::PI * std::f64::consts::PI)).sqrt()
}

#[inline]
fn expected(mu: f64, opponent_mu: f64, opponent_phi: f64) -> f64 {
    1.0 / (1.0 + (-g(opponent_phi) * (mu - opponent_mu)).exp())
}

/// Complete single-period Glicko-2 update, including the Illinois volatility
/// convergence iteration. `score` is in [0, 1].
pub fn update(rating: f64, rd: f64, volatility: f64, opponent_rating: f64, opponent_rd: f64, score: f64) -> (f64, f64, f64) {
    let player = Rating::from_glicko(rating, rd, volatility.clamp(0.01, 0.2));
    let opponent = Rating::from_glicko(opponent_rating, opponent_rd, 0.06);
    let score = score.clamp(0.0, 1.0);
    let gj = g(opponent.phi);
    let e = expected(player.mu, opponent.mu, opponent.phi);
    let variance = 1.0 / (gj * gj * e * (1.0 - e));
    let delta = variance * gj * (score - e);

    let a = (player.sigma * player.sigma).ln();
    let f = |x: f64| {
        let ex = x.exp();
        let numerator = ex * (delta * delta - player.phi * player.phi - variance - ex);
        let denominator = 2.0 * (player.phi * player.phi + variance + ex).powi(2);
        numerator / denominator - (x - a) / (TAU * TAU)
    };

    let mut lower = a;
    let mut upper = if delta * delta > player.phi * player.phi + variance {
        (delta * delta - player.phi * player.phi - variance).ln()
    } else {
        let mut k = 1.0;
        while f(a - k * TAU) < 0.0 && k < 100.0 {
            k += 1.0;
        }
        a - k * TAU
    };
    let mut f_lower = f(lower);
    let mut f_upper = f(upper);
    let mut iterations = 0;
    while (upper - lower).abs() > EPSILON && iterations < 100 {
        let next = lower + (lower - upper) * f_lower / (f_upper - f_lower);
        let f_next = f(next);
        if f_next * f_upper < 0.0 {
            lower = upper;
            f_lower = f_upper;
        } else {
            f_lower *= 0.5;
        }
        upper = next;
        f_upper = f_next;
        iterations += 1;
    }
    let new_sigma = (lower / 2.0).exp();
    let phi_star = (player.phi * player.phi + new_sigma * new_sigma).sqrt();
    let new_phi = 1.0 / (1.0 / (phi_star * phi_star) + 1.0 / variance).sqrt();
    let new_mu = player.mu + new_phi * new_phi * gj * (score - e);
    Rating { mu: new_mu, phi: new_phi, sigma: new_sigma }.to_glicko()
}

pub fn session_outcome(accuracy: f64, mean_rt_bio_ms: f64, target_rt_ms: f64) -> f64 {
    let speed_ratio = (target_rt_ms / mean_rt_bio_ms.max(50.0)).clamp(0.0, 1.25);
    let mut outcome = 0.72 * accuracy.clamp(0.0, 1.0) + 0.28 * (speed_ratio / 1.25);
    if accuracy < 0.55 {
        outcome = outcome.min(0.30);
    }
    outcome.clamp(0.0, 1.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn glicko_example_is_stable() {
        let (r, rd, sigma) = update(1500.0, 200.0, 0.06, 1400.0, 30.0, 1.0);
        assert!(r > 1500.0 && rd < 200.0 && sigma > 0.0);
    }

    #[test]
    fn poor_accuracy_is_capped() {
        assert!(session_outcome(0.4, 200.0, 400.0) <= 0.30);
    }
}