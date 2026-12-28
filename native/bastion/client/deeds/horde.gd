# The blows of the horde camp: dust, bile, blood, torn light and thrown stones. The simulation library places it all.
extends "res://deeds/canvas.gd"
const CARD=preload("res://deeds/horde_card.gdshader")
const STONE=preload("res://deeds/horde_stone.gdshader")
# Which card lies over which: dust, vapour, splinters, drops, strokes, trails, sparks.
const CARDS=[4,5,5,5,6,6,6]
# Thrown soil, glowing rock, bark, bile. Then chain links, ice and bones.
const STONES=["wild-scree","schist","horde-bark","horde-clot","","iceShard","horde-fang"]
# What only the four leaders need, in the order of the library's list: shader, which face of it, and what lies over what.
const Father=preload("res://deeds/father/shapes.gd")
const SKY=preload("res://deeds/lords_sky.gdshader")
const FLOOR=preload("res://deeds/lords_floor.gdshader")
const SHELL=preload("res://deeds/lords_shell.gdshader")
const GHOST=preload("res://deeds/lords_ghost.gdshader")
const VISIONS=[
 [preload("res://deeds/lords_veil.gdshader"),0,-90],[SKY,0,1],[FLOOR,0,1],[SHELL,0,4],
 [preload("res://deeds/horde_sheet.gdshader"),0,7],[FLOOR,1,1],[FLOOR,2,1],[SKY,1,3],[SKY,2,8],[SKY,3,9],[GHOST,0,7],
 [preload("res://deeds/lords_lens.gdshader"),0,-95],[preload("res://deeds/father/dial.gdshader"),0,5],
 [preload("res://deeds/father/brass.gdshader"),0,0],[preload("res://deeds/father/brass.gdshader"),0,0],
 [preload("res://deeds/father/still.gdshader"),0,-94],
 [preload("res://deeds/ichor.gdshader"),0,0],[preload("res://deeds/gore.gdshader"),0,0],
 [preload("res://deeds/father/rib.gdshader"),0,0],[preload("res://deeds/father/bell.gdshader"),0,0]]
# What of them has a shape of its own.
const SHAPES={13:"horde-hours",14:"horde-gem"}
# Which of them stand on the ground's own height, and the first of the two that are blood.
const GROUNDED=[16,19]
const BLOOD=16
# Bodies that are drawn a second time in fire or as a soul. Their poses are read when first needed.
const TWICE={3:"horde-F02-weapon0",10:"horde-E06"}
var first_vision:=0
var floors:=[]
var stamps:ShaderMaterial
var lamps:Array[OmniLight3D]=[]
var sod
var dread:=preload("res://deeds/dread/dread.gd").new()

func land()->void:
 if ready_:relief([soil,stamps]+floors+dread.inks)

func build()->void:
 for k in world.rules.units.size():
  var unit:Dictionary=world.rules.units[k]
  var info:Dictionary=world.meshes.get(unit.get("model",unit.key),{})
  if not (unit.key.begins_with("horde-") or unit.key=="plague-king") or not info.has("sockets"):continue
  var rows:=PackedVector3Array()
  for pose in info.anchors:
   for p in pose:rows.append(Vector3(p[0],p[1],p[2]))
  world.sim.raid_rig(k,PackedStringArray(info.sockets),rows)
 for i in CARDS.size():
  var m:=ink(CARD,CARDS[i])
  m.set_shader_parameter("kind",i)
  layer(QuadMesh.new(),m)
 var torn_:=ink(preload("res://deeds/horde_sheet.gdshader"),6)
 torn_.set_shader_parameter("fibre",preload("res://fire/hearth.gd").weave())
 layer(QuadMesh.new(),torn_)
 stamps=ink(preload("res://deeds/horde_stamp.gdshader"),5)
 stamps.set_shader_parameter("shapes",world.tex("stamps"))
 var cloth:=PlaneMesh.new()
 cloth.orientation=PlaneMesh.FACE_Z
 cloth.size=Vector2.ONE
 cloth.subdivide_width=4
 cloth.subdivide_depth=4
 layer(cloth,stamps)
 for i in STONES.size():
  var m:=ShaderMaterial.new()
  m.shader=STONE
  m.set_shader_parameter("kind",i)
  if i<4:m.set_shader_parameter("paint",world.picture(STONES[i]))
  layer(world.mesh_for(STONES[i]) if STONES[i] else link(),m,true)
 envision()
 for i in 3:
  var lamp:=OmniLight3D.new()
  lamp.omni_attenuation=1.6
  lamp.shadow_enabled=false
  lamp.hide()
  add_child(lamp)
  lamps.append(lamp)
 sheet(preload("res://deeds/horde_soil.gdshader"))
 add_child(dread)
 dread.prepare(self)
 sod=preload("res://deeds/sod.gd").new(self)
 ready_=true
 land()

func envision()->void:
 first_vision=layers.size()
 var land_:=PlaneMesh.new()
 land_.size=Vector2.ONE
 land_.subdivide_width=27
 land_.subdivide_depth=27
 var bodies:={16:wall(192,12),17:ball(.145),18:Father.rib(),19:Father.bell()}
 for i in SHAPES:bodies[i]=world.mesh_for(SHAPES[i])
 for i in VISIONS.size():
  var row:Array=VISIONS[i]
  var m:=ink(row[0],row[2])
  if row[0]==SKY or row[0]==FLOOR:m.set_shader_parameter("kind",row[1])
  if row[0]==FLOOR:floors.append(m)
  if i==4:m.set_shader_parameter("fibre",preload("res://fire/hearth.gd").weave())
  if i in GROUNDED:floors.append(m)
  if i==BLOOD or i==BLOOD+1:
   m.set_shader_parameter("deep",Vector3(.022,.001,.0015))
   m.set_shader_parameter("pale",Vector3(.19,.004,.007))
   m.set_shader_parameter("calm",.1)
  layer(land_ if row[0]==FLOOR else bodies.get(i,QuadMesh.new()),m,bodies.has(i) and i!=BLOOD)

# The mesh and the poses of a body that may stand on the field already.
func lend(i:int)->void:
 var part:String=TWICE[i]
 var node:=layers[first_vision+i]
 if node.has_meta("lent") or not world.meshes.has(part):return
 node.set_meta("lent",true)
 var own:ShaderMaterial=null
 for id in world.squads:
  if id.ends_with("|"+part):own=world.squads[id].material_override
 if not own:own=world.material_for(part,false,Vector3.ONE)
 for key in ["poses","rows","width"]:node.material_override.set_shader_parameter(key,own.get_shader_parameter(key))
 node.multimesh.mesh=world.mesh_for(part)

# One link along Y, a metre long: a rounded loop of bent rod.
func link()->ArrayMesh:
 var loop:=[]
 for p in [[.5,0.],[.43,.155],[.25,.196],[-.25,.196],[-.43,.155],[-.5,0.],[-.43,-.155],[-.25,-.196],[.25,-.196],[.43,-.155]]:loop.append(Vector3(-p[1],p[0],0.))
 var at:=PackedVector3Array()
 var up:=PackedVector3Array()
 var ix:=PackedInt32Array()
 var n:=loop.size()
 for i in 21:
  var f:=i*.5
  var k:=int(f)
  var spot:Vector3=loop[k%n].cubic_interpolate(loop[(k+1)%n],loop[(k+n-1)%n],loop[(k+2)%n],f-k)
  var out:Vector3=Vector3(spot.x*2.,spot.y*.5,0.).normalized()
  for j in 7:
   var a:=TAU*j/6.
   var way:=out*cos(a)+Vector3(0.,0.,sin(a))
   at.append(spot+way*.067)
   up.append(way)
   if i<20 and j<6:
    var q:=i*7+j
    ix.append_array([q,q+1,q+8,q+8,q+7,q])
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_NORMAL]=up
 data[Mesh.ARRAY_INDEX]=ix
 var out_mesh:=ArrayMesh.new()
 out_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return out_mesh

func shine(row:PackedFloat32Array)->void:
 for i in lamps.size():
  var l:=lamps[i]
  var j:=i*8
  l.visible=j<row.size()
  if not l.visible:continue
  l.position=Vector3(row[j],row[j+1],row[j+2])
  l.light_color=Color(row[j+3],row[j+4],row[j+5]).linear_to_srgb()
  l.light_energy=row[j+6]/PI
  l.omni_range=row[j+7]

func present(back:float,dt:float)->void:
 if not world.sim.raid(back,dt,world.focus,world.cam.global_position):
  if shown:
   for node in layers+lamps:node.hide()
   ground.hide()
   dread.rest()
   sod.present(PackedFloat32Array())
   shown=false
  return
 if not ready_:build()
 shown=true
 tick(back)
 for i in layers.size():
  var rows:PackedFloat32Array=world.sim.raid_rows(i)
  if not rows.is_empty() and TWICE.has(i-first_vision):lend(i-first_vision)
  world.upload(layers[i],rows)
 var hit:Vector3=world.sim.raid_jolt()
 if hit.z>.012:world.jolt(Vector2(hit.x,hit.y),minf(.75,hit.z)*1.4)
 shine(world.sim.raid_lamps())
 sod.present(world.sim.sods(false))
 dread.present(world.sim.dreads(false),maxf(0.,world.current.step-back)*.05)
 remember(world.sim.raid_soil())
