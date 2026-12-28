# Mesh masks are evaluated before shadow projection. The pool remains attached to the foundation.
extends RefCounted
const Ids=preload("res://identity.gd")
const HALL=preload("res://frontier/hiring.gdshader")
const TETHER=preload("res://frontier/tether.gdshader")
var alive:={}

func release(place:MeshInstance3D)->void:
 if not alive.has(place):return
 if alive[place].beam:alive[place].beam.queue_free()
 alive.erase(place)

func thread(place:MeshInstance3D)->MeshInstance3D:
 var beam:=MeshInstance3D.new()
 var strand:=CylinderMesh.new()
 strand.top_radius=.108
 strand.bottom_radius=.185
 strand.height=1.
 strand.cap_bottom=false
 strand.cap_top=false
 var ink:=ShaderMaterial.new()
 ink.shader=TETHER
 beam.mesh=strand
 beam.material_override=ink
 beam.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 place.add_child(beam)
 return beam

func attach(place:MeshInstance3D,base:ShaderMaterial,b:Dictionary)->void:
 var shrine:bool=b.k==Ids.site("lordAltar")
 if alive.has(place) and alive[place].shrine!=shrine:release(place)
 if not alive.has(place):
  var ink:=ShaderMaterial.new()
  ink.shader=HALL
  ink.set_shader_parameter("shrine",shrine)
  ink.set_shader_parameter("paint",base.get_shader_parameter("paint"))
  ink.set_shader_parameter("relief",base.get_shader_parameter("relief"))
  ink.set_shader_parameter("orm",base.get_shader_parameter("orm"))
  place.material_override=ink
  alive[place]={"shrine":shrine,"ink":ink,"beam":thread(place) if shrine else null}
 var h:Dictionary=alive[place]
 var duty:=0. if b.queue.is_empty() else 1.
 h.ink.set_shader_parameter("duty",duty)
 if h.beam:
  h.beam.visible=b.progress>=1.
  h.beam.material_override.set_shader_parameter("duty",duty)

func animate(t:float)->void:
 if alive.is_empty():return
 var gust:=.68+.26*sin(t*.97)+.19*sin(t*2.7)
 var wind:=Vector2.from_angle(.9+.45*sin(t*.61))
 for h in alive.values():
  h.ink.set_shader_parameter("clock",t)
  if not h.shrine:
   h.ink.set_shader_parameter("wind",wind)
   h.ink.set_shader_parameter("gust",gust)
  elif h.beam.visible:
   var end:=1.77+.21*sin(t*TAU/6.4)
   h.beam.position=Vector3(.04,(1.13+end)*.5,-.8)
   h.beam.scale.y=end-1.13
   h.beam.material_override.set_shader_parameter("clock",t)
