export default {
  type: 'content-api',
  routes: [
    { method: 'POST', path: '/sync', handler: 'api::sync.sync.push', config: { auth: false } },
    { method: 'GET', path: '/sync/pull', handler: 'api::sync.sync.pull', config: { auth: false } },
  ],
};
