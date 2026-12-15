/**
 * 小样接到感知层的守门：九张图各自取的那一刻，只用四台摄像头的读数判出来的那一条，和脚本（按真实状态排的）对得上；
 * 读不到的（台上的猫要去哪台）确实没有判出来。场景、种子、步长与出图脚本同一份（CAMERA_CASES / CASE_SEED / CASE_DT）。
 */
import { describe, expect, it } from 'vitest';
import { COHABIT } from './cohabit';
import { CAMERA_CASES, CASE_SEED, RuleJudge, VIG_ROOM, VignetteRoom, runCase, type CameraCase, type CaseRun } from './sense-vignette';
import { SenseObserver } from './sense-observer';

const BANDS = COHABIT.FACES.BANDS;
const caseOf = (no: string): CameraCase => CAMERA_CASES.find((c) => c.no === no)!;
const hitsOf = (r: CaseRun, row: string) => r.judge.hits.filter((h) => h.row === row);

describe('VignetteRoom：小样放回 8×8 的房间', () => {
  it('3×3 的小样占第 3–5 行、第 1–3 列，坐标整体平移，单元的程度照脚本', () => {
    const room = new VignetteRoom('stillsit');
    const N = room.layout.n;
    expect(room.unitOf).toHaveLength(9);
    room.unitOf.forEach((r, i) => {
      expect(Math.floor(r / N)).toBe(VIG_ROOM.row + Math.floor(i / 3));
      expect(r % N).toBe(VIG_ROOM.col + (i % 3));
      const a = room.layout.units[r];
      const b = room.vig.layout.units[i];
      expect(a.x - b.x).toBeCloseTo(room.dx, 9);
      expect(a.y - b.y).toBeCloseTo(room.dy, 9);
    });
    for (let k = 0; k < 600; k++) room.step(1 / 30);
    room.unitOf.forEach((r, i) => expect(room.act.degree[r]).toBe(room.vig.act.degree[i]));
    // 小样以外的台一直收着
    room.layout.units.forEach((u) => !room.inPatch(u.i) && expect(room.act.degree[u.i]).toBe(0));
    // 坐着的人在座位点上，座位的桌子台与座位前方那台事先定好
    const p = room.people[0];
    expect(p.seated).toBe(true);
    expect(Math.hypot(p.walker.x - room.seats[0].x, p.walker.y - room.seats[0].y)).toBe(0);
    expect(room.seats[0].table).toBeGreaterThanOrEqual(0);
    expect(room.seats[0].front).toBeGreaterThanOrEqual(0);
  });

  it('小样不放在房间的对角线上（人、芯、摄像头排成一条线时，注视读不出来）', () => {
    const room = new VignetteRoom('stillwatch');
    const cx = room.unitOf.reduce((s, r) => s + room.layout.units[r].x, 0) / 9;
    const cy = room.unitOf.reduce((s, r) => s + room.layout.units[r].y, 0) / 9;
    expect(Math.abs(Math.abs(cx) - Math.abs(cy))).toBeGreaterThan(room.layout.pitchM / 2);
  });

  it('同一个种子每次读出来的一样', () => {
    const a = runCase(caseOf('08'));
    const b = runCase(caseOf('08'));
    expect(JSON.stringify(a.judge.hits)).toBe(JSON.stringify(b.judge.hits));
    expect(JSON.stringify(a.judge.people)).toBe(JSON.stringify(b.judge.people));
  });
});

describe('九张图：读数判出来的与脚本对得上', () => {
  it('01 没有人也没有猫：四台都没有读到身体，没有一条成立，单元都收着', () => {
    const r = runCase(caseOf('01'));
    expect(r.obs.bodies).toHaveLength(0);
    expect(r.judge.hits).toHaveLength(0);
    expect(Math.max(...r.room.act.degree)).toBe(0);
  });

  it('02 猫在一台上：读得出它在哪台、这台保持；它要去的下一台读不出来', () => {
    const r = runCase(caseOf('02'));
    const cat = r.judge.cats[0];
    expect(cat.unit).toBe(r.room.cats[0].unit!.i);
    expect(cat.cams.length).toBeGreaterThanOrEqual(2);
    expect(hitsOf(r, 'foot').map((h) => h.units[0])).toEqual([cat.unit]);
    // 脚本此刻在落猫要去的那台（按真实状态），读数里没有任何一条给它理由
    const { rising } = r.room.scriptUnits();
    expect(rising).toHaveLength(1);
    expect(hitsOf(r, 'catMove')).toHaveLength(0);
    expect(r.judge.idle).toContain(rising[0]);
  });

  it('03 行走：读成走，要收的带与脚本收着的带大半相同，猫所在那台的带里没有猫身下的', () => {
    const r = runCase(caseOf('03'));
    const p = r.judge.people[0];
    expect(p.posture).toBe('walk');
    const h = hitsOf(r, 'pass')[0];
    expect(h.walking).toBe(true);
    const open = new Set<number>();
    r.room.bandOpen.forEach((v, i) => v > 0.02 && open.add(i));
    const both = h.bands!.filter((b) => open.has(b)).length;
    expect(both / open.size).toBeGreaterThan(0.8);
    expect(both / h.bands!.length).toBeGreaterThan(0.75);
    // 停在交叉点以后（读成站）：只剩身边的带，与脚本逐条相同
    const s = runCase({ ...caseOf('03'), at: 9 });
    expect(s.judge.people[0].posture).toBe('stand');
    const hs = hitsOf(s, 'pass')[0];
    expect(hs.walking).toBe(false);
    const openS: number[] = [];
    s.room.bandOpen.forEach((v, i) => v > 0.02 && openS.push(i));
    expect([...hs.bands!].sort((a, b) => a - b)).toEqual(openS);
    expect(new Set(hs.bands!.map((b) => (b / BANDS) | 0)).size).toBe(4);
  });

  it('04 台角：站着的人身边四台都判不落，里面有脚本里猫要去的那台；人走开以后才落', () => {
    const r = runCase(caseOf('04'));
    expect(r.judge.people[0].posture).toBe('stand');
    const denied = hitsOf(r, 'press').map((h) => h.units[0]);
    expect(denied).toHaveLength(4);
    for (const h of hitsOf(r, 'press')) expect(h.gap!).toBeLessThan(0.22);
    for (const u of denied) expect(r.room.act.degree[u]).toBe(0);
    const later = runCase({ ...caseOf('04'), at: 15.5 });
    const { rising } = later.room.scriptUnits();
    expect(rising).toHaveLength(1);
    expect(denied).toContain(rising[0]);
    expect(hitsOf(later, 'press').map((h) => h.units[0])).not.toContain(rising[0]);
  });

  it('05 站立注视：站定后三秒多判出，候选是与脚本相同的两台、一样远', () => {
    const r = runCase(caseOf('05'));
    expect(r.firedAt).not.toBeNull();
    // 脚本 5.0 s 站定、8.0 s 落；读成站要晚约半秒
    expect(r.firedAt!).toBeGreaterThan(8);
    expect(r.firedAt!).toBeLessThan(9.5);
    const h = hitsOf(r, 'stand')[0];
    const p = r.judge.people[0];
    expect(p.posture).toBe('stand');
    expect(p.watching).toBe(r.room.people[0].watching);
    expect(p.watchFor).toBeGreaterThanOrEqual(COHABIT.SEATS.STAND_S);
    expect(h.tie).toBe(true);
    const { rising } = r.room.scriptUnits();
    expect(rising).toHaveLength(1);
    expect(h.cands!.slice(0, 2).map((k) => k.u)).toContain(rising[0]);
    expect(h.cands!.slice(0, 2).map((k) => k.u)).toContain(h.units[0]);
  });

  it('06 落座：读成坐在那个座位上的同一步判出桌子，是脚本落的那一台', () => {
    const r = runCase(caseOf('06'));
    expect(r.firedAt!).toBeGreaterThan(5.9);
    expect(r.firedAt!).toBeLessThan(6.5);
    const p = r.judge.people[0];
    expect(p.posture).toBe('sit');
    expect(p.seat).toBe(r.room.people[0].seat);
    const table = hitsOf(r, 'table')[0].units[0];
    expect(table).toBe(r.room.seats[0].table);
    expect(r.room.scriptUnits().rising).toContain(table);
  });

  it('07 头顶：盖着坐着的人的那一台判不落，脚本里它整场没有落', () => {
    const r = runCase(caseOf('07'));
    const denied = hitsOf(r, 'overHead').map((h) => h.units[0]);
    expect(denied).toHaveLength(1);
    const end = runCase({ ...caseOf('07'), at: r.room.vig.script.duration });
    expect(end.room.act.degree[denied[0]]).toBe(0);
    // 猫读在旁边那一台上
    expect(r.judge.cats[0].unit).toBe(r.room.cats[0].unit!.i);
    expect(r.judge.cats[0].unit).not.toBe(denied[0]);
  });

  it('08 引猫：读到猫在第一步上，判出的下一步就是脚本此刻在落的那一台', () => {
    const r = runCase(caseOf('08'));
    const h = hitsOf(r, 'seatFar')[0];
    expect(h.path![0]).toBe(r.judge.cats[0].unit);
    expect(h.path![h.path!.length - 1]).toBe(r.room.seats[0].front);
    expect(r.room.scriptUnits().rising).toEqual([h.units[0]]);
  });

  it('09 相遇：读到猫在座位前方那台上，离座位 1.0–1.5 m，不再落新的台', () => {
    const r = runCase(caseOf('09'));
    const h = hitsOf(r, 'met')[0];
    expect(h.units[0]).toBe(r.room.seats[0].front);
    expect(hitsOf(r, 'seatFar')).toHaveLength(0);
    const cat = r.judge.cats[0];
    const q = r.room.seats[0];
    const d = Math.hypot(cat.pos!.x - q.x, cat.pos!.y - q.y);
    expect(d).toBeGreaterThan(COHABIT.CAT_NEAR);
    expect(d).toBeLessThan(COHABIT.BAND.far);
    expect(r.room.scriptUnits().rising).toHaveLength(0);
  });
});

describe('RuleJudge 的边界', () => {
  it('读不到身体时不判：没有人、没有猫的房间里一条都不成立', () => {
    const room = new VignetteRoom('stillunit');
    const obs = new SenseObserver(room.layout.roomM, 'corners4', CASE_SEED);
    obs.hooks = room.hooks();
    const judge = new RuleJudge();
    for (let k = 0; k < 300; k++) {
      room.step(1 / 30);
      obs.update(room, 1 / 30);
      judge.update(room, obs, 1 / 30);
      expect(judge.hits).toHaveLength(0);
    }
    // 这个场景的单元是脚本直接落的（演单元的动作），读数里没有理由
    expect(judge.idle.length).toBeGreaterThan(0);
  });
});
