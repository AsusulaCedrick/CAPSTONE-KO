import { Injectable, Inject } from '@nestjs/common'
import { Pool } from 'pg'
import { PG_POOL, setRlsContext } from '../database/database.module'
import { User } from '@ems/types'

@Injectable()
export class UsersRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findAll(officeId?: string): Promise<User[]> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await setRlsContext(client, {})
      const query = officeId
        ? `SELECT * FROM users WHERE office_id = $1 ORDER BY name ASC`
        : `SELECT * FROM users ORDER BY name ASC`
      const res = await client.query<User>(query, officeId ? [officeId] : [])
      await client.query('COMMIT')
      return res.rows
    } catch (err) {
      await client.query('ROLLBACK')
      return []
    } finally {
      client.release()
    }
  }
}
