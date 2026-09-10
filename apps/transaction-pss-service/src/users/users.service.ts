import { Injectable, Inject } from '@nestjs/common'
import { UsersRepository } from './users.repository'
import { User } from '@ems/types'

@Injectable()
export class UsersService {
  constructor(@Inject(UsersRepository) private readonly repo: UsersRepository) {}

  getUsers(officeId?: string): Promise<User[]> {
    return this.repo.findAll(officeId)
  }
}
