"""项目三案例页用的问卷汇总数。

用法：python3 scripts/sleep-survey/aggregate.py <A卷.xlsx> <B卷.xlsx> [out.json]
两份答卷在另一个仓库（2607 的 data/），含 IP 等逐人信息，不进本仓库。
这里只算汇总（人数、百分比、均值），写到 src/lib/site/case-sleep.data.json。
口径与 2607 的 docs/画像_起床困难者.md 一致：
  起床困难组 = 题 19【睡后】勾选「起床困难」；功能需求评分只有 B 卷有（题 60–71，1–5 分）。
"""
import json
import re
import statistics
import sys

import openpyxl

SEP = '┋'
# 列号（两卷前 66 列同题同序；B 卷另有题 60–77）
C_BED, C_HOURS, C_GAP, C_AFTER, C_SIGNS, C_CAUSES = 19, 17, 18, 25, 49, 50
C_F = range(66, 132)       # 题 60–71 全部量表项（含开放题两列，下面按能否转成数筛掉）
C_KEEP = 143               # 题 75 长期使用最重要的因素（多选）
C_AGE, C_JOB, C_HOME, C_NIGHT = 7, 12, 13, 14   # 题 1 年龄、题 6 职业或身份、题 7 居住结构、题 8 夜间睡眠状态

BED_ORDER = ['21:00前', '21:00–22:30', '22:30–0:00', '0:00–1:30', '1:30以后']
SHORT = {'不足5小时', '5-6小时', '6-7小时'}
LATE = {'0:00–1:30', '1:30以后'}
GAP = {'明显差异（1–2小时）', '差异很大（&gt;2小时）'}
SIGNS = ['醒了但不想起', '需要多次闹钟', '起床后很慢清醒', '经常睡过或起不来']
CAUSES = ['睡得太晚', '睡眠时间不够', '醒来仍然疲惫', '作息不规律', '夜里醒太多']
KEEP = ['清楚说明采集哪些数据', '可以自由开启或关闭监测', '不会未经授权共享数据', '健康风险提示准确可靠',
        '可以查看、删除历史数据', '不用于广告营销', '通过第三方安全认证']


def load(path):
    rows = list(openpyxl.load_workbook(path, read_only=True).worksheets[0].iter_rows(values_only=True))
    return rows[0], rows[1:]


def pct(n, d):
    return round(n / d * 100, 1)


def main():
    a_path, b_path = sys.argv[1], sys.argv[2]
    out = sys.argv[3] if len(sys.argv) > 3 else 'src/lib/site/case-sleep.data.json'
    _, A = load(a_path)
    head, B = load(b_path)
    both = A + B
    wake = lambda r: '起床困难' in str(r[C_AFTER])
    W = [r for r in both if wake(r)]
    WB = [r for r in B if wake(r)]
    RB = [r for r in B if not wake(r)]

    def share(rows, col, values):
        return pct(sum(1 for r in rows if str(r[col]) in values), len(rows))

    def multi(rows, col, options):
        return [{'key': o, 'pct': pct(sum(1 for r in rows if o in str(r[col]).split(SEP)), len(rows))} for o in options]

    mean = lambda rows, c: statistics.mean(float(r[c]) for r in rows)

    # 列名里只有每题第一项带题号，后面的子项沿用上一个题号：给每列编出「q题号_第几项」
    ids, q, k = {}, None, 0
    for c in C_F:
        m = re.match(r'(\d+)、', str(head[c]))
        if m and m.group(1) != q:
            q, k = m.group(1), 0
        k += 1
        ids[c] = f'q{q}_{k}'
    numeric = [c for c in C_F if all(str(r[c]).replace('.', '', 1).isdigit() for r in B)]
    gaps = sorted(
        ({'key': ids[c], 'wake': round(mean(WB, c), 2), 'rest': round(mean(RB, c), 2),
          'delta': round(mean(WB, c) - mean(RB, c), 2)} for c in numeric),
        key=lambda g: -g['delta'],
    )
    per_person = lambda rows: statistics.mean(statistics.mean(float(r[c]) for c in numeric) for r in rows)

    data = {
        'note': '由 scripts/sleep-survey/aggregate.py 从两份答卷算出，只含汇总数。',
        'n': {'a': len(A), 'b': len(B), 'all': len(both), 'wake': len(W), 'wakeB': len(WB), 'restB': len(RB)},
        'bedtime': [
            {'key': k, 'all': sum(1 for r in both if str(r[C_BED]) == k), 'wake': sum(1 for r in W if str(r[C_BED]) == k)}
            for k in BED_ORDER
        ],
        'compare': [
            {'key': 'short', 'all': share(both, C_HOURS, SHORT), 'wake': share(W, C_HOURS, SHORT)},
            {'key': 'late', 'all': share(both, C_BED, LATE), 'wake': share(W, C_BED, LATE)},
            {'key': 'gap', 'all': share(both, C_GAP, GAP), 'wake': share(W, C_GAP, GAP)},
        ],
        # 起床困难组是些什么人。问卷没有问是否租房；独居只给人数，比例小、不当作这组人的特征
        'who': {
            'under30': share(W, C_AGE, {'18岁以下', '18–24岁', '25–29岁'}),
            'student': share(W, C_JOB, {'学生'}),
            'sleepAlone': share(W, C_NIGHT, {'独自一人睡眠'}),
            'liveAlone': sum(1 for r in W if str(r[C_HOME]) == '独居'),
        },
        'signs': multi(W, C_SIGNS, SIGNS),
        'causes': multi(W, C_CAUSES, CAUSES),
        # 题 60–71 每一项：起床困难组均值、其余人均值、差值（B 卷），按差值从大到小
        'gaps': gaps,
        # 两组在全部量表项上的人均分：起床困难组整体打分偏高，读差值时要先减掉这一截
        'gapBase': {'wake': round(per_person(WB), 2), 'rest': round(per_person(RB), 2)},
        'keep': multi(B, C_KEEP, KEEP),
    }
    assert sum(b['all'] for b in data['bedtime']) == len(both)
    assert sum(b['wake'] for b in data['bedtime']) == len(W)
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(json.dumps(data, ensure_ascii=False, indent=1))
    print('ends:', gaps[:3], gaps[-2:])


if __name__ == '__main__':
    main()
