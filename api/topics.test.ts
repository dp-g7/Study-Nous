import { describe, expect, it } from 'vitest';
import type { PoolClient } from 'pg';
import { findOrCreateTopic } from './topics';

describe('findOrCreateTopic', () => {
  it('keeps a generated topic attached to its goal and source material', async () => {
    const calls: Array<{ sql: string; values: unknown[] }> = [];
    const client = {
      query: async (sql: string, values: unknown[] = []) => {
        calls.push({ sql, values });
        return calls.length === 1
          ? { rows: [], rowCount: 0 }
          : { rows: [{ id: 'topic-id' }], rowCount: 1 };
      },
    } as unknown as PoolClient;

    const topicId = await findOrCreateTopic(client, 'Cell membrane', 'Controls movement into and out of the cell.', {
      goalId: 'goal-id',
      materialId: 'material-id',
      ownerProfileId: 'profile-id',
    });

    expect(topicId).toBe('topic-id');
    expect(calls[0].sql).toContain('goal_id IS NOT DISTINCT FROM $2::uuid');
    expect(calls[0].sql).toContain('material_id IS NOT DISTINCT FROM $3::uuid');
    expect(calls[0].values[3]).toBe('profile-id');
    expect(calls[1].sql).toContain('(owner_profile_id, goal_id, material_id, title, summary)');
    expect(calls[1].values).toEqual(['profile-id', 'goal-id', 'material-id', 'Cell membrane', 'Controls movement into and out of the cell.']);
  });

  it('reuses an existing topic only from the same goal/material context', async () => {
    let insertCalled = false;
    const client = {
      query: async (sql: string) => {
        if (sql.startsWith('SELECT')) return { rows: [{ id: 'existing-topic' }], rowCount: 1 };
        insertCalled = true;
        return { rows: [{ id: 'new-topic' }], rowCount: 1 };
      },
    } as unknown as PoolClient;

    const topicId = await findOrCreateTopic(client, 'Cell membrane', '', { goalId: 'goal-id', materialId: 'material-id', ownerProfileId: 'profile-id' });

    expect(topicId).toBe('existing-topic');
    expect(insertCalled).toBe(false);
  });
});
