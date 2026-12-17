"""建整张床：一个 .blend，三个场景（flat 放平 / wake 起身 / tip 翻身）。
blender -b --factory-startup --python scripts/sleep-blender/build.py -- bed.json out.blend [模块,模块…]

静止的件（床头板、围板一圈、布景）建一次，链接进三个场景；床板、机构、床垫、床品每个姿态各一份。
模块（bedlib 下的文件）各有一个 build(ctx)；不写模块列表 = 全部建。"""
import sys, os, importlib, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from bedlib.common import load, coll
from bedlib.materials import mechanism_lib
from bedlib.fabrics import envelope_lib
from bedlib.mechanism import build_mechanism, build_boards
from bedlib.deform import Field
from bedlib.context import Ctx

MODULES = ['headboard', 'enclosure', 'mattress', 'bedding', 'stage']


def main(argv):
    data = load(argv[0])
    out = argv[1]
    mods = argv[2].split(',') if len(argv) > 2 and argv[2] else MODULES
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = {**mechanism_lib(), **envelope_lib()}
    first = bpy.context.scene
    static = bpy.data.collections.new('共用·外壳与布景')
    scenes = {}
    for k, pose in enumerate(data['poses']):
        key = pose['key']
        sc = first if k == 0 else bpy.data.scenes.new(key)
        sc.name = key
        scenes[key] = sc
        sc.collection.children.link(static)
        posed = bpy.data.collections.new(f'姿态·{key}')
        sc.collection.children.link(posed)
        hw = bpy.data.collections.new(f'硬件·{key}')
        posed.children.link(hw)
        bpy.context.window.scene = sc if bpy.context.window else None
        build_mechanism(pose, mats, posed, f'机构·{key}')
        build_boards(pose, mats, posed, f'床板·{key}')
        ctx = Ctx(data=data, key=key, pose=pose, field=Field(data, pose), mats=mats, static=static, posed=posed, hardware=hw)
        for m in mods:
            try:
                mod = importlib.import_module(f'bedlib.{m}')
            except ModuleNotFoundError:
                print(f'[build] 没有模块 {m}，跳过')
                continue
            try:
                mod.build(ctx)
            except Exception:
                traceback.print_exc()
                raise
    bpy.context.window_manager.windows[0].scene = first if bpy.context.window_manager.windows else None
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out))
    print('[build] 写出', out)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:])
