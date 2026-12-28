# What lives about houses: smoke, hearths, threads of soul, the acid and fire of the horde's towers. Whoever owns a house
# puts a row in every frame, and the simulation library turns the rows into cards and pieces.
extends "res://deeds/canvas.gd"
const CARD=preload("res://deeds/card.gdshader")
const FLAMES=preload("res://fire/cluster.gdshader")
const Hearth=preload("res://fire/hearth.gd")
# Vapour, soot, tongues, a hearth, sparks, light, torn soul, standing dust: shader, which face of it, and what lies
# over what.
const CARDS=[[CARD,0,5],[CARD,3,5],[FLAMES,4,6],[FLAMES,5,6],[CARD,4,7],[CARD,2,6],[CARD,5,6],[CARD,6,5]]
var rows:=PackedFloat32Array()
var lamps:Array[OmniLight3D]=[]
var numbers:={}
var floors:=[]

func known(kind:String)->bool:
 if not numbers.has(kind):numbers[kind]=world.sim.home(kind)
 return numbers[kind]>=0

# `shot` holds its age, how long it flies, from where and to where.
func put(kind:String,p:Vector3,yaw:float,size:float,spent:float,labour:float,time:float,shot:=[99.,1.,Vector3.ZERO,Vector3.ZERO])->void:
 if not known(kind):return
 var a:Vector3=shot[2]
 var b:Vector3=shot[3]
 rows.append_array([numbers[kind],p.x,p.y,p.z,yaw,size,spent,labour,time,shot[0],shot[1],a.x,a.y,a.z,b.x,b.y,b.z])

func land()->void:
 if ready_:relief(floors)

func build()->void:
 for row in CARDS:
  var m:=ink(row[0],row[2])
  if row[0]==FLAMES:
   layer(Hearth.sheaf(m,row[1]==5),m)
   continue
  m.set_shader_parameter("kind",row[1])
  layer(QuadMesh.new(),m)
 layer(ball(.05),ink(preload("res://colony/drop.gdshader"),0))
 var curtain:=ink(preload("res://colony/curtain.gdshader"),0)
 # Its lip is torn, not even.
 curtain.set_shader_parameter("calm",0.)
 layer(wall(90,14),curtain)
 var stone:=ShaderMaterial.new()
 stone.shader=preload("res://deeds/horde_stone.gdshader")
 stone.set_shader_parameter("kind",0)
 stone.set_shader_parameter("paint",world.picture("wild-scree"))
 layer(world.mesh_for("wild-scree"),stone,true)
 var scar:=ink(preload("res://colony/scar.gdshader"),1)
 var land_:=PlaneMesh.new()
 land_.size=Vector2.ONE
 land_.subdivide_width=31
 land_.subdivide_depth=31
 layer(land_,scar)
 layer(strands(),ink(preload("res://colony/cord.gdshader"),7))
 floors=[curtain,scar]
 for i in 4:
  var lamp:=OmniLight3D.new()
  lamp.omni_attenuation=1.65
  lamp.shadow_enabled=false
  lamp.hide()
  add_child(lamp)
  lamps.append(lamp)
 ready_=true
 land()

# Six strands of soul: which one, how far along it, and the angle round it.
func strands()->ArrayMesh:
 var at:=PackedVector3Array()
 var ix:=PackedInt32Array()
 for beam in 6:
  for i in 65:
   for j in 6:
    var k:=at.size()
    at.append(Vector3(beam,i/64.,TAU*j/5.))
    if i<64 and j<5:ix.append_array([k,k+1,k+7,k+7,k+6,k])
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_INDEX]=ix
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return out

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

# After everybody has put their rows in, so that smoke and fire keep up with what they rise from.
func _ready()->void:
 process_priority=100

func _process(_dt:float)->void:
 if world.current:present(world.rewind)

func present(back:float)->void:
 if rows.is_empty():
  if shown:
   for node in layers+lamps:node.hide()
   shown=false
  return
 if not ready_:build()
 shown=true
 tick(back)
 world.sim.homes(rows,world.cam.global_position,Vector3(world.focus.x,world.elevation(world.focus),world.focus.y))
 rows=PackedFloat32Array()
 for i in layers.size():world.upload(layers[i],world.sim.home_rows(i))
 shine(world.sim.home_lamps())
