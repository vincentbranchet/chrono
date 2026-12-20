import { describe, expect, it } from 'vitest';
import { Run } from '../src/lib/engine.js';

const timed = (name, seconds) => ({ kind: 'step', name, durationMs: seconds * 1000, round: null, rounds: null });
const wait = (name) => ({ kind: 'step', name, durationMs: null, round: null, rounds: null });

describe('Run', () => {
  it('derives the remaining time from the clock', () => {
    const run = new Run([timed('A', 10)]);
    run.start(1000);
    expect(run.remaining(1000)).toBe(10000);
    expect(run.remaining(4500)).toBe(6500);
  });

  it('chains segments exactly, without drift', () => {
    const run = new Run([timed('A', 10), timed('B', 5), timed('C', 5)]);
    run.start(0);
    run.update(10_016); // a frame slightly after the end of A
    expect(run.current.name).toBe('B');
    expect(run.remaining(10_016)).toBe(4984); // B started at 10 000, not 10 016
  });

  it('catches up after a long suspension', () => {
    const run = new Run([timed('A', 10), timed('B', 5), timed('C', 5)]);
    run.start(0);
    expect(run.update(17_000)).toBe(true);
    expect(run.current.name).toBe('C');
    expect(run.remaining(17_000)).toBe(3000);
    run.update(25_000);
    expect(run.status).toBe('finished');
    expect(run.elapsedTotal).toBe(20_000);
  });

  it('freezes the remaining time while paused', () => {
    const run = new Run([timed('A', 10)]);
    run.start(0);
    run.pause(3000);
    expect(run.status).toBe('paused');
    expect(run.remaining(50_000)).toBe(7000);
    run.resume(50_000);
    expect(run.remaining(51_000)).toBe(6000);
    run.update(57_000);
    expect(run.status).toBe('finished');
    expect(run.elapsedTotal).toBe(57_000);
  });

  it('stops at a wait step until advance()', () => {
    const run = new Run([timed('A', 5), wait('W'), timed('B', 5)]);
    run.start(0);
    run.update(60_000);
    expect(run.status).toBe('waiting');
    expect(run.current.name).toBe('W');
    expect(run.remaining(60_000)).toBeNull();
    run.advance(70_000);
    expect(run.current.name).toBe('B');
    expect(run.remaining(71_000)).toBe(4000);
  });

  it('finishes on a final wait step when tapped', () => {
    const run = new Run([timed('A', 5), wait('W')]);
    run.start(0);
    run.update(5000);
    run.advance(9000);
    expect(run.status).toBe('finished');
    expect(run.elapsedTotal).toBe(9000);
  });

  it('ignores pause outside of a running segment', () => {
    const run = new Run([wait('W'), timed('A', 5)]);
    run.start(0);
    run.pause(100);
    expect(run.status).toBe('waiting');
  });
});

describe('Run.cuesBetween', () => {
  const at = (cues) => cues.map((c) => `${c.type}@${c.at}`);

  it('ticks at 3, 2, 1 s before the end, then a long beep at the end', () => {
    const run = new Run([timed('A', 10), timed('B', 10)]);
    run.start(0);
    expect(at(run.cuesBetween(0, 11_000))).toEqual(['tick@7000', 'tick@8000', 'tick@9000', 'end@10000']);
  });

  it('marks the end of the last segment as finish', () => {
    const run = new Run([timed('A', 10)]);
    run.start(0);
    expect(at(run.cuesBetween(9500, 20_000))).toEqual(['finish@10000']);
  });

  it('only gives the remaining ticks for steps shorter than 3 s', () => {
    const run = new Run([timed('A', 2), timed('B', 3)]);
    run.start(0);
    expect(at(run.cuesBetween(0, 10_000))).toEqual(['tick@1000', 'end@2000', 'tick@3000', 'tick@4000', 'finish@5000']);
  });

  it('stops looking ahead at a wait step', () => {
    const run = new Run([timed('A', 4), wait('W'), timed('B', 4)]);
    run.start(0);
    expect(at(run.cuesBetween(0, 100_000))).toEqual(['tick@1000', 'tick@2000', 'tick@3000', 'end@4000']);
  });

  it('gives nothing while paused, and shifted cues after resuming', () => {
    const run = new Run([timed('A', 10)]);
    run.start(0);
    run.pause(5000);
    expect(run.cuesBetween(0, 100_000)).toEqual([]);
    run.resume(20_000);
    expect(at(run.cuesBetween(20_000, 100_000))).toEqual(['tick@22000', 'tick@23000', 'tick@24000', 'finish@25000']);
  });

  it('keeps cue ids stable between calls', () => {
    const run = new Run([timed('A', 10)]);
    run.start(0);
    const first = run.cuesBetween(6500, 8500).map((c) => c.id);
    const second = run.cuesBetween(7500, 9500).map((c) => c.id);
    expect(first[1]).toBe(second[0]);
  });
});
