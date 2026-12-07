import { Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { requireJwtSecret } from '../../../common/config/security.config';
import { RedisService } from '../../../database/redis.service';

export const USER_REVOCATION_KEY_PREFIX = 'user:revocation:';
export const USER_REVOCATION_TTL_SECONDS = 900;

export function getUserRevocationKey(userId: string): string {
  return `${USER_REVOCATION_KEY_PREFIX}${userId}`;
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
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    @Optional() private readonly redis?: RedisService,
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
      let revokedValue: string | null = null;
      try {
        revokedValue = await this.redis.get(getUserRevocationKey(payload.sub));
      } catch {
        // Graceful fallback if Redis is down
        revokedValue = null;
      }

      if (revokedValue) {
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
}
