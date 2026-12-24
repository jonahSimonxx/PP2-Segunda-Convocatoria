import jwt from 'jsonwebtoken';

/**
 * Protege /api/* con:
 * 1) x-api-token compartido (app móvil)
 * 2) Bearer JWT de sesión (login de usuario), excepto /api/auth/login
 * Las rutas de admin/Strapi conservan su propio sistema de autenticación.
 */
export default (_config: unknown, { strapi }: { strapi: any }) => {
  return async (ctx: any, next: () => Promise<void>) => {
    const path = String(ctx.request?.path ?? ctx.path ?? '');
    const isApi = path === '/api' || path.startsWith('/api/');
    const isHealth = path === '/_health';

    if (!isApi || isHealth) {
      return next();
    }

    const expected = String(process.env.API_TOKEN ?? '').trim();
    if (!expected) {
      strapi.log.warn('[api-token] API_TOKEN no está configurado; se rechaza la solicitud.');
      ctx.status = 503;
      ctx.body = { error: 'La API no está configurada correctamente.' };
      return;
    }

    const provided = String(ctx.request?.headers?.['x-api-token'] ?? '').trim();
    if (!provided || provided !== expected) {
      ctx.status = 401;
      ctx.body = { error: 'No autorizado.' };
      return;
    }

    // Login es público (solo requiere el token de la app).
    if (path === '/api/auth/login') {
      return next();
    }

    const authHeader = String(ctx.request?.headers?.authorization ?? '');
    const bearer = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';

    if (!bearer) {
      ctx.status = 401;
      ctx.body = { error: 'Sesión requerida. Inicia sesión para continuar.' };
      return;
    }

    const secret = String(process.env.APP_JWT_SECRET ?? process.env.JWT_SECRET ?? '').trim();
    if (!secret) {
      ctx.status = 503;
      ctx.body = { error: 'La autenticación no está configurada.' };
      return;
    }

    try {
      const payload = jwt.verify(bearer, secret) as jwt.JwtPayload;
      ctx.state.user = { username: String(payload.sub ?? ''), role: String(payload.role ?? '') };
      return next();
    } catch {
      ctx.status = 401;
      ctx.body = { error: 'La sesión expiró o no es válida. Inicia sesión de nuevo.' };
      return;
    }
  };
};
