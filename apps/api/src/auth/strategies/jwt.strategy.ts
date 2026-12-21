import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { UserSession } from '@crm/shared';
import { PrismaService } from '../../prisma/prisma.service';

export const ACCESS_COOKIE_NAME = 'crm_access_token';
export const REFRESH_COOKIE_NAME = 'crm_refresh_token';

interface JwtPayload {
  sub: string;
  email: string;
  role: string;
}

function extractJwtFromCookieOrHeader(req: Request): string | null {
  const cookieToken = req?.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
  if (cookieToken) return cookieToken;
  return ExtractJwt.fromAuthHeaderAsBearerToken()(req);
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: extractJwtFromCookieOrHeader,
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET ?? 'dev-secret-change-me-in-production',
    });
  }

  async validate(payload: JwtPayload): Promise<UserSession> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, role: true, isActive: true, isFirstConnexion: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Session invalide ou utilisateur désactivé');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserSession['role'],
      isFirstConnexion: user.isFirstConnexion,
    };
  }
}
