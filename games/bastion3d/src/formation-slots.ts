// Formation slots for a group order: melee fill the front rows, ranged the rows behind, each row centred.

export interface FormationSlot {
  /** lateral offset in slots from the centre line (fractional when a row is centred on an even count) */
  col: number;
  /** rows behind the front, 0 = front */
  row: number;
}

/** One slot per soldier, same index as `meleeFlags`. Columns = ceil(sqrt n). Melee take rows from 0, ranged start on
 *  the next row after the last melee row. Within a rank, slots go to soldiers in input order (left to right). */
export function formationSlots(n: number, meleeFlags: readonly boolean[]): FormationSlot[] {
  const cols = Math.ceil(Math.sqrt(n));
  let melee = 0;
  for (let i = 0; i < n; i++) melee += +meleeFlags[i];
  const rangedStart = Math.ceil(melee / cols);
  const out: FormationSlot[] = [];
  let m = 0;
  let r = 0;
  for (let i = 0; i < n; i++) {
    const isMelee = meleeFlags[i];
    const k = isMelee ? m++ : r++;
    const total = isMelee ? melee : n - melee;
    const row = Math.floor(k / cols);
    const inRow = Math.min(cols, total - row * cols);
    out.push({ col: (k % cols) - (inRow - 1) / 2, row: row + (isMelee ? 0 : rangedStart) });
  }
  return out;
}
