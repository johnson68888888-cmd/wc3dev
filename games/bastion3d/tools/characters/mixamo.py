# Convert animation sources and welded crowd bodies with the installed Blender FBX importer.
import bpy
import json
from pathlib import Path
import sys


def prepare(folder, actor, height):
    rows = json.loads((folder.parent / actor / "mesh.json").read_text())
    points, faces, indices = [], [], {}
    for i, (p, _, _) in enumerate(rows):
        key = tuple(p)
        if key not in indices:
            indices[key] = len(points)
            x, y, z = p
            points.append((x * height, -z * height, y * height))
        if i % 3 == 0:
            faces.append([])
        faces[-1].append(indices[key])
    mesh = bpy.data.meshes.new(actor)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    assert len(mesh.loops) == len(rows)
    for poly in mesh.polygons:
        poly.use_smooth = True
    uv = mesh.uv_layers.new(name="UVMap")
    for i, (_, _, tex) in enumerate(rows):
        uv.data[i].uv = tex
    bpy.context.collection.objects.link(bpy.data.objects.new(actor, mesh))
    bpy.ops.export_scene.fbx(filepath=str(folder / (actor + ".fbx")), bake_anim=False,
                             axis_forward="-Z", axis_up="Y")


def convert(folder, key):
    scene = bpy.context.scene
    scene.render.fps = 30
    bpy.ops.import_scene.fbx(filepath=str(folder / (key + "-skin.fbx")), use_anim=True,
                             ignore_leaf_bones=False, automatic_bone_orientation=False, anim_offset=0)
    rig, = [m for m in scene.objects if m.type == "ARMATURE"]
    action = rig.animation_data.action
    action.name = key
    scene.frame_start, scene.frame_end = map(round, action.frame_range)
    scene.frame_set(scene.frame_start)
    print(key, len(rig.data.bones), list(action.frame_range))
    bpy.ops.export_scene.gltf(filepath=str(folder / (key + "-skin.glb")), export_format="GLB",
                              export_materials="NONE", export_animations=True, export_animation_mode="ACTIONS",
                              export_force_sampling=True, export_skins=True, export_frame_range=True,
                              export_anim_slide_to_zero=True)


directory, mode, *keys = sys.argv[sys.argv.index("--") + 1:]
base = Path(directory) / "Mixamo"
if mode == "prepare":
    heights = json.loads((base / "heights.json").read_text())
    for name in keys or heights:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        prepare(base, name, heights[name])
elif mode == "convert":
    for name in keys or sorted(p.name[:-9] for p in base.glob("*-skin.fbx")):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        convert(base, name)
else:
    raise ValueError(mode)
