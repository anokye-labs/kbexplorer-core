import { describe, expect, it } from 'vitest';

import { mapRelation } from '../src/index.js';
import type { Connection, KBEdge, KnownEdgeType, KnownRelation } from '../src/index.js';

describe('mapRelation label spelling', () => {
  it.each([
    ['reports_to', 'reports-to'],
    ['Reports To', 'reports-to'],
    ['member_of', 'staffs'],
    ['managed_by', 'reports-to'],
    ['derived_from', 'derived'],
    ['part of', 'structural'],
  ])('maps %s to %s', (label, relation) => {
    expect(mapRelation(label)).toEqual({ relation, raw: label.toLowerCase() });
  });

  it.each(['constructor', 'toString', '__proto__'])(
    'treats the inherited property name %s as an unknown label',
    (label) => {
      expect(mapRelation(label)).toEqual({ relation: 'structural', raw: label.toLowerCase() });
    },
  );

  it('maps every built-in edge type to its expected relation', () => {
    // A Record, so adding a KnownEdgeType fails to compile until it is listed.
    const expected: Record<KnownEdgeType, KnownRelation> = {
      contains: 'structural',
      derived_from: 'derived',
      imports: 'structural',
      references: 'structural',
      frontmatter: 'structural',
      mentions: 'structural',
      cross_references: 'structural',
      modifies: 'structural',
      closes: 'structural',
      related: 'structural',
    };
    for (const [type, relation] of Object.entries(expected)) {
      expect(mapRelation(type).relation, type).toBe(relation);
    }
  });
});

describe('relationRaw passthrough', () => {
  it('unknown relations resolve to structural, never a distinct "related"', () => {
    // locks the doc contract: `related` is a synonym for `structural`
    expect(mapRelation('mentored').relation).toBe('structural');
    expect(mapRelation('related').relation).toBe('structural');
    // mapRelation().raw is ALWAYS populated, even for in-taxonomy input
    expect(mapRelation('leads').raw).toBe('leads');
  });

  it('preserves a source label outside the taxonomy alongside the mapped relation', () => {
    const { relation, raw } = mapRelation('mentored');
    // 'mentored' is not in the taxonomy → collapses to the structural fallback
    expect(relation).toBe('structural');

    const edge: KBEdge = {
      from: 'ada',
      to: 'charles',
      type: 'references',
      description: 'mentored by',
      source: 'frontmatter',
      weight: 1,
      relation,
      relationRaw: raw,
    };
    expect(edge.relation).toBe('structural');
    expect(edge.relationRaw).toBe('mentored');
  });

  it('round-trips through JSON serialization unchanged', () => {
    const edge: KBEdge = {
      from: 'a',
      to: 'b',
      type: 'related',
      description: '',
      source: 'inferred',
      weight: 1,
      relation: 'structural',
      relationRaw: 'co-authored-with',
    };
    const roundTripped = JSON.parse(JSON.stringify(edge)) as KBEdge;
    expect(roundTripped.relationRaw).toBe('co-authored-with');
  });

  it('is carryable on an authored Connection and is optional', () => {
    const conn: Connection = {
      to: 'b',
      description: 'x',
      relation: 'structural',
      relationRaw: 'sponsors',
    };
    expect(conn.relationRaw).toBe('sponsors');

    const bare: Connection = { to: 'c', description: 'y' };
    expect(bare.relationRaw).toBeUndefined();
  });
});
