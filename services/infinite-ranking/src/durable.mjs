import { DurableObject } from 'cloudflare:workers';
import schema from '../migrations/0001_ranking.sql';
import api from './worker.mjs';
import { DAY, dayStart } from './calendar.mjs';

function database(storage) {
  const prepare = (sql, args = []) => {
    const rows = () => storage.sql.exec(sql, ...args).toArray();
    return {
      bind: (...values) => prepare(sql, values),
      first: () => rows()[0] || null,
      all: () => ({ results: rows() })
    };
  };
  return { prepare, batch: statements => storage.transactionSync(() => statements.map(q => q.all())) };
}

export class InfiniteBoard extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const storage = ctx.storage;
    storage.transactionSync(() => {
      if (!storage.sql.exec("SELECT name FROM sqlite_master WHERE name='players'").toArray().length) storage.sql.exec(schema);
    });
    this.options = {
      DB: database(storage),
      ALLOWED_ORIGINS: env.ALLOWED_ORIGINS,
      APPLE_BUNDLE_ID: env.APPLE_BUNDLE_ID,
      SESSION_SECRET: env.SESSION_SECRET,
      GAME_CENTER_CA_PEMS: env.GAME_CENTER_CA_PEMS
    };
    ctx.blockConcurrencyWhile(async () => {
      if (await storage.getAlarm() === null) await this.schedule();
    });
  }
  schedule() {
    return this.ctx.storage.setAlarm(dayStart(Date.now()) + DAY + 5 * 60_000);
  }
  fetch(request) { return api.fetch(request, this.options); }
  async alarm() {
    await api.scheduled({ scheduledTime: Date.now() }, this.options);
    await this.schedule();
  }
}

export default {
  fetch(request, env) {
    return env.BOARD.get(env.BOARD.idFromName('infinite-ios-v1')).fetch(request);
  }
};
