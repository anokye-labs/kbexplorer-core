import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ACCESS_EXCLUSION,
  coerceAccessLabel,
  isExcludedByDefault,
  normalizeAccessLabel,
  resolveAccessExclusion,
} from './access.js';

describe('normalizeAccessLabel', () => {
  it('trims, dedupes, and sorts the normalized label shape', () => {
    expect(
      normalizeAccessLabel({
        classification: ' restricted ',
        visibility: '  ',
        labels: ['pii', '', 'pii', 'legal-hold'],
        sourcePolicyRef: { type: 'policy', id: 'p1' },
        extra: 'dropped',
      }),
    ).toEqual({
      classification: 'restricted',
      labels: ['legal-hold', 'pii'],
      sourcePolicyRef: { type: 'policy', id: 'p1' },
    });
  });

  it('returns undefined for unlabeled or malformed values', () => {
    expect(normalizeAccessLabel(undefined)).toBeUndefined();
    expect(normalizeAccessLabel('restricted')).toBeUndefined();
    expect(normalizeAccessLabel(['restricted'])).toBeUndefined();
    expect(normalizeAccessLabel({})).toBeUndefined();
    expect(normalizeAccessLabel({ classification: '   ' })).toBeUndefined();
  });
});

describe('coerceAccessLabel', () => {
  it('accepts the bare-string classification shorthand', () => {
    expect(coerceAccessLabel('confidential')).toEqual({ classification: 'confidential' });
  });

  it('normalizes an object label and preserves only usable fields', () => {
    expect(coerceAccessLabel({ classification: ' internal ', labels: ['pii', 7, ''] })).toEqual({
      classification: 'internal',
      labels: ['pii'],
    });
  });

  it.each([[undefined], [null], [''], ['   '], [{}], [[]], [{ classification: ' ' }], [{ visibility: null }]])(
    'treats %j as unlabeled, because nothing was written',
    (raw) => {
      expect(coerceAccessLabel(raw)).toBeUndefined();
    },
  );

  it.each([
    [['restricted']],
    [true],
    [42],
    [new Date('2026-01-01')],
    [{ classification: new Date('2026-01-01') }],
    [{ visibility: new Date('2026-01-01') }],
    [{ labels: 'restricted' }],
    [{ sourcePolicyRef: true }],
    [{ labels: [' ', 42] }],
    [{ classification: ['restricted'] }],
    [{ clasification: 'restricted' }],
    [{ clasification: 'restricted', visibility: 'internal' }],
    [{ clasification: 'restricted', labels: ['pii'] }],
    [{ classification: { level: 'restricted' }, visibility: 'public' }],
    [{ classification: 'public', visibility: ['private'] }],
  ])('withholds the unreadable label %j', (raw) => {
    expect(isExcludedByDefault(coerceAccessLabel(raw))).toBe(true);
  });

  it('keeps the readable fields of a partly unreadable label', () => {
    expect(coerceAccessLabel({ classification: ['restricted'], labels: ['pii'] })).toEqual({
      classification: 'unknown',
      labels: ['pii'],
    });
  });

  it('ignores an extra key when the classification is readable', () => {
    expect(coerceAccessLabel({ classification: 'internal', note: 'reviewed' })).toEqual({
      classification: 'internal',
    });
  });

  it('does not withhold a label that only carries tags', () => {
    expect(isExcludedByDefault(coerceAccessLabel({ labels: ['pii'] }))).toBe(false);
  });

  it('keeps blank-only fields unlabeled', () => {
    expect(coerceAccessLabel({ labels: [], sourcePolicyRef: {} })).toBeUndefined();
    expect(coerceAccessLabel(Object.create(null))).toBeUndefined();
  });
});

describe('resolveAccessExclusion', () => {
  it('returns the full default policy when no overrides are provided', () => {
    expect(resolveAccessExclusion()).toEqual(DEFAULT_ACCESS_EXCLUSION);
    expect(resolveAccessExclusion().excludedClassifications).not.toBe(
      DEFAULT_ACCESS_EXCLUSION.excludedClassifications,
    );
    expect(resolveAccessExclusion().excludedVisibilities).not.toBe(
      DEFAULT_ACCESS_EXCLUSION.excludedVisibilities,
    );
  });

  it('applies partial overrides while preserving the default-safe values', () => {
    expect(
      resolveAccessExclusion({ mode: 'include', excludedVisibilities: ['internal'] }),
    ).toEqual({
      mode: 'include',
      excludedClassifications: DEFAULT_ACCESS_EXCLUSION.excludedClassifications,
      excludedVisibilities: ['internal'],
    });
  });
});

describe('isExcludedByDefault', () => {
  it('withholds the default-restricted tiers and private visibility', () => {
    expect(isExcludedByDefault({ classification: 'restricted' })).toBe(true);
    expect(isExcludedByDefault({ classification: 'confidential' })).toBe(true);
    expect(isExcludedByDefault({ classification: 'unknown' })).toBe(true);
    expect(isExcludedByDefault({ visibility: 'private' })).toBe(true);
    expect(isExcludedByDefault({ classification: 'internal' })).toBe(false);
    expect(isExcludedByDefault({ classification: 'public', visibility: 'internal' })).toBe(false);
    expect(isExcludedByDefault({})).toBe(false);
  });

  it('fail-closes on bespoke classifications and visibilities', () => {
    expect(isExcludedByDefault({ classification: 'top-secret' })).toBe(true);
    expect(isExcludedByDefault({ visibility: 'need-to-know' })).toBe(true);
    // Names inherited from Object.prototype are not known tiers.
    expect(isExcludedByDefault({ classification: 'constructor' })).toBe(true);
    expect(isExcludedByDefault({ visibility: 'toString' })).toBe(true);
  });

  it('lets explicit config overrides widen or narrow the exclusion set', () => {
    const config = resolveAccessExclusion({ excludedClassifications: ['internal'] });
    expect(isExcludedByDefault({ classification: 'internal' }, config)).toBe(true);
    expect(isExcludedByDefault({ classification: 'confidential' }, config)).toBe(false);
  });
});
