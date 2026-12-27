// Commands: the only way state changes. Plain data, applied at step boundaries, recorded for replay.

export interface Command {
  t: string;
}

export interface CommandDef<W, C> {
  /** Reason the command can't run now, or null. Checked again when applied (state may have changed). */
  validate?: (world: W, cmd: C) => string | null;
  apply: (world: W, cmd: C) => void;
}

/** One definition per command type: `{ build: { validate, apply }, ... }`. */
export type CommandTable<W, U extends Command> = { [K in U['t']]: CommandDef<W, Extract<U, { t: K }>> };

export interface Recorded<U extends Command> {
  step: number;
  cmd: U;
}

export interface Commands<W, U extends Command> {
  /** Queue for the next step. */
  push(cmd: U): void;
  /** Validation without applying (UI previews, disabled buttons). */
  check(world: W, cmd: U): string | null;
  /** Apply everything queued; rejected commands go to `onReject`. Call at the start of a step. */
  flush(world: W, step: number): void;
  /**
   * Validate and apply now, between steps (UI actions that need the result immediately). Logged with `step`, the
   * last completed step, so a replay applies it before step + 1 like a queued command. Returns the reason or null.
   */
  run(world: W, step: number, cmd: U): string | null;
  /**
   * Validate and apply now without logging: for deciders that run inside the step (AI brains), whose decisions a
   * replay recomputes, so a logged copy would apply twice. Returns the reason or null.
   */
  exec(world: W, cmd: U): string | null;
  /** Applied commands in order, for replays and bug reports. */
  readonly log: readonly Recorded<U>[];
  /** Append commands already accepted by the authoritative simulation. Does not apply them twice. */
  record(entries: readonly Recorded<U>[]): void;
  clear(): void;
  /** Clears the queue and replaces the log (loading a save that carries its history). */
  restore(log: readonly Recorded<U>[]): void;
  /** Restore a checkpoint whose command prefix is already in this log. */
  rewind(length: number): void;
}

export function createCommands<W, U extends Command>(
  table: CommandTable<W, U>,
  onReject: (cmd: U, reason: string) => void = () => {},
): Commands<W, U> {
  const queue: U[] = [];
  const log: Recorded<U>[] = [];
  const def = (cmd: U) => (table as unknown as Record<string, CommandDef<W, U> | undefined>)[cmd.t];
  const check = (world: W, cmd: U): string | null => {
    const d = def(cmd);
    if (!d) return `unknown command ${cmd.t}`;
    return d.validate?.(world, cmd) ?? null;
  };
  const exec = (world: W, cmd: U): string | null => {
    const why = check(world, cmd);
    if (why) return why;
    def(cmd)?.apply(world, cmd);
    return null;
  };
  const run = (world: W, step: number, cmd: U): string | null => {
    const why = exec(world, cmd);
    if (!why) log.push({ step, cmd });
    return why;
  };
  return {
    push(cmd) {
      queue.push(cmd);
    },
    check,
    flush(world, step) {
      for (let i = 0; i < queue.length; i++) {
        const cmd = queue[i];
        const why = run(world, step, cmd);
        if (why) onReject(cmd, why);
      }
      queue.length = 0;
    },
    run,
    exec,
    log,
    record(entries) {
      for (const r of entries) log.push(r);
    },
    clear() {
      queue.length = 0;
      log.length = 0;
    },
    rewind(length) {
      if (!Number.isInteger(length) || length < 0 || length > log.length) throw new RangeError('Invalid log cursor');
      queue.length = 0;
      log.length = length;
    },
    restore(saved) {
      queue.length = 0;
      log.length = 0;
      // not push(...saved): a long game's log would overflow the argument limit
      for (const r of saved) log.push(r);
    },
  };
}

/** Feeds a recorded log back step by step (replay tests, bug repro). */
export function replayer<U extends Command>(log: readonly Recorded<U>[]): (step: number, push: (c: U) => void) => void {
  let i = 0;
  return (step, push) => {
    while (i < log.length && log[i].step <= step) push(log[i++].cmd);
  };
}
