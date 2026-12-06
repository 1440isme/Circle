import { ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { ADMIN_PORTAL_KEY } from '../decorators/admin-portal.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }

  handleRequest<T = { adminPortal?: boolean }>(error: unknown, user: T, info: unknown, context: ExecutionContext): T {
    const authenticated = super.handleRequest(error, user, info, context);
    if ((authenticated as { adminPortal?: boolean }).adminPortal &&
        !this.reflector.get<boolean>(ADMIN_PORTAL_KEY, context.getClass())) {
      throw new ForbiddenException();
    }
    return authenticated;
  }
}
