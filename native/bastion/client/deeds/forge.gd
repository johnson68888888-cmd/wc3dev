# The light, smoke and wreckage of the sky forge. The simulation library places every stroke.
extends "res://deeds/canvas.gd"
const CARD=preload("res://deeds/card.gdshader")
const FORCE=preload("res://deeds/force.gdshader")
# Picture, what of it burns, between which values, in what light, and how much gathers at the outline.
const RELICS=[
 ["judgeFeather",Vector3(1,0,-1),Vector2(.08,.4),Vector3(2.6,1.5,.35),.5],
 ["starCrystal",Vector3(0,-1,1),Vector2(.02,.3),Vector3(1.5,.35,2.6),.5],
 ["starCore",Vector3(0,-1,1),Vector2(.05,.3),Vector3(2,.4,2.9),.35],
 ["tornBoulder",Vector3(1,0,-1),Vector2(.14,.42),Vector3(3,.95,.12),0.],
 ["iceSpire",Vector3.ZERO,Vector2.ZERO,Vector3(2.6,.7,.08),0.],
 ["voltSpire",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.5,1.5,3.2),.2],
 ["wingBlade",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.6,1.4,3),.08],
 ["cannonRing",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.6,1.5,3.2),.03],
]

func land()->void:
 if ready_:relief([soil])

func build()->void:
 for k in world.rules.units.size():
  var unit:Dictionary=world.rules.units[k]
  var info:Dictionary=world.meshes.get(unit.get("model",unit.key),{})
  if not info.has("sockets"):continue
  var rows:=PackedVector3Array()
  for pose in info.anchors:
   for p in pose:rows.append(Vector3(p[0],p[1],p[2]))
  world.sim.rig(k,PackedStringArray(info.sockets),rows)
 ready_=true
 for row in [[FORCE,0,7],[FORCE,1,6],[FORCE,2,3],[CARD,0,4],[CARD,3,4],[CARD,4,6]]:
  var m:=ink(row[0],row[2])
  m.set_shader_parameter("kind",row[1])
  layer(QuadMesh.new(),m)
 layer(QuadMesh.new(),ink(preload("res://deeds/ribbon.gdshader"),5))
 for key in ["schist","basalt"]:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/rubble.gdshader")
  m.set_shader_parameter("paint",world.picture(key))
  m.set_shader_parameter("slab",key=="basalt")
  layer(world.mesh_for(key),m,true)
 for row in RELICS:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/relic.gdshader")
  m.set_shader_parameter("paint",world.picture(row[0]))
  m.set_shader_parameter("fang",row[0]=="iceSpire")
  if row[0]!="iceSpire":m.set_shader_parameter("bump",world.picture(row[0]+"-normal"))
  m.set_shader_parameter("burns",row[1])
  m.set_shader_parameter("between",row[2])
  m.set_shader_parameter("light",row[3])
  m.set_shader_parameter("rim",row[4])
  layer(world.mesh_for(row[0]),m,true)
 sheet(preload("res://deeds/scorch.gdshader"))
 relief([soil])

func present(back:float,dt:float)->void:
 var eye:Vector3=world.cam.global_position
 if not world.sim.blaze(back,dt,world.focus,eye):
  if shown:
   for node in layers:node.hide()
   ground.hide()
   shown=false
  return
 if not ready_:build()
 shown=true
 tick(back)
 for i in layers.size():world.upload(layers[i],world.sim.embers(i))
 remember(world.sim.scorch_map())
 var hit:Vector3=world.sim.blaze_jolt()
 if hit.z>.012:world.jolt(Vector2(hit.x,hit.y),minf(.75,hit.z)*1.4)
