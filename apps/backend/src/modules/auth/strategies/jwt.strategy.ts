import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../database/prisma.service';
import { requireJwtSecret } from '../../../common/config/security.config';

export interface JwtPayload {
  sub: string;
  email: string;
  globalRole: string;
  sessionRevision?: number;
  adminPortal?: boolean;
  jti?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: requireJwtSecret(configService, 'JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { profile: true },
    });

    if (!user || !user.isActivated || user.deletedAt || user.suspendedAt ||
        (user.sessionsValidAfter && payload.sessionRevision !== user.sessionsValidAfter.getTime())) {
      throw new UnauthorizedException('User account is inactive or not found');
    }

    return {
      id: user.id,
      email: user.email,
      globalRole: user.globalRole,
      profile: user.profile,
      adminPortal: payload.adminPortal === true,
      adminSessionId: payload.jti,
    };
  }
}
