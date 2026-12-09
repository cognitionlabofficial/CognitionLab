import { clamp } from '../types/cognition';

export class StaircaseController {
  difficulty: number;
  hitStreak = 0;
  readonly start: number;
  private reversals: number[] = [];
  private previousDirection = 0;

  constructor(initialDifficulty: number) {
    this.difficulty = clamp(initialDifficulty, 1, 100);
    this.start = this.difficulty;
  }

  threshold(baseMs: number, slope = 4): number {
    return Math.max(180, baseMs - this.difficulty * slope);
  }

  record(hit: boolean, fast: boolean): number {
    let direction = 0;
    if (hit && fast) {
      this.hitStreak++;
      if (this.hitStreak === 2) {
        this.difficulty = Math.min(100, this.difficulty + 1.6);
        this.hitStreak = 0;
        direction = 1;
      }
    } else {
      this.difficulty = Math.max(1, this.difficulty - 2.3);
      this.hitStreak = 0;
      direction = -1;
    }
    if (direction !== 0 && this.previousDirection !== 0 && direction !== this.previousDirection) {
      this.reversals.push(this.difficulty);
    }
    if (direction !== 0) this.previousDirection = direction;
    return this.difficulty;
  }

  get reversalCount(): number {
    return this.reversals.length;
  }
}

export function targetRtForDifficulty(difficulty: number): number {
  return 700 - difficulty * 3.5;
}
