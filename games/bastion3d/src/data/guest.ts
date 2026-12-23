// The mark of a soldier whose blows, skills and body are somebody else's rules (units/guest.ts).
import type { CourtId } from './court-wild.ts';

export interface Guest {
  readonly id: CourtId;
  /** Radius of the body, m. */
  readonly body: number;
  /** Height its middle is struck at, m, where that is not a man's. */
  readonly high?: number;
}
