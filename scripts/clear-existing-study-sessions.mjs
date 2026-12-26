import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  process.loadEnvFile(path.join(root, '.env.local'));
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

const confirmFlag = '--confirm-delete-sessions-and-linked-chats';
const hostFlag = process.argv.find((argument) => argument.startsWith('--target-host='));
const databaseFlag = process.argv.find((argument) => argument.startsWith('--target-database='));
const planCascadePrefix = '--allow-plan-step-cascade=';
const planCascadeFlag = process.argv.find((argument) => argument.startsWith(planCascadePrefix));
const allowedPlanStepCount = planCascadeFlag ? Number(planCascadeFlag.slice(planCascadePrefix.length)) : null;
const connectionString = process.env.DATABASE_URL_UNPOOLED;

if (!connectionString) throw new Error('DATABASE_URL_UNPOOLED is required for this one-time cleanup.');
if (planCascadeFlag && (!Number.isInteger(allowedPlanStepCount) || allowedPlanStepCount < 0)) {
  throw new Error(`${planCascadePrefix} must be followed by the exact plan-step count shown by the preflight.`);
}

const connectionUrl = new URL(connectionString);
const targetHost = connectionUrl.hostname.toLowerCase();
const targetDatabase = decodeURIComponent(connectionUrl.pathname.slice(1));
const deleteRequested = process.argv.includes(confirmFlag);
if (deleteRequested && (!hostFlag || !databaseFlag)) {
  throw new Error('Deletion requires --target-host and --target-database values copied from the preflight output.');
}
if (deleteRequested && hostFlag.slice('--target-host='.length).toLowerCase() !== targetHost) {
  throw new Error('The requested target host does not match DATABASE_URL_UNPOOLED. No data changed.');
}
if (deleteRequested && databaseFlag.slice('--target-database='.length) !== targetDatabase) {
  throw new Error('The requested target database does not match DATABASE_URL_UNPOOLED. No data changed.');
}

const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
try {
  await client.connect();
  if (deleteRequested) {
    await client.query('BEGIN');
    await client.query('LOCK TABLE study_sessions IN SHARE ROW EXCLUSIVE MODE');
    await client.query('LOCK TABLE chat_threads IN SHARE ROW EXCLUSIVE MODE');
  } else {
    await client.query('BEGIN READ ONLY');
  }

  const preflight = await client.query(`
    SELECT
      current_database() AS database,
      current_schema() AS schema,
      (SELECT count(*)::int FROM study_sessions) AS sessions,
      (SELECT count(*)::int FROM chat_threads WHERE study_session_id IN (SELECT id FROM study_sessions)) AS linked_chats,
      (SELECT count(*)::int FROM study_plan_steps WHERE source_session_id IN (SELECT id FROM study_sessions)) AS plan_steps,
      (SELECT count(*)::int FROM focus_sessions WHERE study_session_id IN (SELECT id FROM study_sessions)) AS linked_focus_sessions,
      (SELECT count(*)::int FROM chat_threads WHERE study_session_id IS NULL) AS unlinked_chats
  `);
  const counts = preflight.rows[0];
  if (counts.database !== targetDatabase) throw new Error('Connected database did not match the connection target.');
  process.stdout.write(
    `Target: ${targetDatabase} on ${targetHost} (schema ${counts.schema}).\n` +
    `Preflight: ${counts.sessions} study sessions, ${counts.linkedChats} linked chats, ` +
    `${counts.planSteps} linked plan steps, ${counts.linkedFocusSessions} linked focus records, ` +
    `${counts.unlinkedChats} unlinked chats.\n`,
  );

  if (!deleteRequested) {
    await client.query('COMMIT');
    process.stdout.write('Preflight only. No data changed.\n');
  } else if (counts.planSteps > 0 && allowedPlanStepCount !== counts.planSteps) {
    await client.query('ROLLBACK');
    process.stdout.write(`No data changed. Review the plan-step count, then pass ${planCascadePrefix}${counts.planSteps} to include those dependent rows.\n`);
    process.exitCode = 2;
  } else if (planCascadeFlag && allowedPlanStepCount !== counts.planSteps) {
    await client.query('ROLLBACK');
    process.stdout.write('No data changed. The plan-step count changed since preflight; rerun preflight.\n');
    process.exitCode = 2;
  } else if (counts.sessions === 0) {
    await client.query('COMMIT');
    process.stdout.write('No existing study sessions were found. Nothing was deleted.\n');
  } else {
    const deletedChats = await client.query(
      'DELETE FROM chat_threads WHERE study_session_id IN (SELECT id FROM study_sessions)',
    );
    const deletedSessions = await client.query('DELETE FROM study_sessions');
    await client.query('COMMIT');
    process.stdout.write(
      `Deleted ${deletedSessions.rowCount} study sessions and ${deletedChats.rowCount} linked chats. ` +
      'Unlinked chats and other records were preserved. Focus-session references were set to null by the schema.\n',
    );
  }
} catch (error) {
  await client.query('ROLLBACK').catch(() => undefined);
  throw error;
} finally {
  await client.end();
}
