export default {
  type: 'content-api',
  routes: [
    {
      method: 'POST',
      path: '/patient-records/sync',
      handler: 'api::patient-records.patient-records.sync',
      config: {
        auth: false,
      },
    },
  ],
};
