import { Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { requireJwtSecret } from '../../../common/config/security.config';
import { PrismaService } from '../../../database/prisma.service';
import { RedisService } from '../../../database/redis.service';

export const USER_REVOCATION_KEY_PREFIX = 'user:revocation:';
export const SESSION_REVOCATION_KEY_PREFIX = 'session:revocation:';
export const CREDENTIAL_CHANGE_KEY_PREFIX = 'user:credentials:';
export const USER_REVOCATION_TTL_SECONDS = 900;

export function getUserRevocationKey(userId: string): string {
  return `${USER_REVOCATION_KEY_PREFIX}${userId}`;
}

export function getSessionRevocationKey(sessionId: string): string {
  return `${SESSION_REVOCATION_KEY_PREFIX}${sessionId}`;
}

export function getCredentialChangeKey(userId: string): string {
  return `${CREDENTIAL_CHANGE_KEY_PREFIX}${userId}`;
}

export async function markSessionRevoked(
  redis: Pick<RedisService, 'set'> | undefined,
  sessionId: string,
  ttlSeconds: number = USER_REVOCATION_TTL_SECONDS,
): Promise<void> {
  if (!redis || !sessionId) return;
  try {
    await redis.set(getSessionRevocationKey(sessionId), '1', ttlSeconds);
  } catch {
    // Graceful fallback if Redis is down
  }
}

export async function markUserRevoked(
  redis: Pick<RedisService, 'set'> | undefined,
  userId: string,
  revokedAtMs: number = Date.now(),
  ttlSeconds: number = USER_REVOCATION_TTL_SECONDS,
): Promise<void> {
  if (!redis) return;
  try {
    await redis.set(getUserRevocationKey(userId), String(revokedAtMs), ttlSeconds);
  } catch {
    // Graceful fallback if Redis is down
  }
}

/**
 * Invalidates access tokens issued before a password or activation change.
 * Kept apart from admin revocation, which compares session revisions: these
 * flows do not bump `sessionsValidAfter`, so tokens issued afterwards must be
 * recognised by their issue time instead.
 */
export async function markCredentialsChanged(
  redis: Pick<RedisService, 'set'> | undefined,
  userId: string,
  changedAtMs: number = Date.now(),
  ttlSeconds: number = USER_REVOCATION_TTL_SECONDS,
): Promise<void> {
  if (!redis) return;
  try {
    await redis.set(getCredentialChangeKey(userId), String(changedAtMs), ttlSeconds);
  } catch {
    // Graceful fallback if Redis is down
  }
}

export async function clearUserRevocation(
  redis: Pick<RedisService, 'del'> | undefined,
  userId: string,
): Promise<void> {
  if (!redis) return;
  try {
    await redis.del(getUserRevocationKey(userId));
  } catch {
    // Graceful fallback if Redis is down
  }
}

export interface JwtPayload {
  sub: string;
  email: string;
  globalRole: string;
  sessionRevision?: number;
  adminPortal?: boolean;
  jti?: string;
  iat?: number;
  /** Issue time in milliseconds. `iat` only has one-second precision. */
  issuedAtMs?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    @Optional() private readonly redis?: RedisService,
    @Optional() private readonly prisma?: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: requireJwtSecret(configService, 'JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    if (!payload?.sub) {
      throw new UnauthorizedException('User account is inactive or not found');
    }

    if (this.redis) {
      let sessionRevoked: string | null = null;
      let revokedValue: string | null = null;
      let credentialsChangedValue: string | null = null;
      let redisFailed = false;
      try {
        if (payload.jti) {
          sessionRevoked = await this.redis.get(getSessionRevocationKey(payload.jti));
        }
        revokedValue = await this.redis.get(getUserRevocationKey(payload.sub));
        credentialsChangedValue = await this.redis.get(getCredentialChangeKey(payload.sub));
      } catch {
        redisFailed = true;
      }

      if (sessionRevoked) {
        throw new UnauthorizedException('User account is inactive or not found');
      }

      const credentialsChangedAtMs = Number(credentialsChangedValue);
      if (credentialsChangedAtMs > 0) {
        const issuedBeforeChange =
          payload.issuedAtMs !== undefined
            ? payload.issuedAtMs < credentialsChangedAtMs
            : (payload.iat ?? 0) * 1000 <= credentialsChangedAtMs;
        if (issuedBeforeChange) {
          throw new UnauthorizedException('User account is inactive or not found');
        }
      }

      if (redisFailed) {
        // Never fail open: when the revocation store is unreachable, fall
        // back to a minimal DB account-state check, and fail closed if
        // that check cannot run either.
        await this.assertAccountActiveViaDb(payload.sub);
      } else if (revokedValue) {
        if (revokedValue === 'suspended' || revokedValue === 'deleted' || revokedValue === 'revoked') {
          throw new UnauthorizedException('User account is inactive or not found');
        }
        const revokedAtMs = Number(revokedValue);
        if (Number.isFinite(revokedAtMs) && revokedAtMs > 0) {
          if (payload.sessionRevision !== undefined) {
            if (payload.sessionRevision < revokedAtMs) {
              throw new UnauthorizedException('User account is inactive or not found');
            }
          } else {
            const issuedAtMs = (payload.iat ?? 0) * 1000;
            if (issuedAtMs <= revokedAtMs) {
              throw new UnauthorizedException('User account is inactive or not found');
            }
          }
        }
      }
    }

    return {
      id: payload.sub,
      email: payload.email,
      globalRole: payload.globalRole,
      adminPortal: payload.adminPortal === true,
      adminSessionId: payload.jti,
    };
  }

  /**
   * DB backstop used only when Redis is configured but unreachable:
   * rejects tokens of missing, suspended, or deleted accounts. Fails
   * closed when no DB is available to verify the account state.
   */
  private async assertAccountActiveViaDb(userId: string): Promise<void> {
    if (!this.prisma) {
      throw new UnauthorizedException('User account is inactive or not found');
    }
    let user: { suspendedAt: Date | null; deletedAt: Date | null } | null;
    try {
      user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { suspendedAt: true, deletedAt: true },
      });
    } catch {
      throw new UnauthorizedException('User account is inactive or not found');
    }
    if (!user || user.suspendedAt || user.deletedAt) {
      throw new UnauthorizedException('User account is inactive or not found');
    }
  }
}
