import { ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

describe('OptionalJwtAuthGuard', () => {
  const guard = new OptionalJwtAuthGuard();

  it('delegates canActivate to Passport AuthGuard', () => {
    const baseProto = Object.getPrototypeOf(OptionalJwtAuthGuard.prototype) as InstanceType<ReturnType<typeof AuthGuard>>;
    const spy = jest.spyOn(baseProto, 'canActivate').mockReturnValue(true);
    const ctx = {} as ExecutionContext;
    expect(guard.canActivate(ctx)).toBe(true);
    expect(spy).toHaveBeenCalledWith(ctx);
    spy.mockRestore();
  });

  it('returns null when user is missing', () => {
    expect(guard.handleRequest(null, undefined)).toBeNull();
    expect(guard.handleRequest(new Error('expired'), null)).toBeNull();
  });

  it('returns null for adminPortal tokens', () => {
    expect(guard.handleRequest(null, { id: 'admin-1', adminPortal: true })).toBeNull();
  });

  it('returns authenticated regular user', () => {
    const user = { id: 'u1', adminPortal: false };
    expect(guard.handleRequest(null, user)).toBe(user);
  });
});
