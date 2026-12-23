// The mark of a soldier whose blows, skills and body are somebody else's rules (units/guest.ts).
import type { GuardId } from './hall-posts.ts';

export interface Guest {
  readonly id: GuardId;
  /** Radius of the body, m. */
  readonly body: number;
  /** Height its middle is struck at, m, where that is not a man's. */
  readonly high?: number;
}
