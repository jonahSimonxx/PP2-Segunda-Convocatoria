/**
 * Protects public /api routes with a shared token.
 * The mobile app sends it as `x-api-token`.
 * Admin and Strapi internal routes keep their own auth.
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

    return next();
  };
};
