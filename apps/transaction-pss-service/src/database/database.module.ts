import { Module, Global } from '@nestjs/common'
import { Pool } from 'pg'

export const PG_POOL = 'PG_POOL'

@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      useFactory: () => {
        const connectionString = process.env.TRANSACTION_DATABASE_URL || process.env.DATABASE_URL || "postgresql://neondb_owner:npg_jFlf1YPUu9Le@ep-rapid-sunset-b3xk4vc0.c-4.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
        const pool = new Pool({
          connectionString,
          ssl: connectionString ? { rejectUnauthorized: false } : undefined,
          max: 15,
          idleTimeoutMillis: 30_000,
          connectionTimeoutMillis: 5_000,
        })
        pool.on('error', (err) => {
          console.error('[DB Pool] Idle client error (transaction):', err.message)
        })
        return pool
      },
    },
  ],
  exports: [PG_POOL],
})
export class DatabaseModule {}

export async function setRlsContext(
  client: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
  headers: Record<string, string | string[] | undefined>,
) {
  const userId = String(headers['x-user-id'] ?? '')
  const officeId = String(headers['x-office-id'] ?? '')
  const role = String(headers['x-user-role'] ?? '')

  await client.query(
    `SELECT set_config('ems.current_office_id', $1, true)`,
    [officeId],
  )

  await client.query(
    `SELECT set_config('ems.current_role', $1, true)`,
    [role],
  )

  await client.query(
    `SELECT set_config('ems.acting_user_id', $1, true)`,
    [userId],
  )
}
/*
export async function setRlsContext(
  client: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
  headers: Record<string, string | string[] | undefined>,
) {
  return
} /*{
  await client.query(`SET LOCAL ems.current_office_id = $1`, [String(headers['x-office-id'] ?? '')])
  await client.query(`SET LOCAL ems.current_role = $1`, [String(headers['x-user-role'] ?? '')])
  await client.query(`SET LOCAL ems.acting_user_id = $1`, [String(headers['x-user-id'] ?? '')])
}*/ 