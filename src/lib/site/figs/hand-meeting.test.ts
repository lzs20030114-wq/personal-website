import { describe, expect, it } from 'vitest';
import { KEYS, Meeting, SEEDS, handAt, toWorld, type Status } from './hand-meeting';
import GEO from './hand-meeting.json';

/** 脚本放一轮（11.8 秒），记下每一步的状态与朝向（度） */
function play(type: 'A' | 'B' | 'C', seed: number) {
  const m = new Meeting(type, seed);
  const log: { t: number; st: Status; yaw: number }[] = [];
  for (let i = 1; i <= 11.8 * 60; i++) {
    const h = handAt(KEYS, i / 60);
    m.step(h && toWorld(h));
    log.push({ t: i / 60, st: m.status(), yaw: (m.yaw * 180) / Math.PI });
  }
  return log;
}
const at = (log: ReturnType<typeof play>, t: number) => log[Math.round(t * 60) - 1];

describe('项目一 · 同一只手，不同的回应', () => {
  it('手从画面外进来，最后离开', () => {
    expect(handAt(KEYS, 0)).toBeNull();
    expect(handAt(KEYS, 6)).toEqual({ x: GEO.at[0], y: GEO.at[1] });
    expect(handAt(KEYS, 11.8)).toBeNull();
  });

  it('热情型转向手、缠住、握着，手抽走后追一次', () => {
    for (const seed of SEEDS.A) {
      const log = play('A', seed);
      expect(at(log, 3).yaw).toBeGreaterThan(35);
      expect(log.some((q) => q.t < 5 && q.st === 'wrap')).toBe(true);
      expect(log.filter((q) => q.t > 6 && q.t < 8.4).every((q) => q.st === 'hold')).toBe(true);
      expect(log.some((q) => q.t > 8.4 && q.st === 'chase')).toBe(true);
    }
  }, 30_000);

  it('回避型侧过身、避开，从不碰手', () => {
    for (const seed of SEEDS.C) {
      const log = play('C', seed);
      expect(log.some((q) => q.st === 'dodge')).toBe(true);
      expect(at(log, 7).yaw).toBeLessThan(-40);
      expect(log.some((q) => q.st === 'wrap' || q.st === 'hold')).toBe(false);
    }
  }, 30_000);

  it('沉静型只慢慢转开，臂没有动作', () => {
    for (const seed of SEEDS.B) {
      const log = play('B', seed);
      expect(new Set(log.map((q) => q.st))).toEqual(new Set(['rest', 'lookAway']));
      expect(Math.abs(at(log, 11).yaw)).toBeGreaterThan(20);
    }
  }, 30_000);
});
