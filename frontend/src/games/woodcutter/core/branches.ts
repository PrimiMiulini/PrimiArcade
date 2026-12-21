import type { Rng } from './rng'

export type Side = 'left' | 'right'
/** A tree segment's branch: on one side, or none. */
export type Branch = Side | null

export const opposite = (side: Side): Side => (side === 'left' ? 'right' : 'left')

export interface BranchRules {
  branchChance: number
  maxEmptyRun: number
}

/**
 * Generates the tree from the bottom up, one segment at a time.
 *
 * Fairness rule: a branch is never placed directly above a branch on the
 * other side. With branches on the left at segment N and on the right at
 * N+1, the player can stand on neither side, so the run would end no matter
 * what they press. Same-side stacks are fine (stay on the other side).
 */
export class BranchGenerator {
  private last: Branch = null
  private emptyRun = 0
  private readonly rng: Rng

  constructor(rng: Rng) {
    this.rng = rng
  }

  /** Restarts generation as if the segment below were empty. */
  reset(): void {
    this.last = null
    this.emptyRun = 0
  }

  next(rules: BranchRules): Branch {
    // Right after a branch, the next segment may only repeat that side or be empty.
    const wantsBranch = this.emptyRun >= rules.maxEmptyRun || this.rng() < rules.branchChance
    let branch: Branch = null
    if (wantsBranch) {
      if (this.last === null) {
        branch = this.rng() < 0.5 ? 'left' : 'right'
      } else if (this.rng() < 0.35) {
        // Repeat the same side now and then; otherwise leave a gap so the side can flip.
        branch = this.last
      }
    }
    this.emptyRun = branch === null ? this.emptyRun + 1 : 0
    this.last = branch
    return branch
  }
}

/** True when no two adjacent segments hold branches on opposite sides. */
export function isFairSequence(branches: readonly Branch[]): boolean {
  for (let i = 1; i < branches.length; i++) {
    const a = branches[i - 1]
    const b = branches[i]
    if (a && b && a !== b) return false
  }
  return true
}
