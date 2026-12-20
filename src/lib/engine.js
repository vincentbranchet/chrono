// Timer engine. Pure: every method takes the current time (ms, monotonic clock) as argument,
// so the remaining time is always derived from the clock and never drifts.

export const TICK_COUNT = 3;

export class Run {
  /** @param segments output of expandSeries() */
  constructor(segments) {
    if (segments.length === 0) throw new Error('Nothing to run');
    this.segments = segments;
    this.status = 'idle'; // idle | running | paused | waiting | finished
    this.index = 0;
    this.endAt = 0; // running: clock time at which the current segment ends
    this.pausedRemaining = 0; // paused: remaining time of the current segment
    this.startedAt = null;
    this.finishedAt = null;
  }

  get current() {
    return this.segments[this.index] ?? null;
  }

  get next() {
    return this.segments[this.index + 1] ?? null;
  }

  start(now) {
    this.startedAt = now;
    this.#enter(0, now);
  }

  /** Moves past every segment that ended before `now`. Returns true if the segment changed. */
  update(now) {
    const before = this.index;
    while (this.status === 'running' && now >= this.endAt) this.#enter(this.index + 1, this.endAt);
    return this.index !== before;
  }

  pause(now) {
    this.update(now);
    if (this.status !== 'running') return;
    this.pausedRemaining = this.endAt - now;
    this.status = 'paused';
  }

  resume(now) {
    if (this.status !== 'paused') return;
    this.endAt = now + this.pausedRemaining;
    this.status = 'running';
  }

  /** Leaves a wait step. */
  advance(now) {
    if (this.status === 'waiting') this.#enter(this.index + 1, now);
  }

  /** Remaining time of the current segment in ms, null for a wait step. */
  remaining(now) {
    switch (this.status) {
      case 'running':
        return Math.max(0, this.endAt - now);
      case 'paused':
        return this.pausedRemaining;
      case 'waiting':
        return null;
      case 'finished':
        return 0;
      default:
        return this.current?.durationMs ?? null;
    }
  }

  /** Total time from start to end of the series, pauses included. */
  get elapsedTotal() {
    return this.finishedAt === null ? null : this.finishedAt - this.startedAt;
  }

  /**
   * Sound cues whose time falls in [from, to), following the running chain of timed segments
   * from the current one. Each cue: { id, at, type: 'tick' | 'end' | 'finish' }.
   * The id is stable for a given cue as long as the schedule does not shift (pause, wait step).
   */
  cuesBetween(from, to) {
    const cues = [];
    if (this.status !== 'running') return cues;
    let i = this.index;
    let end = this.endAt;
    let start = end - this.segments[i].durationMs;
    while (i < this.segments.length && start < to) {
      for (let k = TICK_COUNT; k >= 1; k--) {
        const at = end - k * 1000;
        if (at > start) pushCue(cues, i, 'tick', at, from, to);
      }
      const isLast = i === this.segments.length - 1;
      pushCue(cues, i, isLast ? 'finish' : 'end', end, from, to);
      const following = this.segments[i + 1];
      if (!following || following.durationMs === null) break;
      i++;
      start = end;
      end = start + following.durationMs;
    }
    return cues;
  }

  #enter(index, at) {
    this.index = index;
    const segment = this.segments[index];
    if (!segment) {
      this.index = this.segments.length - 1;
      this.status = 'finished';
      this.finishedAt = at;
    } else if (segment.durationMs === null) {
      this.status = 'waiting';
    } else {
      this.status = 'running';
      this.endAt = at + segment.durationMs;
    }
  }
}

function pushCue(cues, index, type, at, from, to) {
  if (at >= from && at < to) cues.push({ id: `${index}:${type}:${Math.round(at)}`, at, type });
}
