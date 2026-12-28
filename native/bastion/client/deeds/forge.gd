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
 ["verdictBlade",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.8,1.4,2.6),.05],
 ["crustSlab",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.6,1.2,2.6),0.],
 ["crustBlock",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.8,1.8,3.8),0.],
]
const HEAVEN=preload("res://deeds/heaven.gdshader")
const MELT=preload("res://deeds/melt.gdshader")
# Night, chasm, glass, pit: metres across, and which lies over which.
const FLOORS=[[40,2],[46,2],[46,2],[46,2]]
var floors:Array[MeshInstance3D]=[]
var star:=MeshInstance3D.new()

func land()->void:
 if ready_:relief(grounded())

func grounded()->Array:
 var list:=[soil,layers[7].material_override,layers[8].material_override]
 for f in floors:list.append(f.material_override)
 return list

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
 for blue in [false,true]:
  var m:=ink(MELT,2)
  m.set_shader_parameter("blue",blue)
  m.set_shader_parameter("calm",0.)
  layer(wall(288,14),m)
 layer(ball(.17),ink(preload("res://deeds/slag.gdshader"),2))
 for i in FLOORS.size():
  var f:=MeshInstance3D.new()
  var plane:=PlaneMesh.new()
  plane.size=Vector2.ONE*FLOORS[i][0]
  plane.subdivide_width=FLOORS[i][0]-1
  plane.subdivide_depth=FLOORS[i][0]-1
  f.mesh=plane
  f.material_override=ink(HEAVEN,FLOORS[i][1])
  f.material_override.set_shader_parameter("kind",i)
  place(f)
  floors.append(f)
 var globe:=SphereMesh.new()
 globe.radius=1.
 globe.height=2.
 globe.radial_segments=48
 globe.rings=32
 star.mesh=globe
 star.material_override=ink(preload("res://deeds/star.gdshader"),7)
 place(star)
 for key in ["schist","basalt"]:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/rubble.gdshader")
  m.set_shader_parameter("paint",world.picture(key))
  m.set_shader_parameter("slab",key=="basalt")
  layer(world.mesh_for(key),m,true)
 for row in RELICS:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/relic.gdshader")
  var file:String="crustSlab" if row[0]=="crustBlock" else row[0]
  m.set_shader_parameter("paint",world.picture(file))
  if row[0]=="crustSlab":m.set_shader_parameter("tone",Vector3(2.5,2.15,1.8))
  if row[0]=="crustBlock":m.set_shader_parameter("tone",Vector3(2.1,1.85,1.6))
  if file=="crustSlab":m.set_shader_parameter("lift",Vector3(.02,.016,.012))
  m.set_shader_parameter("fang",row[0]=="iceSpire")
  if row[0]!="iceSpire":m.set_shader_parameter("bump",world.picture(file+"-normal"))
  m.set_shader_parameter("burns",row[1])
  m.set_shader_parameter("between",row[2])
  m.set_shader_parameter("light",row[3])
  m.set_shader_parameter("rim",row[4])
  layer(world.mesh_for(row[0]),m,true)
 var claw:=ink(preload("res://deeds/ghost.gdshader"),6)
 claw.set_shader_parameter("paint",world.picture("starClaw"))
 layer(world.mesh_for("starClaw"),claw)
 sheet(preload("res://deeds/scorch.gdshader"))
 relief(grounded())

func place(node:MeshInstance3D)->void:
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 node.custom_aabb=AABB(Vector3(-600,-60,-600),Vector3(1200,200,1200))
 node.hide()
 add_child(node)

func skies(row:PackedFloat32Array)->void:
 for i in floors.size():
  var j:=i*8
  floors[i].visible=row[j+7]>0.
  if row[j+7]==0.:continue
  var m:ShaderMaterial=floors[i].material_override
  m.set_shader_parameter("dial",Vector4(row[j],row[j+1],row[j+2],row[j+3]))
  m.set_shader_parameter("life",Vector3(row[j+4],row[j+5],row[j+6]))
  m.set_shader_parameter("corner",Vector2(row[j],row[j+1]).round())
 var s:=floors.size()*8
 star.visible=row[s+3]>.03 and row[s+5]<1.
 if not star.visible:return
 star.basis=Basis.from_euler(Vector3(row[s+7],row[s+6],0.)).scaled(Vector3.ONE*row[s+3])
 star.position=Vector3(row[s],row[s+1],row[s+2])
 star.material_override.set_shader_parameter("life",Vector3(row[s+4],row[s+5],row[s+8]))

func present(back:float,dt:float)->void:
 var eye:Vector3=world.cam.global_position
 if not world.sim.blaze(back,dt,world.focus,eye):
  if shown:
   for node in layers:node.hide()
   for node in floors:node.hide()
   star.hide()
   ground.hide()
   shown=false
  return
 if not ready_:build()
 shown=true
 tick(back)
 for i in layers.size():world.upload(layers[i],world.sim.embers(i))
 skies(world.sim.heavens())
 remember(world.sim.scorch_map())
 var hit:Vector3=world.sim.blaze_jolt()
 if hit.z>.012:world.jolt(Vector2(hit.x,hit.y),minf(.75,hit.z)*1.4)
