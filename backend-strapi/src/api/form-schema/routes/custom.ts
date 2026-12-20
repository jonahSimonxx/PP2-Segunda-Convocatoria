export default {
  type: 'content-api',
  routes: [
    {
      method: 'GET',
      path: '/form-schema/active',
      handler: 'api::form-schema.form-schema.active',
      config: {
        auth: false,
      },
    },
  ],
};
