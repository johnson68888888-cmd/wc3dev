# Optional per-actor surface responses. Install on a material local to the actor and clear it after the sequence.
extends RefCounted

static func install(world,skin:ShaderMaterial)->void:
 skin.shader=world.variant(skin.shader,"spell_inlay",func(code):
  var file:='#include "res://skills/inlay.gdshaderinc"\n'
  var start:String=code.replace("void fragment(){",file+"void fragment(){")
  return start.left(start.rfind("}"))+" if(injury.x>.5){etch(local,ALBEDO,EMISSION);}\n}\n")

static func paint(mesh:MeshInstance3D,kind:int,time:float,amount:float,glow:=.0)->void:
 var mat:ShaderMaterial=mesh.material_override
 mat.set_shader_parameter("injury",Vector4(kind,time,clampf(amount,.0,1.),glow))

static func clear(mesh:MeshInstance3D)->void:
 paint(mesh,0,.0,.0)
