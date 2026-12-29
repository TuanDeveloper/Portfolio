/**
 * Cấp độ, nhiệm vụ ngày và bảng xếp hạng tuần. Mọi con số do phòng game báo sang sau mỗi trận, trình duyệt
 * không gửi được điểm. Người chơi được nhận ra bằng mã ngẫu nhiên trong trình duyệt; ở đây chỉ giữ bản băm của mã đó.
 */
import { DurableObject } from 'cloudflare:workers';
import { dayOf, levelOf, questsOf, weekOf, XP, xpOf } from './phong.js';

const KEEP = 5000;
const TOP = 10;
/** Người chưa ghi tên thì không lên bảng xếp hạng. */
const NOBODY = 'Khách';

export class BangGame extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS nguoi(
      key TEXT PRIMARY KEY, name TEXT, at INTEGER, xp INTEGER DEFAULT 0, kills INTEGER DEFAULT 0,
      games INTEGER DEFAULT 0, wins INTEGER DEFAULT 0, best INTEGER DEFAULT 0,
      week INTEGER DEFAULT 0, week_xp INTEGER DEFAULT 0, day INTEGER DEFAULT 0, today TEXT DEFAULT '{}')`);
    this.sql.exec('CREATE INDEX IF NOT EXISTS theo_tuan ON nguoi(week, week_xp)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS theo_luc ON nguoi(at)');
  }
  row(key) {
    return this.sql.exec('SELECT * FROM nguoi WHERE key = ?', key).toArray()[0];
  }

  /** Cộng kết quả một trận; `open` là phòng công khai, chỉ phòng này mới tính vào bảng tuần. */
  record(list, open, now = Date.now()) {
    const [day, week] = [dayOf(now), weekOf(now)];
    return list.map(({ key, name, r }) => {
      const was = this.row(key) ?? {
        xp: 0,
        kills: 0,
        games: 0,
        wins: 0,
        best: 0,
        week,
        week_xp: 0,
        day,
        today: '{}',
      };
      const old = was.day === day ? JSON.parse(was.today) : {};
      const all = r.kills + r.bots;
      const add = {
        all,
        heads: r.heads,
        knife: r.knife,
        bomb: r.bomb,
        gifts: r.gifts,
        heals: r.heals,
        games: r.full && all > 0 ? 1 : 0,
        wins: r.win ? 1 : 0,
      };
      const today = {};
      for (const k of Object.keys(add)) today[k] = (old[k] ?? 0) + add[k];
      const done = questsOf(day)
        .filter((q) => (old[q.what] ?? 0) < q.goal && today[q.what] >= q.goal)
        .map((q) => q.text);
      const got = xpOf(r) + done.length * XP.quest;
      const xp = was.xp + got;
      const week_xp = (was.week === week ? was.week_xp : 0) + (open ? got : 0);
      this.sql.exec(
        `INSERT OR REPLACE INTO nguoi(key, name, at, xp, kills, games, wins, best, week, week_xp, day, today)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
        key,
        name,
        now,
        xp,
        was.kills + all,
        was.games + add.games,
        was.wins + add.wins,
        Math.max(was.best, all),
        week,
        week_xp,
        day,
        JSON.stringify(today),
      );
      if (!was.key)
        this.sql.exec(
          'DELETE FROM nguoi WHERE key IN (SELECT key FROM nguoi ORDER BY at DESC LIMIT -1 OFFSET ?)',
          KEEP,
        );
      return { key, got, xp, done, up: levelOf(xp) > levelOf(was.xp) };
    });
  }
  level(key) {
    return levelOf(this.row(key)?.xp ?? 0);
  }
  /** Thành tích của một người và mười người đầu bảng tuần này; không trả mã của ai ra ngoài. */
  show(key, now = Date.now()) {
    const [day, week] = [dayOf(now), weekOf(now)];
    const p = key && this.row(key);
    const today = p?.day === day ? JSON.parse(p.today) : {};
    return {
      me: {
        xp: p?.xp ?? 0,
        kills: p?.kills ?? 0,
        games: p?.games ?? 0,
        wins: p?.wins ?? 0,
        best: p?.best ?? 0,
      },
      quests: questsOf(day).map((q) => ({
        text: q.text,
        goal: q.goal,
        n: Math.min(q.goal, today[q.what] ?? 0),
      })),
      top: this.sql
        .exec(
          'SELECT key, name, xp, week_xp FROM nguoi WHERE week = ? AND week_xp > 0 AND name != ? ORDER BY week_xp DESC, at LIMIT ?',
          week,
          NOBODY,
          TOP,
        )
        .toArray()
        .map((r) => ({
          name: r.name,
          level: levelOf(r.xp),
          xp: r.week_xp,
          ...(r.key === key && { me: true }),
        })),
    };
  }
}
