export default {
  type: 'content-api',
  routes: [
    {
      method: 'GET',
      path: '/studies/active',
      handler: 'api::study.study.active',
      config: { auth: false },
    },
  ],
};
