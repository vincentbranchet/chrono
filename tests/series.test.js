import { describe, expect, it } from 'vitest';
import {
  cloneSeries,
  createBlock,
  createSeries,
  createStep,
  DEFAULT_COLOR,
  expandSeries,
  normalizeSeries,
  STEP_COLORS,
  stepCount,
  totalSeconds,
} from '../src/lib/series.js';
import { formatDuration, formatRemaining, joinSeconds } from '../src/lib/duration.js';

function sample() {
  return createSeries({
    name: 'HIIT',
    prepSeconds: 10,
    items: [
      createStep('Échauffement', 300),
      createBlock(3, [createStep('Travail', 30), createStep('Repos', 10)]),
      createStep('Étirements', null),
    ],
  });
}

describe('expandSeries', () => {
  it('unrolls blocks in order, after the preparation', () => {
    const segments = expandSeries(sample());
    expect(segments.map((s) => s.name)).toEqual([
      'Préparation',
      'Échauffement',
      'Travail', 'Repos',
      'Travail', 'Repos',
      'Travail', 'Repos',
      'Étirements',
    ]);
    expect(segments[0].kind).toBe('prep');
    expect(segments[4]).toMatchObject({ name: 'Travail', round: 2, rounds: 3, durationMs: 30000 });
    expect(segments[1].round).toBeNull();
    expect(segments.at(-1).durationMs).toBeNull();
  });

  it('gives each step segment its own colour, none to the preparation', () => {
    const series = sample();
    series.items[1].steps[0].color = 'green';
    series.items[1].steps[1].color = 'pink';
    const colors = expandSeries(series).map((s) => s.color);
    expect(colors).toEqual([null, 'white', 'green', 'pink', 'green', 'pink', 'green', 'pink', 'white']);
  });

  it('has no preparation segment when it is 0', () => {
    const series = sample();
    series.prepSeconds = 0;
    expect(expandSeries(series)[0].name).toBe('Échauffement');
  });
});

describe('totals', () => {
  it('counts timed durations, preparation included, wait steps excluded', () => {
    expect(totalSeconds(sample())).toBe(10 + 300 + 3 * 40);
  });

  it('counts unrolled steps', () => {
    expect(stepCount(sample())).toBe(1 + 6 + 1);
  });
});

describe('normalizeSeries', () => {
  it('accepts a valid series unchanged', () => {
    const series = sample();
    expect(normalizeSeries(cloneSeries(series))).toEqual(series);
  });

  it('rejects invalid durations and nested blocks', () => {
    const tooLong = sample();
    tooLong.items[0].seconds = 100 * 60;
    expect(() => normalizeSeries(tooLong)).toThrow(/durée/);

    const nested = sample();
    nested.items[1].steps.push(createBlock());
    expect(() => normalizeSeries(nested)).toThrow();

    expect(() => normalizeSeries({ name: 'x' })).toThrow();
    expect(() => normalizeSeries(null)).toThrow();
  });

  it('trims names and replaces missing ids', () => {
    const result = normalizeSeries({ name: '  Abdos  ', prepSeconds: 5, items: [{ type: 'step', name: 1, seconds: 20 }] });
    expect(result.name).toBe('Abdos');
    expect(result.items[0].name).toBe('');
    expect(result.id).toBeTruthy();
  });

  it('keeps a known step colour and falls back to white otherwise', () => {
    const series = sample();
    series.items[0].color = 'pink';
    series.items[1].steps[1].color = 'teal';
    const result = normalizeSeries(cloneSeries(series));
    expect(result.items[0].color).toBe('pink');
    expect(result.items[1].steps[1].color).toBe('teal');
    for (const color of [undefined, 'blue', 42, null]) {
      expect(normalizeSeries({ items: [{ type: 'step', name: 'x', seconds: 5, color }] }).items[0].color).toBe('white');
    }
  });
});

describe('step colours', () => {
  it('offers six colours, white by default', () => {
    expect(STEP_COLORS.map((c) => c.id)).toEqual(['white', 'green', 'lime', 'teal', 'pink', 'lilac']);
    expect(DEFAULT_COLOR).toBe('white');
    expect(createStep('Travail', 30).color).toBe('white');
    expect(createStep('Travail', 30, 'lime').color).toBe('lime');
    expect(createBlock().steps.map((s) => s.color)).toEqual(['white', 'white']);
  });
});

describe('cloneSeries', () => {
  it('regenerates every id with freshIds', () => {
    const series = sample();
    const copy = cloneSeries(series, { freshIds: true });
    expect(copy.id).not.toBe(series.id);
    expect(copy.items[1].steps[0].id).not.toBe(series.items[1].steps[0].id);
    expect(copy.items[1].steps[0].name).toBe('Travail');
    series.items[1].steps[0].color = 'lime';
    expect(cloneSeries(series, { freshIds: true }).items[1].steps[0].color).toBe('lime');
  });
});

describe('durations', () => {
  it('formats the remaining time', () => {
    expect(formatRemaining(59_000)).toBe('59');
    expect(formatRemaining(58_001)).toBe('59');
    expect(formatRemaining(60_000)).toBe('1:00');
    expect(formatRemaining(605_000)).toBe('10:05');
    expect(formatRemaining(0)).toBe('0');
    expect(formatRemaining(-5)).toBe('0');
  });

  it('formats durations for lists', () => {
    expect(formatDuration(45)).toBe('45 s');
    expect(formatDuration(300)).toBe('5 min');
    expect(formatDuration(90)).toBe('1 min 30 s');
    expect(formatDuration(3900)).toBe('1 h 05 min');
  });

  it('clamps minutes and seconds input', () => {
    expect(joinSeconds(1, 30)).toBe(90);
    expect(joinSeconds('', '')).toBe(0);
    expect(joinSeconds(200, 0)).toBe(99 * 60 + 59);
  });
});
