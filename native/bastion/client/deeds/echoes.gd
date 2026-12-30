# A bounded set of the library's doubles sharing the currently resident pose pages, including separate weapons.
extends RefCounted
const Doubles=preload("res://skills/doubles.gd")
const Walker=preload("res://deeds/father/returning.gd")
const SMOKE=preload("res://deeds/father/echo.gdshader")
const SLOTS=48
const COPIES=16
const FIELDS=["width","rows","poses","paint"]
var nodes:Array[MultiMeshInstance3D]=[]
var depth:Array[MultiMeshInstance3D]=[]
var owner:={}
var bound:=PackedStringArray()
var cursor:=0
var previous:=0
var totals:=PackedInt32Array()
var count:=0
var held:=false
var pending:=false
var frame:=0
var limit:=0

var smoke:=false
var index:=0
var progress:=Vector3.ZERO
var sent:=Vector3.ZERO

func equip(b,dark:=false)->void:
 smoke=dark
 # Warm both vertex layouts. The compact meshes address the original vertices through CUSTOM0.
 var models:={}
 for id:String in b.world.squads:
  var key:=id.get_slice("|",1)
  var mapped:bool=b.world.tracks.has(key)
  if not models.has(mapped):models[mapped]=id
  if models.size()==2:break
 var keys:=models.values()
 bound.resize(SLOTS)
 totals.resize(SLOTS)
 for i in SLOTS:
  var mat:=ShaderMaterial.new()
  mat.render_priority=2 if smoke else 1
  var node:MultiMeshInstance3D=b.world.batch(null,mat,false)
  node.reparent(b,false)
  node.multimesh.use_colors=not smoke
  node.multimesh.instance_count=COPIES
  node.multimesh.visible_instance_count=0
  node.hide()
  nodes.append(node)
  if smoke:depth.append(mask(node))
  if i<keys.size():dress(b,i,keys[i],b.world.squads[keys[i]])

# A single nearest depth for all posed parts. Both submissions read the same transforms.
func mask(body:MultiMeshInstance3D)->MultiMeshInstance3D:
 var layer:=MultiMeshInstance3D.new()
 layer.multimesh=body.multimesh
 layer.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 var mat:=ShaderMaterial.new()
 mat.render_priority=1
 layer.material_override=mat
 body.add_child(layer)
 return layer

func dress(b,i:int,id:String,src:MultiMeshInstance3D)->void:
 var node:=nodes[i]
 var own:ShaderMaterial=src.material_override
 var mat:ShaderMaterial=node.material_override
 var changed:=bound[i]!=id
 if changed:
  bound[i]=id
  var key:=id.get_slice("|",1)
  node.multimesh.mesh=src.multimesh.mesh
  mat.shader=b.world.pose_shader(key,SMOKE if smoke else Doubles.GHOST)
  if smoke:
   var back:ShaderMaterial=depth[i].material_override
   back.shader=mat.shader
   back.set_shader_parameter("depth_only",true)
   bind(i,mat,"terrain",b.height_field)
   bind(i,mat,"lifetime",Walker.SMOKE)
  bind(i,mat,"fibre",b.fibre)
  bind(i,mat,"last",int(b.world.meshes[key].poses)-1)
 if changed or mat.get_shader_parameter("poses")!=own.get_shader_parameter("poses"):
  for field in FIELDS:
   if not smoke or field!="paint":bind(i,mat,field,own.get_shader_parameter(field))
 else:
  # A resident portrait and a full clip can share the same texture handle.
  bind(i,mat,"rows",own.get_shader_parameter("rows"))

func bind(i:int,mat:ShaderMaterial,key:String,value)->void:
 mat.set_shader_parameter(key,value)
 if smoke:depth[i].material_override.set_shader_parameter(key,value)

func travel()->void:
 if held and progress==sent:return
 for i in (previous if held else cursor):
  nodes[i].set_instance_shader_parameter("progress",progress)
  depth[i].set_instance_shader_parameter("progress",progress)
 sent=progress

func begin(cap:int)->void:
 frame+=1
 progress=Vector3.ZERO
 held=false
 count=0
 limit=cap
 pending=true

func clear()->void:
 pending=false
 totals.fill(0)
 owner.clear()
 cursor=0

func finish()->void:
 if held:return
 if pending:clear()
 for i in maxi(cursor,previous):
  var node:=nodes[i]
  if node.visible!=(totals[i]>0):node.visible=totals[i]>0
  if node.multimesh.visible_instance_count!=totals[i]:node.multimesh.visible_instance_count=totals[i]
 previous=cursor

func show(b,k:int,p:Vector3,pose:Vector4,dye:Color,code:Color)->void:
 if k<0 or count>=limit or code.b<.02:return
 if pending:clear()
 var size:float=b.world.rules.units[k].height*pose.y
 if b.culled(p,size):return
 var levels:Array=b.world.roster[k]
 var ids:Array=levels[2 if b.distant else 1]
 if smoke and not b.distant:
  var close:MultiMeshInstance3D=b.world.squads.get(levels[0][0])
  if close and close.visible:ids=levels[0]
 if not b.world.squads.has(ids[0]) and not b.world.prepared.has(ids[0]):ids=levels[0]
 var axis:=Basis(Vector3.UP,pose.x).scaled_local(Vector3(dye.a,1.,dye.a)*pose.y)
 var xf:=Transform3D(axis,p)
 for id in ids:
  if not owner.has(id):
   if cursor>=SLOTS:break
   var source:MultiMeshInstance3D=b.world.squads.get(id,b.world.prepared.get(id))
   if not source:continue
   dress(b,cursor,id,source)
   owner[id]=cursor
   cursor+=1
  var index:int=owner[id]
  var m:=nodes[index].multimesh
  var i:=totals[index]
  if i>=COPIES:continue
  m.set_instance_transform(i,xf)
  if not smoke:m.set_instance_color(i,dye)
  m.set_instance_custom_data(i,code)
  totals[index]=i+1
 count+=1
