# Bind the thinned bodies of the factions to their bones by bone heat, on a copy of the skin sewn shut at its texture
# seams, so that both sides of a seam move together. Run by weigh.mjs: blender -b -P weigh.py -- <body.glb> <bones.json> ...
import json
import sys

import bpy
from mathutils import Vector


def flip(p):
    return Vector((p[0], -p[2], p[1]))


def skeleton(rows):
    data = bpy.data.armatures.new("rig")
    rig = bpy.data.objects.new("rig", data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    next_of = {}
    for r in rows:
        # The spine and every limb go on along the first joint that hangs on them.
        next_of.setdefault(r["parent"], r["at"])
    for r in rows:
        # A joint at the very end only marks a place.
        if not r["tip"] and r["name"] not in next_of:
            continue
        b = data.edit_bones.new(r["name"])
        b.head = flip(r["at"])
        b.tail = flip(r["tip"] or next_of[r["name"]])
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def bind(path, bones):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path, merge_vertices=False)
    skin = next(o for o in bpy.data.objects if o.type == "MESH")
    bpy.context.view_layer.objects.active = skin
    skin.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    where = [v.co.copy() for v in skin.data.vertices]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0002)
    bpy.ops.object.mode_set(mode="OBJECT")
    rig = skeleton(json.load(open(bones)))
    bpy.ops.object.select_all(action="DESELECT")
    skin.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    names = [g.name for g in skin.vertex_groups]
    rows = [[(g.group, g.weight) for g in v.groups if g.weight > 0.004] for v in skin.data.vertices]
    bare = sum(1 for r in rows if not r)
    from mathutils.kdtree import KDTree

    # A loose flake that no bone sees goes with the nearest skin that has one.
    known = [i for i, r in enumerate(rows) if r]
    tree = KDTree(len(known))
    for i in known:
        tree.insert(skin.data.vertices[i].co, i)
    tree.balance()
    out = [rows[tree.find(p)[1]] for p in where]
    json.dump({"names": names, "rows": out}, open(bones.replace(".bones.", ".skin."), "w"))
    print("BOUND", path, "bare", bare, "of", len(rows))


files = sys.argv[sys.argv.index("--") + 1 :]
for i in range(0, len(files), 2):
    bind(files[i], files[i + 1])
