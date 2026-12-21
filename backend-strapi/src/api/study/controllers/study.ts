import { ACTIVE_STUDY } from '../../../shared/formSchema';

export default {
  async active(ctx: any) {
    ctx.status = 200;
    ctx.body = ACTIVE_STUDY;
  },
};
