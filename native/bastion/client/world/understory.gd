# Deterministic clustered groundcover near the camera. Snapped origin keeps the same plants while panning.
extends Node3D
const Batches=preload("res://world/batches.gd")
const KINDS=["meadow","sedge","fern","pebble","scree","granite","shrub","log","reeds"]
# From this one on the plants come from the shared siege surfaces, see world/salvage.gd.
const SHARED=6
const SINK=[.035,.035,.035,.09,.09,.09,.09,.058,.11]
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
var prior:={}
const BLOCK=6
var patches:={}
var packed:Array[PackedFloat32Array]=[]
var spots:=[]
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
  await view.breathe()
  spots.append([])
  packed.append(PackedFloat32Array())
  var node:=MultiMeshInstance3D.new()
  var m:=Batches.instances()
  if i>=SHARED:
   var stock=owner_field.salvage
   m.mesh=stock.mesh(view,KINDS[i])
   node.material_override=stock.material(view,KINDS[i])
   node.lod_bias=.47
  else:
   var key:String="wild-"+KINDS[i]
   var mat:ShaderMaterial=owner_field.paint(BRUSH)
   mat.set_shader_parameter("base_map",view.picture(key))
   mat.set_shader_parameter("leaf",i<3)
   mat.set_shader_parameter("stand",view.meshes[key].min[1])
   ink.append(mat)
   m.mesh=view.mesh_for(key)
   node.material_override=mat
  node.multimesh=m
  node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  add_child(node)
  crops.append(m)

func shelter(view)->void:
 var old:=prior
 prior=sheltered
 sheltered=old
 sheltered.clear()
 plots.fill(Color.BLACK)
 var edge:int=view.span/2
 for b in view.current.sites:
  var data:Dictionary=view.rules.buildings[b.k]
  var w:int=data.depth if b.vertical else data.width
  var h:int=data.width if b.vertical else data.depth
  for j in h:
   for i in w:
    var cell_id:=Vector2i(floori(b.x-w*.5)+i,floori(b.z-h*.5)+j)
    sheltered[cell_id]=true
    if not prior.erase(cell_id):uncover(cell_id)
    var pixel:=(cell_id+Vector2i.ONE*edge).clamp(Vector2i.ZERO,Vector2i.ONE*(view.span-1))
    plots.set_pixelv(pixel,Color.WHITE)
 for cell_id in prior:uncover(cell_id)
 built.update(plots)

func uncover(at:Vector2i)->void:
 # The first block starts at (-51,-39) relative to every camera snap.
 var local:=at+Vector2i(51,39)
 var offset:=Vector2i(posmod(local.x,BLOCK),posmod(local.y,BLOCK))
 var corner:=at-offset
 patches.erase(corner)
 # A log in the adjacent block may overhang this cell.
 if offset.x==0:patches.erase(corner-Vector2i(BLOCK,0))
 elif offset.x==BLOCK-1:patches.erase(corner+Vector2i(BLOCK,0))
 if offset.y==0:patches.erase(corner-Vector2i(0,BLOCK))
 elif offset.y==BLOCK-1:patches.erase(corner+Vector2i(0,BLOCK))

func update(view,t:float)->void:
 visible=view.zoom<=88.
 if not visible:return
 view.field.salvage.tick(t)
 for mat in ink:mat.set_shader_parameter("seconds",t)
 var middle:=Vector2i((view.focus/12.).round())*12
 var key:int=0 if view.current.sites.is_empty() else view.current.sites.size()*100000+view.current.sites[-1].id
 if middle==last and before==key:return
 if before!=key or patches.is_empty():
  shelter(view)
  before=key
 last=middle
 for k in KINDS.size():packed[k].clear()
 # Both edges of the snapped window move by two blocks. Only the newly exposed strip needs planting.
 for z in range(middle.y-39,middle.y+39,BLOCK):
  for x in range(middle.x-51,middle.x+51,BLOCK):
   var corner:=Vector2i(x,z)
   if not patches.has(corner):patches[corner]=grow(view,corner)
   var block:Array=patches[corner]
   for k in KINDS.size():packed[k].append_array(block[k])
 for k in KINDS.size():
  var m:MultiMesh=crops[k]
  var count:=packed[k].size()>>4
  if m.instance_count!=count:m.instance_count=count
  if count:m.buffer=packed[k]

func grow(view,corner:Vector2i)->Array:
 for row in spots:row.clear()
 var half:int=view.span/2
 for z in range(maxi(corner.y,-half),mini(corner.y+BLOCK,half)):
  for x in range(maxi(corner.x,-half),mini(corner.x+BLOCK,half)):
   var idx:int=x+half+(z+half)*view.span
   if shapes[idx*4]!=0 or sheltered.has(Vector2i(x,z)):continue
   plant(idx,x,z)
 var block:=[]
 for k in KINDS.size():
  var data:=PackedFloat32Array()
  data.resize(spots[k].size()*16)
  var i:=0
  for s:Vector4 in spots[k]:
   var y:float=view.elevation(Vector2(s.x,s.y))
   var bury:float=SINK[k]*s.z
   var a:=cos(s.w)*s.z
   var b:=sin(s.w)*s.z
   data[i]=a
   data[i+2]=b
   data[i+3]=s.x
   data[i+5]=s.z
   data[i+7]=y-bury
   data[i+8]=-b
   data[i+10]=a
   data[i+11]=s.y
   data[i+12]=s.w/TAU
   data[i+15]=1.
   i+=16
  block.append(data)
 return block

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

func plant(idx:int,x:int,z:int)->void:
 rng.seed=seed_value+idx
 var wet:=near[idx*4]>12
 var cliff:=near[idx*4+1]>15
 var grove:=near[idx*4+2]>14
 var chance:=rng.randf()
 var kind:=0
 var size:=.22
 if not frost and not cliff and chance<.15 and (wet or grove):
  if verge(idx,x,z,wet,chance):return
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
  var point:=Vector4(x+rng.randf_range(.04,.96),z+rng.randf_range(.04,.96),size*rng.randf_range(.61,1.1),
   rng.randf()*TAU)
  spots[kind].append(point)

# Keep the open lane clear. A log stays parallel to a straight, unbroken row of trees.
func verge(idx:int,x:int,z:int,wet:bool,roll:float)->bool:
 var span:=plots.get_width()
 if maxi(absi(x),absi(z))>=span/2-2:return false
 var edge:=3 if wet else 1
 for d in [-1,1,-span,span]:
  if shapes[(idx+d)*4]!=edge:continue
  var dx:=signi(d) if absi(d)==1 else 0
  var dz:=signi(d) if dx==0 else 0
  var p:=Vector2(x+.5,z+.5)+Vector2(dx,dz)*(.38 if wet else .025)
  var pos:=Vector4(p.x,p.y,rng.randf_range(.82,1.25),rng.randf()*TAU)
  if wet:
   spots[8].append(pos)
   return true
  var along:=span if dx else 1
  if roll<.036 and shapes[(idx+d-along)*4]==edge and shapes[(idx+d+along)*4]==edge:
   if sheltered.has(Vector2i(x+dz,z+dx)) or sheltered.has(Vector2i(x-dz,z-dx)):continue
   pos.w=(PI*.5 if dx else 0.)+rng.randf_range(-.095,.095)
   pos.z*=1.53
   spots[7].append(pos)
  elif roll<.107:
   spots[6].append(pos)
  else:return false
  return true
 return false

# Scenery past the border: no shadows, no detail levels, no part in the rules.
func fringe(view,field)->void:
 var h:PackedFloat32Array=view.world_h
 var span:int=view.span
 var random:=RandomNumberGenerator.new()
 random.seed=span*31+field.atlas.sky
 var half:=span*.5
 var cells:={}
 for i in 9500:
  if i%512==0:await view.breathe()
  var p:=Vector2(random.randf_range(-1.,1.),random.randf_range(-1.,1.))*(half+74.)
  var size:=random.randf_range(.72,1.25)
  var turn:=random.randf()*TAU
  var out:=maxf(absf(p.x),absf(p.y))-half
  if out<1.2 or sin(p.x*.083+1.3*cos(p.y*.061))+cos(p.y*.077)<-.75:continue
  var edge:=p.clamp(Vector2.ONE*-half,Vector2.ONE*half)
  var y:float=h[int(edge.x+half)+int(edge.y+half)*(span+1)]
  if y<-.05:continue
  var k:=Vector2i(floori(p.x/64.),floori(p.y/64.))
  if not cells.has(k):cells[k]=[]
  cells[k].append(Transform3D(Basis(Vector3.UP,turn).scaled(Vector3.ONE*size),Vector3(p.x,y+out*.025,p.y)))
 for row in cells.values():
  await view.breathe()
  var m:=Batches.instances()
  m.mesh=field.tree_lods[2]
  m.instance_count=row.size()
  for j in row.size():
   m.set_instance_transform(j,row[j])
   m.set_instance_custom_data(j,Color(0.,1.,0.,0.))
  var node:=MultiMeshInstance3D.new()
  node.multimesh=m
  node.material_override=field.pine
  node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  field.add_child(node)

# The drill field lists its trees on disk. Only those inside the playable square can be felled.
func drill_trees(actors,track:bool,trunks:Array)->PackedFloat32Array:
 var rows:=PackedFloat32Array()
 var beyond:=PackedFloat32Array()
 for t in actors.read_json("forest")[1]:
  if t[5]:continue
  var inside:bool=track and absf(t[0])<96. and absf(t[2])<96.
  var record:=PackedFloat32Array([t[0],t[2],t[3],t[4],0.,t[1]])
  if inside:rows.append_array(record)
  else:beyond.append_array(record)
 trunks.resize(rows.size()/6)
 rows.append_array(beyond)
 return rows
