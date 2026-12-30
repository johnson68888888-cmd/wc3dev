# The finished buildings of works.json: every level, its added sections and the parts that move on their own.
extends RefCounted
const SURFACE=preload("res://city/surface.gdshader")
const BREACHED=preload("res://city/breached.gdshader")
const RISING=preload("res://city/rising.gdshader")
const SPIRE=preload("res://city/spire.gdshader")
const SPIRE_RISING=preload("res://city/spire_rising.gdshader")
const OUTLINE=preload("res://city/outline.gdshader")
var host
var table:Dictionary
var shapes:={}
var skins:={}
var glass:=ShaderMaterial.new()

func prepare(world)->void:
 host=world
 table=world.read_json("works")
 table.merge(world.read_json("director").works)
 table.merge(world.read_json("spires"))
 table.merge(world.read_json("mechs"))
 glass.shader=OUTLINE

func shape(row:Dictionary)->Array:
 if shapes.has(row.mesh):return shapes[row.mesh]
 var n:=int(row.n)
 var f:=FileAccess.open(host.folder+row.mesh+".bin",FileAccess.READ)
 var fields:=[]
 fields.resize(Mesh.ARRAY_MAX)
 fields[Mesh.ARRAY_VERTEX]=f.get_buffer(n*12).to_vector3_array()
 fields[Mesh.ARRAY_NORMAL]=f.get_buffer(n*12).to_vector3_array()
 fields[Mesh.ARRAY_TANGENT]=f.get_buffer(n*16).to_float32_array()
 fields[Mesh.ARRAY_TEX_UV]=f.get_buffer(n*8).to_vector2_array()
 var shade:=f.get_buffer(n*4).to_float32_array()
 var second:=PackedVector2Array()
 second.resize(n)
 # A building of the horde also says how far each vertex goes with its working part.
 var loose:=f.get_buffer(n*4).to_float32_array() if row.get("masked",false) else PackedFloat32Array()
 for i in n:second[i]=Vector2(shade[i],loose[i] if loose.size() else 0.)
 fields[Mesh.ARRAY_TEX_UV2]=second
 var pair:=[]
 for count in [row.near,row.far]:
  fields[Mesh.ARRAY_INDEX]=f.get_buffer(int(count)*4).to_int32_array()
  var mesh:=ArrayMesh.new()
  mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,fields)
  pair.append(mesh)
 shapes[row.mesh]=pair
 return pair

# The towers of the arcane court keep their web surfaces.
func stone(row:Dictionary,rising:bool)->ShaderMaterial:
 var id:="%s|%s"%[row.paint,rising]
 if skins.has(id):return skins[id]
 var ink:=ShaderMaterial.new()
 ink.shader=SPIRE_RISING if rising else SPIRE
 host.prefetch([row.paint,row.paint+"-n",row.paint+"-orm"])
 ink.set_shader_parameter("paint",host.picture(row.paint))
 ink.set_shader_parameter("relief",host.picture(row.paint+"-n"))
 ink.set_shader_parameter("orm",host.picture(row.paint+"-orm"))
 if row.has("mech"):ink.set_shader_parameter("sky",true)
 else:
  ink.set_shader_parameter("warm",row.spire.warm)
  ink.set_shader_parameter("hinge",row.spire.hinge)
 skins[id]=ink
 return ink

# The stone in the cup of the first catapult is one piece with the arm: its middle and radius in the arm's own axes, and
# the inside of the cup.
const BALL=Vector3(.176,.383,-1.441)
const BALL_WIDE:=.316
const CUP=Vector3(.17,.46,-1.39)
const CUP_WIDE:=.44
# The same arm after the shot: where the stone lay the surface sinks to the bottom of the cup.
func emptied(key:String)->String:
 var id:=key+"Bare"
 if table.has(id):return id
 var row:Dictionary=table[key][0].duplicate()
 var full:Array=shape(row)
 var fields:Array=full[0].surface_get_arrays(0)
 var at:PackedVector3Array=fields[Mesh.ARRAY_VERTEX]
 var up:PackedVector3Array=fields[Mesh.ARRAY_NORMAL]
 var shade:PackedVector2Array=fields[Mesh.ARRAY_TEX_UV2]
 for i in at.size():
  var out:=at[i]-BALL
  if absf(out.length()-BALL_WIDE)>.07 or up[i].dot(out.normalized())<.5:continue
  var side:=Vector2(at[i].x-CUP.x,at[i].z-CUP.z).length()
  at[i].y=CUP.y-sqrt(maxf(0.,CUP_WIDE*CUP_WIDE-side*side))
  up[i]=(CUP-at[i]).normalized()
  shade[i].x*=.4
 fields[Mesh.ARRAY_VERTEX]=at
 fields[Mesh.ARRAY_NORMAL]=up
 fields[Mesh.ARRAY_TEX_UV2]=shade
 var pair:=[]
 for mesh in full:
  fields[Mesh.ARRAY_INDEX]=mesh.surface_get_arrays(0)[Mesh.ARRAY_INDEX]
  var bare:=ArrayMesh.new()
  bare.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,fields)
  pair.append(bare)
 row.mesh=str(row.mesh)+"-bare"
 shapes[row.mesh]=pair
 table[id]=[row]
 return id

# A tower with its loose part as one mesh, for the ghost that is carried to its place.
var ghosts:={}
func whole(key:String)->Array:
 if not ghosts.has(key) and key.begins_with("mech-"):ghosts[key]=assembled(key)
 if not ghosts.has(key):
  var row:Dictionary=table[key][0]
  var st:=SurfaceTool.new()
  st.begin(Mesh.PRIMITIVE_TRIANGLES)
  st.append_from(shape(row)[1],0,Transform3D.IDENTITY)
  var mesh:=st.commit()
  mesh.surface_set_material(0,skin(row,"",false))
  if row.spire.has("loose"):
   var part:Dictionary=table[row.spire.loose][0]
   st=SurfaceTool.new()
   st.begin(Mesh.PRIMITIVE_TRIANGLES)
   st.append_from(shape(part)[1],0,Transform3D(Basis(),seat(part)))
   st.commit(mesh)
   mesh.surface_set_material(1,skin(part,"",false))
  ghosts[key]=mesh
 return [ghosts[key],ghosts[key],null,1.]

# How the wings of the dragon's cannon lie before it wakes.
const FOLDED={"mech-T10":{"wingR":Vector3(-.171,-.95,0.),"wingL":Vector3(.171,.95,0.),"finR":Vector3(.25,-.9975,0.),
 "finL":Vector3(-.25,.9975,0.)}}
# Every part of a machine where it hangs from the one before it.
func hung(key:String)->Array:
 var out:=[]
 for row in table[key]:
  var m:Dictionary=row.mech
  var turn:Vector3=FOLDED.get(key,{}).get(m.name,Vector3.ZERO)
  out.append({"up":int(m.up),"at":Vector3(m.at[0],m.at[1],m.at[2]),"turn":turn})
 return out

func assembled(key:String)->Mesh:
 var st:=SurfaceTool.new()
 st.begin(Mesh.PRIMITIVE_TRIANGLES)
 var places:=[]
 var joints:=hung(key)
 for i in joints.size():
  var j:Dictionary=joints[i]
  var own:=Transform3D(Basis.from_euler(j.turn,EULER_ORDER_XYZ),j.at)
  places.append(own if j.up<0 else places[j.up]*own)
  st.append_from(shape(table[key][i])[1],0,places[i])
 var mesh:=st.commit()
 mesh.surface_set_material(0,skin(table[key][0],"",false))
 return mesh

func seat(row:Dictionary)->Vector3:
 return Vector3(row.spire.seat[0],row.spire.seat[1],row.spire.seat[2])

# One plain building and one tower: what frame_draw.gd shows the driver of them all.
func samples()->Array:
 var firsts:=table.values().map(func(rows):return rows[0])
 var towers:=firsts.map(func(row):return row.has("spire") or row.has("mech"))
 return [firsts[towers.find(false)],firsts[towers.find(true)]]

# The names of a building's colours, relief and finish.
static func layers_of(row:Dictionary)->Array:
 var own:bool=row.get("compressed",false) or row.has("spire") or row.has("mech")
 return [row.paint,row.paint+("-n" if own else "Normal-2"),row.paint+("-orm" if own else "MetallicRoughness-1")]

func skin(row:Dictionary,source:String,rising:bool)->ShaderMaterial:
 if row.has("spire") or row.has("mech"):return stone(row,rising)
 var t:Dictionary=row.traits
 var id:="%s|%s|%d|%d|%d|%s"%[row.paint,source,t.finish,t.rank,t.active,rising]
 if skins.has(id):return skins[id]
 var ink:=ShaderMaterial.new()
 ink.shader=RISING if rising else SURFACE
 ink.set_shader_parameter("paint",host.picture(row.paint) if source.is_empty() else host.mod_image(host,source))
 var maps:=layers_of(row)
 ink.set_shader_parameter("relief",host.picture(maps[1]))
 ink.set_shader_parameter("orm",host.picture(maps[2]))
 ink.set_shader_parameter("design",int(t.finish))
 ink.set_shader_parameter("rank",t.rank)
 ink.set_shader_parameter("port",t.port)
 ink.set_shader_parameter("whole",int(t.active)==1)
 ink.set_shader_parameter("recessed",int(t.recess)==1)
 skins[id]=ink
 return ink

# The finished skin with a hole that something broke through it.
func broken(row:Dictionary,source:String)->ShaderMaterial:
 var id:="%s|%s|broken"%[row.paint,source]
 if not skins.has(id):
  skins[id]=skin(row,source,false).duplicate()
  skins[id].shader=BREACHED
 return skins[id]

# Each part: both detail levels, the finished skin, the one with a cut through it, and its top.
func form(key:String,source:="")->Array:
 var out:=[]
 for row in table[key]:
  var pair:=shape(row)
  out.append({"near":pair[0],"far":pair[1],"skin":skin(row,source,false),"row":row,"source":source,
   "top":float(row.top)})
 return out
