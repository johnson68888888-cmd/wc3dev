# Draws every fire of the field: tongues, burnt ground, sparks and soot, three draws in all. Whoever burns adds a row.
extends Node3D
enum {GROUND,BOWL,WALL,TREE,BODY}
const MOST=1600
# Above this many fires each one keeps fewer of its tongues.
const PLENTY=240.
const Surface=preload("res://fire/surface.gd")
static var fibre:ImageTexture
var world
var near:MultiMeshInstance3D
var far:MultiMeshInstance3D
var bed:MultiMeshInstance3D
var rise:MultiMeshInstance3D
var inks:Array[ShaderMaterial]=[]

func prepare(view)->void:
 world=view
 weave()
 var cloth:=PlaneMesh.new()
 cloth.size=Vector2.ONE
 cloth.subdivide_width=6
 cloth.subdivide_depth=6
 bed=layer(cloth,preload("res://fire/bed.gdshader"),-7)
 near=layer(strips(18,7),preload("res://fire/tongues.gdshader"),2)
 far=layer(strips(8,4),preload("res://fire/tongues.gdshader"),2)
 far.material_override.set_shader_parameter("broad",1.5)
 far.material_override.set_shader_parameter("count",8.)
 rise=layer(world.visual.parts(10),preload("res://fire/rising.gdshader"),3)

# The grain all fire is cut from.
static func weave()->ImageTexture:
 if fibre==null:fibre=ImageTexture.create_from_image(load("res://world/ahead.gd").take("flame"))
 return fibre

# A layer of a painter of moves whose rows are flames: its material, and the sheaf of tongues each row becomes.
static func sheaf(ink:ShaderMaterial,low:bool)->ArrayMesh:
 var count:=11 if low else 9
 ink.set_shader_parameter("fibre",weave())
 ink.set_shader_parameter("low",low)
 return strips(count,6)

func layer(mesh:Mesh,shader:Shader,order:int)->MultiMeshInstance3D:
 var m:=ShaderMaterial.new()
 m.shader=shader
 m.render_priority=order
 m.set_shader_parameter("fibre",fibre)
 m.set_shader_parameter("terrain",world.visual.height_field)
 inks.append(m)
 var node:MultiMeshInstance3D=world.batch(mesh,m,false)
 node.multimesh.custom_aabb=AABB(Vector3(-600,-60,-600),Vector3(1200,200,1200))
 node.hide()
 return node

# Counts and joints of the big ones, made by other threads (world/ahead.gd).
const WIDE=[[240,6],[260,5],[64,6]]
static func strips(count:int,up:int)->ArrayMesh:
 if [count,up] in WIDE:return load("res://world/ahead.gd").take("strips%d"%count)
 return tongues(count,up)

# UV.x runs up a tongue, UV.y across it. VERTEX.z is its number.
static func tongues(count:int,up:int)->ArrayMesh:
 var at:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var ix:=PackedInt32Array()
 for n in count:
  for j in up+1:
   for side in 2:
    var k:=at.size()
    at.append(Vector3(0.,0.,n))
    uv.append(Vector2(float(j)/up,side))
    if side==0 and j<up:ix.append_array([k,k+1,k+3,k+3,k+2,k])
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_TEX_UV]=uv
 data[Mesh.ARRAY_INDEX]=ix
 return preload("res://world/batches.gd").triangles(data)

# A tongue is drawn while its number times `thin` stays below one. `now` and `before` are strengths 0..1, `since` the
# second at which the one took over from the other.
static func put(rows:PackedFloat32Array,kind:int,p:Vector3,reach:float,high:float,now:float,before:float,since:float,
 seed:float,way:=Vector3.UP,back:=Vector2.ZERO,thin:=1.)->void:
 rows.append_array([p.x,p.y,p.z,reach,high,now,before,seed,back.x,back.y,kind,since,way.x,way.y,way.z,thin])

func show_rows(fires:PackedFloat32Array,soil:PackedFloat32Array)->void:
 var n:=fires.size()>>4
 if n>MOST:
  fires=fires.slice(0,MOST*16)
  n=MOST
 var coarse:bool=world.detail()>0 or n>700
 var one:=far if coarse else near
 (near if coarse else far).hide()
 for m in inks:m.set_shader_parameter("thin",1./clampf(PLENTY/maxf(n,1.),.45,1.))
 world.upload(one,fires)
 world.upload(rise,fires)
 world.upload(bed,soil)

func animate(now:float,back:float)->void:
 for m in inks:
  m.set_shader_parameter("clock",now)
  m.set_shader_parameter("backtime",back)
