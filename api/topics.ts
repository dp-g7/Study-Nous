import type { PoolClient } from 'pg';

export type TopicScope = { goalId?: string; materialId?: string };

export async function findOrCreateTopic(client: PoolClient, title: string, summary = '', scope: TopicScope = {}): Promise<string> {
  const goalId = scope.goalId ?? null;
  const materialId = scope.materialId ?? null;
  const existing = await client.query(
    'SELECT id FROM topics WHERE lower(title) = lower($1) AND goal_id IS NOT DISTINCT FROM $2::uuid AND material_id IS NOT DISTINCT FROM $3::uuid ORDER BY updated_at DESC LIMIT 1',
    [title, goalId, materialId],
  );
  if (existing.rowCount) return existing.rows[0].id as string;
  const inserted = await client.query(
    'INSERT INTO topics (goal_id, material_id, title, summary) VALUES ($1,$2,$3,$4) RETURNING id',
    [goalId, materialId, title, summary],
  );
  return inserted.rows[0].id as string;
}
