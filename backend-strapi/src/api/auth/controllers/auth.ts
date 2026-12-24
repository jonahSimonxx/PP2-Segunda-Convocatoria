import jwt from 'jsonwebtoken';

function getEnv(name: string, fallback = ''): string {
  return String(process.env[name] ?? fallback).trim();
}

export default {
  async login(ctx: any) {
    const body = ctx.request?.body;
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    const expectedUser = getEnv('APP_USER', 'admin');
    const expectedPassword = getEnv('APP_PASSWORD', 'admin123');
    const secret = getEnv('APP_JWT_SECRET', '') || getEnv('JWT_SECRET', '');

    if (!secret) {
      ctx.status = 503;
      ctx.body = { error: 'La autenticación no está configurada.' };
      return;
    }

    if (!username || !password || username !== expectedUser || password !== expectedPassword) {
      ctx.status = 401;
      ctx.body = { error: 'Usuario o contraseña incorrectos.' };
      return;
    }

    const token = jwt.sign(
      { sub: username, role: 'admin' },
      secret,
      { expiresIn: '30d' },
    );

    ctx.status = 200;
    ctx.body = {
      token,
      user: { username, role: 'admin' },
      expiresInDays: 30,
    };
  },

  async me(ctx: any) {
    ctx.status = 200;
    ctx.body = { user: ctx.state?.user ?? null };
  },
};
