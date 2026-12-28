# Deterministic clustered groundcover near the camera. Snapped origin keeps the same plants while panning.
extends Node3D
const KINDS=["meadow","sedge","fern","pebble","scree","granite"]
const BRUSH=preload("res://world/understory.gdshader")
var crops:=[]
var ink:=[]
var last:=Vector2i(800,800)
var before:=0
var near:=PackedByteArray()
var shapes:=PackedByteArray()
var seed_value:=0
var frost:=false
var rng:=RandomNumberGenerator.new()
var sheltered:={}
# One texel per cell under a building, for whatever grows there.
var built:=ImageTexture.new()
var plots:Image

func prepare(owner_field,view,plan,soil:PackedByteArray,cells:PackedByteArray)->void:
 seed_value=view.rules.maps[plan.key].map.seed
 frost=plan.cold
 plots=Image.create_empty(view.span,view.span,false,Image.FORMAT_R8)
 built.set_image(plots)
 near=soil
 shapes=cells
 for i in KINDS.size():
  var key:String="wild-"+KINDS[i]
  var mat:ShaderMaterial=owner_field.paint(BRUSH)
  mat.set_shader_parameter("base_map",view.picture(key))
  mat.set_shader_parameter("leaf",i<3)
  mat.set_shader_parameter("stand",view.meshes[key].min[1])
  ink.append(mat)
  var node:=MultiMeshInstance3D.new()
  var m:=MultiMesh.new()
  m.transform_format=MultiMesh.TRANSFORM_3D
  m.use_custom_data=true
  m.mesh=view.mesh_for(key)
  node.multimesh=m
  node.material_override=mat
  node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  add_child(node)
  crops.append(m)

func shelter(view)->void:
 sheltered.clear()
 plots.fill(Color.BLACK)
 var edge:int=view.span/2
 for b in view.current.sites:
  var data:Dictionary=view.rules.buildings[b.k]
  var w:int=data.depth if b.vertical else data.width
  var h:int=data.width if b.vertical else data.depth
  for j in h:
   for i in w:
    sheltered[Vector2i(floori(b.x-w*.5)+i,floori(b.z-h*.5)+j)]=true
    plots.set_pixelv((Vector2i(floori(b.x-w*.5)+i,floori(b.z-h*.5)+j)+Vector2i.ONE*edge).clamp(Vector2i.ZERO,Vector2i.ONE*(view.span-1)),Color.WHITE)
 built.update(plots)

func update(view,t:float)->void:
 visible=view.zoom<=88.
 if not visible:return
 for mat in ink:mat.set_shader_parameter("seconds",t)
 var middle:=Vector2i((view.focus/12.).round())*12
 var key:int=0 if view.current.sites.is_empty() else view.current.sites.size()*100000+view.current.sites[-1].id
 if middle==last and before==key:return
 last=middle
 before=key
 shelter(view)
 var spots:=[[],[],[],[],[],[]]
 var half:int=view.span/2
 for z in range(maxi(middle.y-39,-half),mini(middle.y+39,half)):
  for x in range(maxi(middle.x-51,-half),mini(middle.x+51,half)):
   var idx:int=x+half+(z+half)*view.span
   if shapes[idx*4]!=0 or sheltered.has(Vector2i(x,z)):continue
   plant(spots,idx,x,z)
 for k in KINDS.size():
  var m:MultiMesh=crops[k]
  var count:int=spots[k].size()
  m.instance_count=count
  for j in count:
   var s:Vector4=spots[k][j]
   var y:float=view.elevation(Vector2(s.x,s.y))
   var bury:float=(.035 if k<3 else .09)*s.z
   var local:=Basis(Vector3.UP,s.w).scaled(Vector3.ONE*s.z)
   m.set_instance_transform(j,Transform3D(local,Vector3(s.x,y-bury,s.y)))
   m.set_instance_custom_data(j,Color(s.w/TAU,0.,0.,1.))

# The nearest clearing to a place that is ringed by forest floor.
func glade(from:Vector2)->Vector2:
 var span:=plots.get_width()
 var half:=span/2
 var best:=from
 var least:=1e9
 for z in range(-half+20,half-20,2):
  for x in range(-half+20,half-20,2):
   var way:=from.distance_squared_to(Vector2(x,z))
   if way<1600. or way>=least:continue
   var open:=true
   for a in 12:
    var turn:=Vector2.from_angle(a*TAU/12.)
    var i:=cell(Vector2(x,z)+turn*4.,half)
    var j:=cell(Vector2(x,z)+turn*9.,half)
    if shapes[i]!=0 or near[i+1]>15 or near[i]>12 or near[j+2]<15:
     open=false
     break
   if not open:continue
   least=way
   best=Vector2(x,z)
 return best

func cell(p:Vector2,half:int)->int:
 return 4*(floori(p.x)+half+(floori(p.y)+half)*half*2)

func plant(spots:Array,idx:int,x:int,z:int)->void:
 rng.seed=seed_value+idx
 var wet:=near[idx*4]>12
 var cliff:=near[idx*4+1]>15
 var grove:=near[idx*4+2]>14
 var chance:=rng.randf()
 var kind:=0
 var size:=.22
 if cliff or wet:
  if chance>.65:return
  if cliff:kind=5 if rng.randf()<.29 else 4
  else:kind=1 if rng.randf()>.32 and not frost else 3
  size=rng.randf_range(.34,1.26)
 elif grove:
  if chance>.56:return
  kind=2 if rng.randf()<.58 else 0
  size=rng.randf_range(.41,.83)
 else:
  var group:=sin(x*.51+cos(z*.64)*1.8)+sin(z*.61+sin(x*.79))
  if chance>.087+maxf(.0,group)*.22:return
  kind=3 if chance<.039 else (1 if chance<.092 else 0)
  size=rng.randf_range(.14,.41)
 if frost and kind<3:
  if rng.randf()>.37:return
  size*=.73
 for i in (rng.randi_range(1,4) if kind<3 else 1):
  var point:=Vector4(x+rng.randf_range(.04,.96),z+rng.randf_range(.04,.96),size*rng.randf_range(.61,1.1),rng.randf()*TAU)
  spots[kind].append(point)
