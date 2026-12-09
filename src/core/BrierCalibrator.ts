export interface WagerObservation {
  confidence: number;
  outcome: 0 | 1;
}

export interface CalibrationResult {
  brierScore: number;
  calibrationSkillIndex: number;
  overconfidenceDelta: number;
  resolutionScore: number;
  reliability: number;
  bins: { predicted: number; observed: number; count: number }[];
}

export class BrierCalibrator {
  private observations: WagerObservation[] = [];

  add(confidence: number, outcome: 0 | 1): void {
    this.observations.push({ confidence: Math.max(0.5, Math.min(0.99, confidence)), outcome });
  }

  clear(): void {
    this.observations.length = 0;
  }

  result(): CalibrationResult {
    const n = this.observations.length;
    if (!n) return { brierScore: 0, calibrationSkillIndex: 100, overconfidenceDelta: 0, resolutionScore: 0, reliability: 0, bins: [] };
    let squared = 0;
    let signed = 0;
    for (const { confidence, outcome } of this.observations) {
      squared += (confidence - outcome) ** 2;
      signed += confidence - outcome;
    }
    const brierScore = squared / n;
    const baseRate = this.observations.reduce((s, o) => s + o.outcome, 0) / n;
    const bins = [0.55, 0.65, 0.75, 0.85, 0.95].map((center) => {
      const members = this.observations.filter((o) => Math.abs(o.confidence - center) < 0.051);
      return {
        predicted: center,
        observed: members.length ? members.reduce((s, o) => s + o.outcome, 0) / members.length : 0,
        count: members.length
      };
    });
    let reliability = 0;
    let resolution = 0;
    for (const bin of bins) {
      reliability += bin.count * (bin.predicted - bin.observed) ** 2;
      resolution += bin.count * (bin.observed - baseRate) ** 2;
    }
    return {
      brierScore,
      calibrationSkillIndex: 100 * (1 - 4 * Math.min(0.25, brierScore)),
      overconfidenceDelta: signed / n,
      resolutionScore: resolution / n,
      reliability: reliability / n,
      bins
    };
  }
}
