export default {
  type: 'content-api',
  routes: [
    { method: 'POST', path: '/sync', handler: 'api::sync.sync.push', config: { auth: false } },
  ],
};
