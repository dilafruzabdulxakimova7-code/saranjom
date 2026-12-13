import { type CanActivate, createParamDecorator, type ExecutionContext, Inject, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Locale, Role } from '@saranjom/shared';
import { createRemoteJWKSet, type JWTPayload, jwtVerify } from 'jose';
import { ENV, type Env } from '../config/env.js';
import { Db } from './db.js';
import { AppError, forbidden } from './errors.js';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  fullName: string;
  locale: Locale;
}

export const Public = () => SetMetadata('public', true);
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);
export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest().user as AuthUser);

@Injectable()
export class TokenVerifier {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  private readonly secret?: Uint8Array;
  private readonly issuer: string;

  constructor(@Inject(ENV) env: Env) {
    this.issuer = `${env.SUPABASE_URL}/auth/v1`;
    this.jwks = createRemoteJWKSet(new URL(`${this.issuer}/.well-known/jwks.json`));
    if (env.SUPABASE_JWT_SECRET) this.secret = new TextEncoder().encode(env.SUPABASE_JWT_SECRET);
  }

  async verify(token: string): Promise<JWTPayload> {
    const options = { issuer: this.issuer, audience: 'authenticated' };
    // New projects sign with asymmetric keys (JWKS); HS256 is only for legacy projects.
    const header = JSON.parse(Buffer.from(token.split('.')[0] ?? '', 'base64url').toString() || '{}') as { alg?: string };
    if (header.alg === 'HS256') {
      if (!this.secret) throw new Error('HS256 token but no SUPABASE_JWT_SECRET');
      return (await jwtVerify(token, this.secret, { ...options, algorithms: ['HS256'] })).payload;
    }
    return (await jwtVerify(token, this.jwks, { ...options, algorithms: ['ES256', 'RS256'] })).payload;
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenVerifier,
    private readonly db: Db,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>('public', targets)) return true;

    const request = context.switchToHttp().getRequest();
    const [scheme, token] = String(request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new AppError(401, 'unauthorized');

    let payload: JWTPayload;
    try {
      payload = await this.tokens.verify(token);
    } catch {
      throw new AppError(401, 'unauthorized');
    }

    // Role and block state come from the database on every request, never from the token.
    const row = await this.db.one<{ role: Role; full_name: string; locale: Locale; is_blocked: boolean }>(
      'select role, full_name, locale, is_blocked from public.profiles where id = $1',
      [payload.sub],
    );
    if (!row) throw new AppError(401, 'unauthorized');
    if (row.is_blocked) throw new AppError(403, 'blocked');

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>('roles', targets);
    if (roles && !roles.includes(row.role)) throw forbidden();

    request.user = { id: payload.sub!, email: String(payload.email ?? ''), role: row.role, fullName: row.full_name, locale: row.locale } satisfies AuthUser;
    return true;
  }
}
