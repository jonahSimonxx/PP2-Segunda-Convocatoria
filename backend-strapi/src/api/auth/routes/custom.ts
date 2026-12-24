export default {
  type: 'content-api',
  routes: [
    { method: 'POST', path: '/auth/login', handler: 'api::auth.auth.login', config: { auth: false } },
    { method: 'GET', path: '/auth/me', handler: 'api::auth.auth.me', config: { auth: false } },
  ],
};
