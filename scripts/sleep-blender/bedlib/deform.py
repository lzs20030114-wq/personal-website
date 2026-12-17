"""床垫的变形场：export.mjs 导出若干层 z 上网格顶点的位置（Lab 3-1 同一套算法），这里按 (x, y, z) 三线性插值，
把按放平形状细建的床垫（包边、绗缝、圆角）逐点搬到某个姿态。网格外一点点（包边鼓出床宽）按最近一格线性外推。"""
import numpy as np


class Field:
    def __init__(self, data, pose):
        self.xs = np.asarray(data['grid']['xs'], dtype=np.float64)
        self.ys = np.asarray(data['grid']['ys'], dtype=np.float64)
        self.zs = np.asarray(data['levels'], dtype=np.float64)
        nx, ny, nz = len(self.xs), len(self.ys), len(self.zs)
        self.P = np.asarray(pose['field'], dtype=np.float64).reshape(nz, ny, nx, 3)

    @staticmethod
    def _locate(arr, v):
        i = np.clip(np.searchsorted(arr, v) - 1, 0, len(arr) - 2)
        t = (v - arr[i]) / (arr[i + 1] - arr[i])
        return i, t

    def apply(self, pts_mm):
        p = np.asarray(pts_mm, dtype=np.float64)
        i, tx = self._locate(self.xs, p[:, 0])
        j, ty = self._locate(self.ys, p[:, 1])
        k, tz = self._locate(self.zs, p[:, 2])
        out = np.zeros_like(p)
        P = self.P
        for dk, wk in ((0, 1 - tz), (1, tz)):
            for dj, wj in ((0, 1 - ty), (1, ty)):
                for di, wi in ((0, 1 - tx), (1, tx)):
                    w = (wk * wj * wi)[:, None]
                    out += w * P[k + dk, j + dj, i + di]
        return out
