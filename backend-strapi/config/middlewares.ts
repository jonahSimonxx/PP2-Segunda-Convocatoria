import type { Core } from '@strapi/strapi';

const config: Core.Config.Middlewares = [
  'strapi::logger',
  'strapi::errors',
  'strapi::security',
  {
    name: 'strapi::cors',
    config: {
      // Native mobile apps do not rely on browser CORS; keep browser origins closed by default.
      origin: [],
      headers: ['Content-Type', 'Authorization', 'Origin', 'Accept', 'x-api-token'],
    },
  },
  'global::api-token',
  'strapi::poweredBy',
  'strapi::query',
  'strapi::body',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];

export default config;
