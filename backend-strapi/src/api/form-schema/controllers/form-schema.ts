import { FORM_SCHEMA, toApiFormField } from '../../../shared/formSchema';

const FIELD_UID = 'api::form-field.form-field';

function getStrapi(): any {
  return (globalThis as any).strapi;
}

export default {
  async active(ctx: any) {
    try {
      const strapi = getStrapi();
      const fields = await strapi.db.query(FIELD_UID).findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      });

      ctx.status = 200;
      ctx.body = fields.length > 0 ? fields.map(toApiFormField) : FORM_SCHEMA;
    } catch (_error) {
      ctx.status = 500;
      ctx.body = { error: 'Internal server error' };
    }
  },
};
