import { describe, expect, it } from 'vitest';
import type { CivicIssue } from '../../types/issue';
import {
  applyBatchStatusUpdate,
  pruneSelection,
  toggleSelectAllVisible,
  toggleSelection,
} from '../dispatchBatch';

const makeIssue = (id: string, status: CivicIssue['status']): CivicIssue => ({
  id,
  title: `Incident ${id}`,
  description: 'Test incident',
  category: 'waterlogging',
  status,
  ward: 'L Ward (Kurla)',
  landmark: 'Station Road',
  lat: 19.07,
  lng: 72.88,
  upvotes: 3,
  createdAt: '2026-12-30T10:00:00.000Z',
  reporter: '@tester',
  severity: 'high',
});

describe('dispatchBatch helpers', () => {
  it('toggles individual incident selection without mutating input set', () => {
    const initial = new Set<string>(['a']);
    const added = toggleSelection(initial, 'b');
    expect([...added]).toEqual(['a', 'b']);
    expect([...initial]).toEqual(['a']);

    const removed = toggleSelection(added, 'a');
    expect([...removed]).toEqual(['b']);
  });

  it('toggles Select All Visible cleanly', () => {
    const visible = ['a', 'b', 'c'];
    const all = toggleSelectAllVisible(new Set(['a']), visible);
    expect([...all].sort()).toEqual(['a', 'b', 'c']);

    const none = toggleSelectAllVisible(all, visible);
    expect([...none]).toEqual([]);
  });

  it('prunes selections that are no longer visible', () => {
    const pruned = pruneSelection(new Set(['a', 'b', 'c']), ['b', 'd']);
    expect([...pruned]).toEqual(['b']);
  });

  it('applies batch status updates only to selected issues with different status', () => {
    const issues = [
      makeIssue('i1', 'reported'),
      makeIssue('i2', 'dispatched'),
      makeIssue('i3', 'reported'),
    ];
    const { issues: updated, updatedCount } = applyBatchStatusUpdate(
      issues,
      new Set(['i1', 'i2']),
      'dispatched'
    );
    expect(updatedCount).toBe(1);
    expect(updated.map((i) => `${i.id}:${i.status}`)).toEqual([
      'i1:dispatched',
      'i2:dispatched',
      'i3:reported',
    ]);
  });
});
