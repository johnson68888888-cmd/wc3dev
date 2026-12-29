# Two batches even at the drop cap. Only rebuild them when a transaction changes the ground list.
extends Node3D
const Batches=preload("res://world/batches.gd")
const Surface=preload("res://world/prop_surface.gd")
const Chest=preload("res://gear/chest.gdshader")
const Column=preload("res://gear/beam.gdshader")
var world
var parts:=[]
var last:=-1
var floor_grade:=0
var cases:Array
var detail:=false

func prepare(host)->void:
 world=host
 var d:Dictionary=world.rules.stores.draw
 var solid:=ShaderMaterial.new()
 solid.shader=Chest
 var row:Dictionary=world.read_json("prop-detail")["prop-relics-lootChest"]
 cases=world.works.forms.shape(row)
 Surface.apply(solid,row.paint)
 solid.set_shader_parameter("paint",world.picture(row.paint))
 solid.set_shader_parameter("orm",world.picture(row.paint+"-orm"))
 solid.set_shader_parameter("relief",world.picture(row.paint+"-n"))
 solid.set_shader_parameter("bob",d.bob)
 solid.set_shader_parameter("spin",d.spin)
 var ray:=ShaderMaterial.new()
 ray.shader=Column
 ray.set_shader_parameter("pulse",d.pulse)
 ray.set_shader_parameter("intensity",d.pulseAmt)
 ray.set_shader_parameter("alpha",d.beamAlpha)
 for i in 2:
  var node:=MultiMeshInstance3D.new()
  var m:=Batches.instances()
  m.mesh=cases[1] if i==0 else QuadMesh.new()
  m.custom_aabb=AABB(Vector3(-99,-12,-99),Vector3(198,52,198))
  m.instance_count=d.max
  m.visible_instance_count=0
  node.multimesh=m
  node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  node.material_override=solid if not i else ray
  add_child(node)
  parts.append(node)

func update(state:Dictionary,all:=false)->void:
 var least:int=0 if all or Input.is_key_pressed(KEY_ALT) else int(world.Prefs.of("lootMin"))
 var close:bool=(all or world.zoom<=22.) and state.items.ground.size()<=8
 if detail!=close:
  detail=close
  parts[0].multimesh.mesh=cases[0 if close else 1]
 if last==state.cargo and least==floor_grade:return
 last=state.cargo
 floor_grade=least
 visible=not state.items.ground.is_empty()
 if not visible:return
 var d:Dictionary=world.rules.stores
 var view:Dictionary=d.draw
 var i:=0
 var n:=0
 for g in state.items.ground:
  if g.q<least:continue
  var spec:Dictionary=d.quality[g.q]
  var tone:Array=d.setBeam if g.set!=null else spec.beam
  var tint:=Color(tone[0],tone[1],tone[2],fmod(float(g.id)*2.399963,TAU))
  var pos:=Vector3(g.p[0],world.elevation(Vector2(g.p[0],g.p[1])),g.p[1])
  var scale3:=Vector3.ONE*float(view.gem)*1.64*(.9+float(g.q)*.11)
  parts[0].multimesh.set_instance_transform(i,Transform3D(Basis.from_scale(scale3),pos+Vector3.UP*(view.gemY+.38)))
  parts[0].multimesh.set_instance_custom_data(i,tint)
  i+=1
  var h:float=8.4 if g.set!=null else spec.beamH*.76
  if h<=0:continue
  var span:=Vector3(view.beamR*(2.+g.q*.46),h,1.)
  parts[1].multimesh.set_instance_transform(n,Transform3D(Basis.from_scale(span),pos))
  parts[1].multimesh.set_instance_custom_data(n,tint)
  n+=1
 parts[0].multimesh.visible_instance_count=i
 parts[1].multimesh.visible_instance_count=n

func animate(t:float)->void:
 if visible:
  for part in parts:part.material_override.set_shader_parameter("seconds",t*.05)
