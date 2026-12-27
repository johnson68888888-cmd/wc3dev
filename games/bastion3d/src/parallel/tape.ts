// One transferable, on loan to the view until it has copied the live prefixes. The writer and
// reader visit columns in the same order. No map data or Wasm memory is ever detached.
type Column = Uint8Array | Uint16Array | Int32Array | Uint32Array | Float32Array | Float64Array;

export class BattleTape {
  private bytes: Uint8Array<ArrayBuffer>;
  private doubles: Float64Array<ArrayBuffer>;
  private cursor = 0;

  constructor(recycled = new ArrayBuffer(256 * 1024)) {
    this.bytes = new Uint8Array(recycled);
    this.doubles = new Float64Array(recycled);
  }

  get buffer(): ArrayBuffer {
    return this.bytes.buffer;
  }
  get used(): number {
    return this.cursor;
  }

  private grow(end: number): void {
    if (end <= this.bytes.byteLength) return;
    const next = new Uint8Array(Math.max(2 * this.bytes.byteLength, Math.ceil(end / 65536) * 65536));
    next.set(this.bytes.subarray(0, this.cursor));
    this.bytes = next;
    this.doubles = new Float64Array(next.buffer);
  }

  /** For a run of hand-packed numeric records. Reserve once before writing, then advance by the used length. */
  position(): number {
    this.cursor = Math.ceil(this.cursor / 8) * 8;
    return this.cursor / 8;
  }
  reserve(length: number): Float64Array {
    this.grow(this.cursor + 8 * length);
    return this.doubles;
  }
  seek(index: number): void {
    this.cursor = index * 8;
  }

  copy(column: Column, count: number, write: boolean): void {
    const size = count * column.BYTES_PER_ELEMENT;
    if (!size) return;
    if (write) this.grow(this.cursor + size);
    const target = new Uint8Array(column.buffer, column.byteOffset, size);
    if (write) this.bytes.set(target, this.cursor);
    else target.set(this.bytes.subarray(this.cursor, this.cursor + size));
    this.cursor += size;
  }
}

/** A packed store may have more than one value per entity, e.g. three tint components. */
export function liveColumns(store: object, capacity: number): (tape: BattleTape, n: number, write: boolean) => void {
  const rows: { array: Column; width: number }[] = [];
  for (const value of Object.values(store)) {
    if (!ArrayBuffer.isView(value) || value instanceof DataView) continue;
    rows.push({ array: value as Column, width: value.byteLength / (value as Column).BYTES_PER_ELEMENT / capacity });
  }
  return (tape: BattleTape, n: number, write: boolean) => {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      tape.copy(row.array, row.width * n, write);
    }
  };
}
