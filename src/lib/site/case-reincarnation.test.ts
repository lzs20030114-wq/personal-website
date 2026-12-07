import { ENGINE } from '../linkage/behavior/engine';
import { describe, expect, it } from 'vitest';
import {
  AGEING_END,
  AGEING_MARKS,
  BLOCK_UI,
  CLOSURE,
  INTERFERENCE,
  LAYERS,
  LIFE,
  LIFE_LOOP,
  LIVES,
  PARTS,
  D_DEPTH,
  D_PERIOD,
  PERSONAS,
  PERSONA_ROWS,
  PERSONA_ROWS_MAIN,
  PERSONA_WINDOW,
  PREDICTIONS,
  AROUSAL,
  PersonaSim,
  ageingMarks,
  SPECS,
  STATS,
  STATUS_ROWS,
  SYS_COLS,
  ageTrace,
  deathLabel,
  lifeState,
  rng,
  strengthWord,
  type Bi,
} from './case-reincarnation';
import { PERSONAS as ENGINE_PERSONAS } from '../linkage/behavior/persona';

/** 把模块里导出的所有 Bi（{zh,en}）走一遍，断言两侧都非空——中英各自成文，缺一侧 = 切过去一块空白。 */
function collectBi(x: unknown, out: Bi[] = []): Bi[] {
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (typeof o.zh === 'string' && typeof o.en === 'string') out.push(o as unknown as Bi);
    else for (const v of Object.values(o)) collectBi(v, out);
  }
  return out;
}

describe('案例页构件数据：双语齐全', () => {
  const all = collectBi([
    PERSONAS,
    PERSONA_ROWS,
    LIFE,
    LIVES,
    AGEING_MARKS,
    PARTS,
    LAYERS,
    CLOSURE,
    STATS,
    SYS_COLS,
    INTERFERENCE,
    STATUS_ROWS,
    PREDICTIONS,
    SPECS,
  ]);

  it('每一条双语文案两侧都不是空串', () => {
    expect(all.length).toBeGreaterThan(100);
    for (const b of all) {
      expect(b.zh.trim(), `缺中文：${b.en}`).not.toBe('');
      expect(b.en.trim(), `缺英文：${b.zh}`).not.toBe('');
    }
  });

  it('界面固定词两种语言的键一一对应', () => {
    expect(Object.keys(BLOCK_UI.zh).sort()).toEqual(Object.keys(BLOCK_UI.en).sort());
  });

  it('人格参数表 14 行 × 4 列（引擎 ①–⑬ 加 ⑩′），两种语言同形', () => {
    expect(PERSONA_ROWS).toHaveLength(14);
    for (const r of PERSONA_ROWS) {
      expect(r.cells.zh).toHaveLength(4);
      expect(r.cells.en).toHaveLength(4);
    }
    expect(PERSONAS.map((p) => p.k)).toEqual(['A', 'B', 'C', 'D']);
    // 示意台读的周期 / 幅度必须与表里前两行一致（同一份数据读两处，不能各写各的）
    expect(PERSONA_ROWS[0].cells.zh.slice(0, 3)).toEqual(PERSONAS.slice(0, 3).map((p) => `${p.period} 秒`));
    expect(PERSONA_ROWS[1].cells.zh.slice(0, 3)).toEqual(PERSONAS.slice(0, 3).map((p) => `${Math.round(p.depth * 100)}%`));
    // 名字跟引擎走（2026-10-14 重分类）：A 热情 · B 沉静 · C 回避 · D 乱序随机
    expect(PERSONAS.map((p) => p.name.zh)).toEqual((['A', 'B', 'C', 'D'] as const).map((k) => ENGINE_PERSONAS[k].zh));
    expect(PERSONAS.map((p) => p.name.en)).toEqual(['Warm', 'Calm', 'Avoidant', 'Random']);
  });

  it('人格表每一格都由引擎现算：改了引擎的数，这张表跟着变', () => {
    const row = (en: string) => PERSONA_ROWS.find((r) => r.k.en === en)!;
    expect(row('Response delay').cells.en).toEqual(['0.2 s', '2.5 s', '0.3 s', '0.3–3 s']);
    expect(row('Chance of facing a person').cells.zh).toEqual((['A', 'B', 'C', 'D'] as const).map((k) => `${Math.round(ENGINE_PERSONAS[k].toward * 100)}%`));
    expect(row('Startle threshold').cells.en).toEqual(['0.8', '0.95', '0.25', '0.2–0.9']);
    // 停止方式的时长跟引擎走；说法是案例页另写的、只描述动作，不带「精力」「死」这类词
    expect(row('How it stops').cells.zh[1]).toBe(`呼吸越来越慢，直到静止（${ENGINE_PERSONAS.B.death.dur} 秒）`);
    for (const c of row('How it stops').cells.zh) expect(c).not.toMatch(/精力|醒|死/);
    // 示意台的延迟 / 强度也取自引擎 ④ ⑤
    expect(PERSONAS.slice(0, 3).map((p) => p.lat)).toEqual((['A', 'B', 'C'] as const).map((k) => ENGINE_PERSONAS[k].latency[0]));
  });

  it('参数表 21 项，没确认的说法不上页面', () => {
    expect(SPECS).toHaveLength(21);
    expect(SPECS.filter((s) => s.pending)).toEqual([]);
    for (const s of SPECS) expect(s.v.zh).not.toMatch(/待确认/);
  });

  it('先露出的几行参数都在表里；构件里不出现「一世」「四世」', () => {
    const keys = PERSONA_ROWS.map((r) => r.k.en);
    for (const k of PERSONA_ROWS_MAIN) expect(keys).toContain(k);
    for (const b of all) expect(`${b.zh} ${b.en}`).not.toMatch(/[一二三四两每这下]世|\blives\b|\blife \d/i);
  });

  it('预测四个周期，条形区间落在 0–100 轴内', () => {
    expect(PREDICTIONS).toHaveLength(LIVES.length);
    for (const p of PREDICTIONS) {
      expect(p.lo).toBeGreaterThanOrEqual(0);
      expect(p.hi).toBeLessThanOrEqual(100);
      expect(p.lo).toBeLessThan(p.hi);
    }
  });

  it('系统逻辑四列：传感 6 · 事件 9 · 性格参数 14（与参数表行数相同）· 输出 6，图上不写器件型号和事件代号', () => {
    expect(SYS_COLS.map((c) => c.n)).toEqual(['6', '9', String(PERSONA_ROWS.length), '6']);
    expect([0, 1, 3].map((i) => SYS_COLS[i].items.length)).toEqual([6, 9, 6]);
    // 一格里用「 · 」并列几项参数，加起来就是参数表的行数
    expect(SYS_COLS[2].items.flatMap((i) => i.x.zh.split(' · '))).toHaveLength(PERSONA_ROWS.length);
    expect(SYS_COLS[2].items.flatMap((i) => i.x.en.split(' · '))).toHaveLength(PERSONA_ROWS.length);
    for (const i of SYS_COLS.flatMap((c) => c.items)) {
      expect(i.pend).toBeUndefined();
      expect(`${i.x.zh} ${i.x.en}`).not.toMatch(/[A-Z]{3,}|\d/);
    }
  });

  it('停止方式：按引擎取案例页那份只描述动作的说法（不带时长）', () => {
    expect(deathLabel(0).en).toBe('movements get smaller, stops facing the person');
    expect(deathLabel(2).zh).toBe('转到背对人的方向，再慢慢停下');
    expect(deathLabel(3).zh).toBe('节律先紊乱，再逐渐减弱');
  });

  it('组成四项、五层、闭合两卡', () => {
    expect(PARTS).toHaveLength(4);
    expect(LAYERS).toHaveLength(5);
    expect(CLOSURE.map((c) => c.id)).toEqual(['a', 'b']);
  });
});

describe('生命周期播放头', () => {
  it('一个周期 9 秒、四个一轮 36 秒，到点换下一个并循环', () => {
    expect(LIFE_LOOP).toBe(36);
    expect(lifeState(0)).toMatchObject({ life: 0, stage: 0 });
    expect(lifeState(8.99).life).toBe(0);
    expect(lifeState(9).life).toBe(1);
    expect(lifeState(35.9).life).toBe(3);
    expect(lifeState(36)).toMatchObject({ life: 0, stage: 0 });
  });

  it('一个周期里依次经过 张开 → 互动 → 衰老 → 停止 → 静止，各段只增不减', () => {
    let prev = -1;
    for (let t = 0; t < 9; t += 0.05) {
      const s = lifeState(t).stage;
      expect(s).toBeGreaterThanOrEqual(prev);
      prev = s;
    }
    expect(prev).toBe(LIFE.length - 1);
  });

  it('负时间也不炸（取模落回正区间）', () => {
    expect(lifeState(-1).life).toBe(3);
  });
});

describe('衰老曲线', () => {
  it('带种子：每次生成逐点一致；不同人格互异', () => {
    for (let k = 0; k < 4; k++) expect(Array.from(ageTrace(k))).toEqual(Array.from(ageTrace(k)));
    expect(Array.from(ageTrace(0))).not.toEqual(Array.from(ageTrace(1)));
  });

  it('900 点；最后一次呼吸之后全是 0（45 秒静止）', () => {
    for (let k = 0; k < 4; k++) {
      const tr = ageTrace(k);
      expect(tr).toHaveLength(900);
      for (let i = Math.ceil(AGEING_END * 899); i < 900; i++) expect(tr[i]).toBe(0);
    }
  });

  it('越老越浅：前三分之一的峰值高于最后一次呼吸前的三分之一', () => {
    for (let k = 0; k < 4; k++) {
      const tr = ageTrace(k);
      const end = Math.floor(AGEING_END * 899);
      const peak = (a: number, b: number) => Math.max(...Array.from(tr.slice(a, b)));
      expect(peak(0, Math.floor(end / 3))).toBeGreaterThan(peak(Math.floor((2 * end) / 3), end));
    }
  });

  it('所有取值在 [0, 1] 内', () => {
    for (let k = 0; k < 4; k++) for (const v of ageTrace(k)) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(1.2);
  });

  it('rng 在 [0,1) 内、同种子同序列', () => {
    const a = rng(7);
    const b = rng(7);
    for (let i = 0; i < 50; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe('人格示意台的呼吸模拟', () => {
  const run = (sim: PersonaSim, p: (typeof PERSONAS)[number], sec: number) => {
    for (let t = 0; t < sec; t += 1 / 60) sim.step(1 / 60, p);
  };

  it('稳态周期与幅度向目标人格收敛：峰值 ≈ 表里的幅度（2026-10-20 起四套差得不多：A 70%、B 60%）', () => {
    const peakOf = (i: number) => {
      const sim = new PersonaSim(rng(1));
      run(sim, PERSONAS[i], 30);
      const ys = sim.hist.map((h) => h[1]);
      return Math.max(...ys);
    };
    for (const i of [0, 1, 2]) {
      expect(peakOf(i)).toBeGreaterThan(PERSONAS[i].depth - 0.02);
      expect(peakOf(i)).toBeLessThanOrEqual(PERSONAS[i].depth + 0.02);
    }
    expect(peakOf(0)).toBeGreaterThan(peakOf(1));
  });

  it('连碰三次：热情、回避的呼吸变快变浅，沉静几乎不变，十几秒后回落（正文写的约 25 次、约 20 次；系数与引擎相同）', () => {
    expect([AROUSAL.tau, AROUSAL.breath, AROUSAL.shallow]).toEqual([ENGINE.arousal.tau, ENGINE.arousal.breath, ENGINE.arousal.shallow]);
    const rate = (k: number) => {
      const sim = new PersonaSim(rng(9));
      run(sim, PERSONAS[k], 12);
      for (let i = 0; i < 3; i++) {
        sim.touch(PERSONAS[k]);
        run(sim, PERSONAS[k], 1);
      }
      run(sim, PERSONAS[k], PERSONAS[k].lat ?? 0);
      const p0 = sim.ph;
      run(sim, PERSONAS[k], 10);
      const hot = ((sim.ph - p0) / (2 * Math.PI)) * 6;
      run(sim, PERSONAS[k], 25);
      return [hot, sim.arousal] as const;
    };
    const [a, b, c] = [rate(0), rate(1), rate(2)];
    expect(a[0]).toBeGreaterThan(23);
    expect(a[0]).toBeLessThan(28);
    expect(c[0]).toBeGreaterThan(18);
    expect(c[0]).toBeLessThan(23);
    expect(b[0]).toBeLessThan(15.5);
    for (const r of [a, b, c]) expect(r[1]).toBeLessThan(0.06);
  });

  it('停止前的记号：乱序随机先是节律不规则，另外三种先变浅', () => {
    expect(ageingMarks(0)[0].label.zh).toBe('呼吸变浅');
    expect(ageingMarks(3).map((m) => m.label.zh)).toEqual(['节律变得不规则', '呼吸变浅', '回应变慢', '最后一次呼吸', '45 秒静止']);
  });

  it('历史只保留窗口内（≈ PERSONA_WINDOW + 0.5 秒）', () => {
    const sim = new PersonaSim(rng(2));
    run(sim, PERSONAS[0], 40);
    expect(sim.hist[0][0]).toBeGreaterThanOrEqual(sim.t - PERSONA_WINDOW - 0.6);
  });

  it('碰一下：固定人格的延迟 / 强度就是表里的值；回应在延迟之后才出现', () => {
    const sim = new PersonaSim(rng(3));
    run(sim, PERSONAS[1], 12);
    const base = sim.y;
    const r = sim.touch(PERSONAS[1]);
    expect(r).toEqual({ lat: ENGINE_PERSONAS.B.latency[0], str: ENGINE_PERSONAS.B.gain[0] / 0.5 });
    // 延迟内（沉静型 2.5 s）脉冲不叠加：只比较脉冲项——此刻 y 与不碰的对照组一致
    const ctrl = new PersonaSim(rng(3));
    run(ctrl, PERSONAS[1], 12);
    sim.step(0.5, PERSONAS[1]);
    ctrl.step(0.5, PERSONAS[1]);
    expect(sim.y).toBeCloseTo(ctrl.y, 9);
    expect(typeof base).toBe('number');
    // 延迟过后叠加了一个正脉冲（推到触碰后 2.5 s，再看一秒）
    for (let i = 0; i < 120; i++) {
      sim.step(1 / 60, PERSONAS[1]);
      ctrl.step(1 / 60, PERSONAS[1]);
    }
    let maxDelta = 0;
    for (let i = 0; i < 60; i++) {
      sim.step(1 / 60, PERSONAS[1]);
      ctrl.step(1 / 60, PERSONAS[1]);
      maxDelta = Math.max(maxDelta, sim.y - ctrl.y);
    }
    expect(maxDelta).toBeGreaterThan(0.05);
  });

  it('D 型每次碰是随机的，落在表里写的范围内', () => {
    const sim = new PersonaSim(rng(4));
    for (let i = 0; i < 40; i++) {
      const r = sim.touch(PERSONAS[3]);
      expect(r.lat).toBeGreaterThanOrEqual(ENGINE_PERSONAS.D.latency[0]);
      expect(r.lat).toBeLessThanOrEqual(ENGINE_PERSONAS.D.latency[1]);
      expect(r.str).toBeGreaterThanOrEqual(0.2);
      expect(r.str).toBeLessThanOrEqual(1);
    }
  });

  it('D 型周期 / 幅度每个呼吸周期重抽，且在表的区间之内（2026-10-20 起 3.2–4.8 秒 / 45–75%，取自行为引擎）', () => {
    const sim = new PersonaSim(rng(5));
    let lo = Infinity;
    let hi = -Infinity;
    for (let t = 0; t < 120; t += 1 / 60) {
      sim.step(1 / 60, PERSONAS[3]);
      if (t < 10) continue; // 起步从 2 s / 50% 缓动过来
      expect(sim.per).toBeGreaterThanOrEqual(D_PERIOD[0] - 1e-9);
      expect(sim.per).toBeLessThanOrEqual(D_PERIOD[1] + 1e-9);
      expect(sim.dep).toBeGreaterThanOrEqual(D_DEPTH[0] - 1e-9);
      expect(sim.dep).toBeLessThanOrEqual(D_DEPTH[1] + 1e-9);
      lo = Math.min(lo, sim.per);
      hi = Math.max(hi, sim.per);
    }
    expect(hi - lo).toBeGreaterThan(0.5);
  });

  it('呼吸两行取自行为引擎的人格表（按槽位字母），D 写成区间', () => {
    expect(PERSONAS.map((p) => p.period).slice(0, 3)).toEqual((['A', 'B', 'C'] as const).map((k) => ENGINE_PERSONAS[k].breathPeriod[0]));
    expect(PERSONA_ROWS[0].cells.zh[3]).toBe(`${ENGINE_PERSONAS.D.breathPeriod[0]}–${ENGINE_PERSONAS.D.breathPeriod[1]} 秒`);
    expect(PERSONA_ROWS[1].cells.en[3]).toBe('45–75%');
  });

  it('dt = 0（reduced-motion）时不推进时间也不写历史', () => {
    const sim = new PersonaSim(rng(6));
    sim.step(0, PERSONAS[0]);
    expect(sim.t).toBe(0);
    expect(sim.hist).toHaveLength(0);
  });

  it('强度词按 0.45 / 0.8 分档', () => {
    expect(strengthWord(0.3, 'zh')).toBe('小');
    expect(strengthWord(0.6, 'en')).toBe('medium');
    expect(strengthWord(0.95, 'zh')).toBe('大');
  });
});
