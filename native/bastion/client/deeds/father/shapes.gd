# Read each vertex's rigid pivot and distances to the three possible cut edges of its original triangle.
extends RefCounted
const Surface=preload("res://world/salvage.gd")
const BONE=18
const BELL=19

static func coat(view,mat:ShaderMaterial,i:int)->void:
 Surface.finish(view,mat,"siege-rib" if i==BONE else "siege-knell")

static func bell(view)->ArrayMesh:
 var shell:ArrayMesh=view.mesh_for("siege-knell")
 var arrays:=shell.surface_get_arrays(0)
 var n:int=arrays[Mesh.ARRAY_VERTEX].size()
 var file:=FileAccess.open(view.folder+"siege-knell.cuts",FileAccess.READ)
 arrays[Mesh.ARRAY_CUSTOM0]=file.get_buffer(n*16).to_float32_array()
 arrays[Mesh.ARRAY_COLOR]=file.get_buffer(n*16).to_color_array()
 var out:=ArrayMesh.new()
 var flags:=Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},flags)
 return out
