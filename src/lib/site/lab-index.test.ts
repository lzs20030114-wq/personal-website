import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LAB_BENCHES, LAB_INDEX, labAccent, labAnchor, labBench, projectAccent } from "./lab-index";

/**
 * /lab 目录守门：目录是页面的唯一台架清单，页面里每台的 `no=` 都必须登记在此，
 * 此处每条都必须在页面里——少一台目录就少一行、多一台就出一条跳到空处的链接。
 */
describe("lab-index", () => {
  it("编号唯一、按「项目-序号」格式、页序连续", () => {
    const nos = LAB_BENCHES.map((b) => b.no);
    expect(new Set(nos).size).toBe(nos.length);
    for (const no of nos) expect(no).toMatch(/^[123]-\d{1,2}$/);
    const byProject = { 1: [] as number[], 2: [] as number[], 3: [] as number[] };
    for (const no of nos) {
      const [p, i] = no.split("-").map(Number);
      byProject[p as 1 | 2 | 3].push(i);
    }
    for (const list of Object.values(byProject)) {
      expect(list).toEqual(list.map((_, k) => k + 1));
    }
  });

  it("颜色只表示项目：同一项目的台架同色、与项目头同色，与 2D / 3D 内核无关（2026-10-25 拍板）", () => {
    LAB_INDEX.forEach((g, i) => {
      for (const s of g.segments) for (const b of s.benches) expect(labAccent(b.no)).toBe(projectAccent(i));
    });
    expect(projectAccent(0)).not.toBe(projectAccent(1));
    expect(projectAccent(2)).not.toBe(projectAccent(1));
    // 项目一、二里都同时有 2D 与 3D 台架——若颜色还跟内核走，这条会把同项目拆成两色（项目三目前只有一台）
    for (const g of LAB_INDEX.slice(0, 2)) {
      const kernels = new Set(g.segments.flatMap((s) => s.benches.map((b) => b.kernel)));
      expect(kernels.size).toBe(2);
    }
  });

  it("项目一、项目三没有段头（唯一一段 n 为空），项目二每段都有段头且不为空", () => {
    const [p1, p2, p3] = LAB_INDEX;
    for (const g of [p1, p3]) {
      expect(g.segments).toHaveLength(1);
      expect(g.segments[0].n).toBe("");
    }
    for (const s of p2.segments) {
      expect(s.n).not.toBe("");
      expect(s.label).not.toBe("");
      expect(s.benches.length).toBeGreaterThan(0);
    }
  });

  it("与 /lab 页面上的台架逐一对应（页面 no= ↔ 目录），锚点同一套", () => {
    const src = readFileSync(
      new URL("../../../app/(site)/lab/page.tsx", import.meta.url),
      "utf8",
    );
    const inPage = Array.from(
      src.matchAll(/\bno="([123]-\d{1,2})"/g),
      (m) => m[1],
    );
    expect(inPage.length).toBeGreaterThan(0);
    expect(inPage).toEqual(LAB_BENCHES.map((b) => b.no));
    expect(labAnchor("2-5")).toBe("lab2-5");
    expect(() => labBench("9-9")).toThrow();
    expect(labBench("1-1").title).toBe("Four-bar linkage");
  });
});
