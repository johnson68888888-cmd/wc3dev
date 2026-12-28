# The blows of the horde camp: dust, bile, blood, torn light and thrown stones. The simulation library places it all.
extends "res://deeds/canvas.gd"
const CARD=preload("res://deeds/horde_card.gdshader")
const STONE=preload("res://deeds/horde_stone.gdshader")
# Which card lies over which: dust, vapour, splinters, drops, strokes, trails, sparks.
const CARDS=[4,5,5,5,6,6,6]
# Thrown soil, glowing rock, bark, bile. The chain links come last.
const STONES=["wild-scree","schist","horde-bark","horde-clot"]
var stamps:ShaderMaterial
var lamps:Array[OmniLight3D]=[]

func land()->void:
 if ready_:relief([soil,stamps])

func build()->void:
 for k in world.rules.units.size():
  var unit:Dictionary=world.rules.units[k]
  var info:Dictionary=world.meshes.get(unit.get("model",unit.key),{})
  if not unit.key.begins_with("horde-") or not info.has("sockets"):continue
  var rows:=PackedVector3Array()
  for pose in info.anchors:
   for p in pose:rows.append(Vector3(p[0],p[1],p[2]))
  world.sim.raid_rig(k,PackedStringArray(info.sockets),rows)
 for i in CARDS.size():
  var m:=ink(CARD,CARDS[i])
  m.set_shader_parameter("kind",i)
  layer(QuadMesh.new(),m)
 layer(QuadMesh.new(),ink(preload("res://deeds/horde_sheet.gdshader"),6))
 stamps=ink(preload("res://deeds/horde_stamp.gdshader"),5)
 stamps.set_shader_parameter("shapes",world.tex("stamps"))
 var cloth:=PlaneMesh.new()
 cloth.orientation=PlaneMesh.FACE_Z
 cloth.size=Vector2.ONE
 cloth.subdivide_width=4
 cloth.subdivide_depth=4
 layer(cloth,stamps)
 for i in 5:
  var m:=ShaderMaterial.new()
  m.shader=STONE
  m.set_shader_parameter("kind",i)
  if i<4:m.set_shader_parameter("paint",world.picture(STONES[i]))
  layer(world.mesh_for(STONES[i]) if i<4 else link(),m,true)
 for i in 3:
  var lamp:=OmniLight3D.new()
  lamp.omni_attenuation=1.6
  lamp.shadow_enabled=false
  lamp.hide()
  add_child(lamp)
  lamps.append(lamp)
 sheet(preload("res://deeds/horde_soil.gdshader"))
 ready_=true
 land()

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
   shown=false
  return
 if not ready_:build()
 shown=true
 tick(back)
 for i in layers.size():world.upload(layers[i],world.sim.raid_rows(i))
 shine(world.sim.raid_lamps())
 remember(world.sim.raid_soil())
