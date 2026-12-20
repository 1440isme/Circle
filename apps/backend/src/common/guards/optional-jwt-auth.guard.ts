import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }

  handleRequest<T = { adminPortal?: boolean }>(
    _error: unknown,
    user: T,
  ): T | null {
    if (!user || (user as { adminPortal?: boolean }).adminPortal) {
      return null;
    }
    return user;
  }
}
