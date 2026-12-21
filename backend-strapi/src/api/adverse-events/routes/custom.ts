export default {
  type: 'content-api',
  routes: [
    { method: 'GET', path: '/adverse-events', handler: 'api::adverse-events.adverse-events.list', config: { auth: false } },
    { method: 'POST', path: '/adverse-events', handler: 'api::adverse-events.adverse-events.create', config: { auth: false } },
  ],
};
