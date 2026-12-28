# What stands about the lords of the horde and the calamities while they only stand there: the ground under them, what
# burns or creeps on it, specks, solid flakes, breath and light. src/deeds/show/dread.rs says who and where.
extends Node3D
const Hearth=preload("res://fire/hearth.gd")
const LIGHT=[Color("#ff7a26"),Color("#8a4dff"),Color("#ff2430"),Color("#a8c832"),Color("#ff4038"),Color("#ff5a1e"),Color("#3dffa8"),Color("#6a4dff"),Color("#ff9238"),Color("#ff4a5c"),Color("#ff2430"),Color("#ff8a50"),Color("#ffb030")]
const MOST=4
var world
var layers:Array[MultiMeshInstance3D]=[]
var inks:Array[ShaderMaterial]=[]
var lamps:Array[OmniLight3D]=[]

func prepare(canvas)->void:
 world=canvas.world
 var plane:=PlaneMesh.new()
 plane.size=Vector2(2.,2.)
 plane.subdivide_width=24
 plane.subdivide_depth=24
 var parts=preload("res://hero/pool.gd").new()
 for row in [[plane,preload("res://deeds/dread/floor.gdshader"),-4],[parts.parts(12),preload("res://deeds/dread/mist.gdshader"),1],[Hearth.strips(34,6),preload("res://deeds/dread/tongues.gdshader"),2],[parts.parts(80),preload("res://deeds/dread/motes.gdshader"),3],[parts.parts(18),preload("res://deeds/dread/flakes.gdshader"),0]]:
  var m:ShaderMaterial=canvas.ink(row[1],row[2])
  m.set_shader_parameter("fibre",Hearth.weave())
  inks.append(m)
  var node:MultiMeshInstance3D=world.batch(row[0],m,false)
  node.multimesh.custom_aabb=AABB(Vector3(-600,-60,-600),Vector3(1200,200,1200))
  node.hide()
  layers.append(node)
 canvas.relief(inks)
 for i in MOST:
  var l:=OmniLight3D.new()
  l.omni_attenuation=1.4
  l.light_specular=.3
  l.shadow_enabled=false
  l.hide()
  add_child(l)
  lamps.append(l)

func present(rows:PackedFloat32Array,clock:float)->void:
 for node in layers:world.upload(node,rows)
 for i in lamps.size():
  var l:=lamps[i]
  var j:=i*16
  l.visible=j<rows.size() and rows[j+13]>.05
  if not l.visible:continue
  l.position=Vector3(rows[j+3],rows[j+7]+rows[j+5]*.55,rows[j+11])
  l.light_color=LIGHT[int(rows[j+12]+.5)]
  l.omni_range=rows[j]*1.9
  l.light_energy=1.5*minf(rows[j+13],1.6)*(1.+.1*sin(clock*5.3+i)+.06*sin(clock*11.7))

func rest()->void:
 for node in layers+lamps:node.hide()
