import sync from '../../sync/controllers/sync';

/** Alias de compatibilidad con la versión anterior del contrato. */
export default {
  async sync(ctx: any) {
    await sync.push(ctx);
  },
};
