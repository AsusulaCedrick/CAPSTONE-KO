import { Controller, Get, Query, Inject } from '@nestjs/common'
import { UsersService } from './users.service'

@Controller('users')
export class UsersController {
  constructor(@Inject(UsersService) private readonly svc: UsersService) {}

  @Get()
  getUsers(@Query('officeId') officeId?: string) {
    return this.svc.getUsers(officeId)
  }
}
