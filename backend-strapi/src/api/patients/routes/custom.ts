export default {
  type: 'content-api',
  routes: [
    { method: 'GET', path: '/patients', handler: 'api::patients.patients.list', config: { auth: false } },
    { method: 'GET', path: '/patients/:codigo', handler: 'api::patients.patients.detail', config: { auth: false } },
    { method: 'POST', path: '/patients', handler: 'api::patients.patients.create', config: { auth: false } },
    { method: 'PUT', path: '/patients/:codigo', handler: 'api::patients.patients.update', config: { auth: false } },
    { method: 'POST', path: '/patients/:codigo/doses', handler: 'api::patients.patients.addDose', config: { auth: false } },
    { method: 'POST', path: '/patients/:codigo/visits', handler: 'api::patients.patients.addVisit', config: { auth: false } },
  ],
};
