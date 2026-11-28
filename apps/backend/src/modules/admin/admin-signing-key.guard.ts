import { CanActivate, ExecutionContext, ForbiddenException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../../database/redis.service';

@Injectable()
export class AdminSigningKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService, private readonly redis: RedisService) {}

  async canActivate(context: ExecutionContext) {
    if ((this.config.get<string>('JWT_ACCESS_SECRET')?.trim().length ?? 0) < 32) {
      throw new ServiceUnavailableException('Admin authentication is unavailable');
    }
    const { user } = context.switchToHttp().getRequest();
    if (!user?.adminPortal || !user.adminSessionId ||
        await this.redis.getClient().get(`admin:session:${user.adminSessionId}`) !== user.id) {
      throw new ForbiddenException();
    }
    return true;
  }
}
