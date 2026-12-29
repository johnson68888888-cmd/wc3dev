# Shared instance formats and bounds for battlefield mesh batches.
extends RefCounted

const FIELD=AABB(Vector3(-275,-15,-275),Vector3(550,72,550))

static func instances(colors:=false,custom:=true)->MultiMesh:
 var m:=MultiMesh.new()
 m.transform_format=MultiMesh.TRANSFORM_3D
 if colors:m.use_colors=true
 if custom:m.use_custom_data=true
 return m

static func particles(m:MultiMesh,limit:int)->MultiMeshInstance3D:
 m.instance_count=limit
 m.visible_instance_count=0
 m.custom_aabb=FIELD
 var node:=MultiMeshInstance3D.new()
 node.multimesh=m
 return node

static func triangles(data:Array)->ArrayMesh:
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return out
