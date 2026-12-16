# Rebuild a smooth connected low-poly surface and unwrap it for projection.
import json
import os
import bmesh
import bpy
import numpy as np

tri = int(os.environ["TRIS"])
bpy.ops.wm.read_factory_settings(use_empty=True)
pos = np.fromfile("work/pos.bin", np.float32).reshape(-1, 3)

ix = np.fromfile("work/base.bin", np.uint32).reshape(-1, 3)
ids, ind = np.unique(ix, return_inverse=True)
me = bpy.data.meshes.new("Figure")
me.from_pydata(pos[ids].tolist(), [], ind.reshape(-1, 3).tolist())
o = bpy.data.objects.new("Figure", me)
bpy.context.collection.objects.link(o)
bpy.context.view_layer.objects.active = o
o.select_set(True)
me.remesh_voxel_size = .0024 if tri > 10000 else .003
me.use_remesh_preserve_volume = True
bpy.ops.object.voxel_remesh()
# Keep large islands so floating ornaments survive decimation.
bm = bmesh.new()
bm.from_mesh(o.data)
pool = set(bm.verts)
body = []
while pool:
    region = [pool.pop()]
    for vert in region:
        for edge in vert.link_edges:
            nb = edge.other_vert(vert)
            if nb in pool:
                pool.remove(nb)
                region.append(nb)
    if len(region) > max(60, len(bm.verts)*0.00022):
        body.extend(region)
drop = list(set(bm.verts) - set(body))
print('isolated vertices', len(drop))
bmesh.ops.delete(bm, geom=drop, context='VERTS')
bm.to_mesh(o.data)
bm.free()
o.data.update()
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.vertices_smooth(factor=.45, repeat=2)
bpy.ops.mesh.quads_convert_to_tris()
bpy.ops.object.mode_set(mode='OBJECT')
dec = o.modifiers.new("LOD", "DECIMATE")
dec.ratio = tri / len(me.polygons)
dec.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=dec.name)
me = o.data
bpy.ops.object.shade_smooth()
me.uv_layers.new()
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.08, island_margin=0.003, area_weight=0.45, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
print('triangles', len(me.polygons), flush=True)
layer = me.uv_layers.active.data


def corner(index):
    vertex = me.vertices[me.loops[index].vertex_index]
    return [list(vertex.co), list(vertex.normal), list(layer[index].uv)]


with open("work/mesh.json", "w", encoding="utf-8") as target:
    json.dump([corner(i) for face in me.polygons for i in face.loop_indices], target)
