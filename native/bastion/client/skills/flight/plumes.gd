# The camera sees the carved surface. The shadow atlas uses the smaller mesh with the same motion.
extends RefCounted

static func cuff(b,count:int)->void:
 var pieces=preload("res://skills/debris.gd")
 var near:=pieces.block(b.world,["judgeFeather"],18)
 var far:=pieces.block(b.world,["judgeFeather"],12)
 b.layer("gilding",near,preload("res://skills/flight/crest.gdshader"),count,0,far)
 b.batches.gilding.material_override.set_shader_parameter("paint",b.world.picture("judgeFeather"))

static func shadow(b,name:String)->void:
 var proxy:MultiMesh=b.lists[b.reduced[name]]
 var skin:ShaderMaterial=b.batches[name].material_override
 var k:="shade-"+name
 b.add_layer(k,proxy.mesh,skin,proxy.instance_count,true)
 b.batches[k].cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY

static func solid(b,name:String,p:Vector3,axis:Basis,m:Color)->void:
 b.emit(name,p,axis,m)
 if not b.distant:b.emit("shade-"+name,p,axis,m)
