"""各模块共用的上下文。每个模块写一个 build(ctx)；静止的件（床头板、围板、布景）只建一次，
挂在 ctx.static 下（三个场景共用）；跟着姿态变的件（床板、机构、床垫、床品）挂在 ctx.posed 下（每个姿态一份）。"""
from dataclasses import dataclass, field
from typing import Any


@dataclass
class Ctx:
    data: dict            # export.mjs 导出的整份 JSON
    key: str              # 'flat' | 'wake' | 'tip'
    pose: dict            # data['poses'] 里这一项
    field: Any            # deform.Field（这个姿态的床垫变形场）
    mats: dict            # mechanism_lib() 与 fabrics.envelope_lib() 合在一起
    static: Any           # bpy 集合：三个姿态共用的件挂这里（只在 key == 'flat' 时建）
    posed: Any            # bpy 集合：这个姿态自己的件挂这里
    hardware: Any = None  # bpy 集合：只在剖视图打开的件（换能器、走线），挂在 posed 下
    extra: dict = field(default_factory=dict)
