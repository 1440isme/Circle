import type { JwtSignOptions } from '@nestjs/jwt';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { GoogleAuthController } from './google-auth.controller';
import { GoogleAuthService } from './google-auth.service';
import { AuthService } from './auth.service';
import { AttestationService } from './attestation/attestation.service';
import { TurnstileService } from './turnstile.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { requireJwtSecret } from '../../common/config/security.config';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: requireJwtSecret(configService, 'JWT_ACCESS_SECRET'),
        signOptions: {
          expiresIn: configService.get<JwtSignOptions['expiresIn']>('JWT_ACCESS_EXPIRES_IN') || '15m',
        },
      }),
    }),
  ],
  controllers: [AuthController, GoogleAuthController],
  providers: [AuthService, GoogleAuthService, JwtStrategy, TurnstileService, AttestationService],
  exports: [AuthService, JwtModule, PassportModule, TurnstileService],
})
export class AuthModule {}
