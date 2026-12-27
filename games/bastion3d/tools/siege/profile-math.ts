// Frame intervals and worker dispatches use the same browser timeline after adjusting for each clock's origin.
import type { PassTimes } from './timestamps.ts';

export type Frame = PassTimes & {
  at: number;
  step: number;
  intervalMs: number;
  loopMs: number;
  replyMs: number;
  armyMs: number;
  soldierMs: number;
  guestMs: number;
  ringMs: number;
  culled: number;
};

interface WorkerSample {
  origin: number;
  spans: { start: number; picture: number; end: number }[];
}

type Measurement = Frame & { mainMs: number; battleMs: number; checkpointMs: number; workerMs: number; gpuMs: number };

export function joinFrames(rows: Frame[], origin: number, worker?: WorkerSample): Measurement[] {
  const spans = worker?.spans ?? [];
  const offset = worker ? origin - worker.origin : 0;
  let i = 0;
  return rows.map((row) => {
    const until = row.at + offset;
    const since = until - row.intervalMs;
    while (i < spans.length && spans[i].end <= since) i++;
    let battleMs = 0;
    let checkpointMs = 0;
    for (let j = i; j < spans.length && spans[j].start < until; j++) {
      const { start, picture, end } = spans[j];
      battleMs += Math.max(0, Math.min(until, picture) - Math.max(since, start));
      checkpointMs += Math.max(0, Math.min(until, end) - Math.max(since, picture));
    }
    return {
      ...row,
      mainMs: row.loopMs + row.replyMs,
      battleMs,
      checkpointMs,
      workerMs: battleMs + checkpointMs,
      gpuMs: row.renderMs + row.computeMs,
    };
  });
}
