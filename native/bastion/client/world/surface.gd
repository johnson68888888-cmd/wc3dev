# Each map owns its sky, terrain chunks and tree index. The camera and combat draw pools survive a map change.
extends "res://field.gd"
# A height change between neighbouring corners above this is a rock face. Ramps and shores stay below it.
const FACE:=1.2
const HAZE:=[Color("#39443f"),Color("#7b8895")]
const DRILL=preload("res://world/arena.gdshader")
const GROUND=preload("res://world/soil.gdshader")
const Spire=preload("res://world/spire.gd")
const WAVES=preload("res://world/shore.gdshader")
const SHOWER=preload("res://world/weather.gdshader")
var monuments
var atlas
var mask:=ImageTexture.new()
var cover:=ImageTexture.new()
var slopes:=ImageTexture.new()
var heightmap:ImageTexture
var seen:=-1
var rain:ShaderMaterial
var tide:ShaderMaterial
var land:ShaderMaterial
var span:int
var mesh_tiles:={}
var sky:=0
var patches:=[]
var tree_lods:Array
var pine:ShaderMaterial
var extras:=preload("res://world/understory.gd").new()
var anchor:=Vector2(9999.,9999.)
var prior:=-1.

func setup(actors,meta)->void:
 atlas=meta
 span=actors.span
 heightmap=actors.visual.height_field
 build_world(actors,false)
 if atlas==null:
  extras.free()
  return
 monuments=preload("res://frontier/scenery.gd").new()
 add_child(monuments)
 monuments.prepare(actors,atlas)
 sky=atlas.sky
 env.background_color=HAZE[int(atlas.cold)]
 if sky==3:
  env.volumetric_fog_density=.004
  env.volumetric_fog_albedo=Color("#c5cbd0")
  env.volumetric_fog_length=140.
 elif sky>0:
  env.volumetric_fog_density=.0009
  env.volumetric_fog_albedo=Color("#aeb9c4")
  shower()
 if actors.rules.maps[atlas.key].map.water!="none":water(actors)

func terrain(actors)->void:
 if atlas==null:
  super.terrain(actors)
  get_child(get_child_count()-1).material_override.shader=DRILL
  return
 var bytes:PackedByteArray=actors.sim.landscape()
 var file:String=actors.rules.maps[atlas.key].id
 var packed:=FileAccess.get_file_as_bytes(actors.folder+file+".soil")
 slopes.set_image(Image.create_from_data(span,span,false,Image.FORMAT_RGBA8,packed))
 cover.set_image(Image.create_from_data(span,span,false,Image.FORMAT_RGBA8,bytes))
 reveal(actors,0)
 land=paint(GROUND)
 land.set_shader_parameter("road",tile(actors,"cobble"))
 land.set_shader_parameter("grass",tile(actors,"grass"))
 land.set_shader_parameter("dirt",tile(actors,"dirt"))
 land.set_shader_parameter("stone",actors.tex("cliff"))
 land.set_shader_parameter("bed",actors.tex("seabed"))
 land.set_shader_parameter("rough",actors.tex("cliff-relief"))
 add_child(extras)
 extras.prepare(self,actors,atlas,packed,bytes)
 for z in range(0,span,32):
  for x in range(0,span,32):
   segment(actors.world_h,x,z,mini(32,span-x),mini(32,span-z))
 outskirts(actors.world_h)

func paint(program:Shader)->ShaderMaterial:
 var m:=ShaderMaterial.new()
 m.shader=program
 m.set_shader_parameter("span",float(span))
 if atlas==null:return m
 m.set_shader_parameter("haze",HAZE[int(atlas.cold)])
 m.set_shader_parameter("tundra",atlas.cold)
 m.set_shader_parameter("vision",mask)
 m.set_shader_parameter("tiles",cover)
 m.set_shader_parameter("slopes",slopes)
 m.set_shader_parameter("height_map",heightmap)
 m.set_shader_parameter("rainy",atlas.sky==1)
 return m

# Rock faces wander a little, so a plateau has no ruled edge. Rules, paths and unit heights keep the plain grid.
func wander(x:int,z:int)->Vector2:
 var a:=sin(x*.71+z*.37)+sin(z*1.13-x*.29+2.)
 var b:=sin(z*.67-x*.41+1.)+sin(x*1.21+z*.23+4.)
 return Vector2(a,b)*.13+Vector2(sin(x*12.99+z*78.23),sin(x*39.35+z*11.14))*.07

func segment(h:PackedFloat32Array,x:int,z:int,w:int,d:int)->void:
 var stamp:=Vector2i(w,d)
 var ix:PackedInt32Array
 if mesh_tiles.has(stamp):ix=mesh_tiles[stamp]
 else:
  ix.resize(6*w*d)
  for j in d:
   for i in w:
    var a:=j*(w+1)+i
    var b:=(j*w+i)*6
    ix[b]=a
    ix[b+1]=a+1
    ix[b+2]=a+w+1
    ix[b+3]=a+1
    ix[b+4]=a+w+2
    ix[b+5]=a+w+1
  mesh_tiles[stamp]=ix
 var a:=PackedVector3Array()
 var normal:=PackedVector3Array()
 a.resize((w+1)*(d+1))
 normal.resize(a.size())
 var row:=span+1
 var steep:=false
 for j in d+1:
  for i in w+1:
   var p:=x+i+(j+z)*row
   var k:=i+j*(w+1)
   a[k]=Vector3(x+i-span*.5,h[p],z+j-span*.5)
   var y:=h[p]
   var l:=h[p-1 if i+x>0 else p]
   var r:=h[p+1 if i+x<span else p]
   var u:=h[p-row if j+z>0 else p]
   var b:=h[p+row if j+z<span else p]
   if maxf(maxf(absf(l-y),absf(r-y)),maxf(absf(u-y),absf(b-y)))>FACE:
    steep=true
    # The flat ground beside a face stays lit as flat ground.
    if absf(l-y)>FACE:l=y
    if absf(r-y)>FACE:r=y
    if absf(u-y)>FACE:u=y
    if absf(b-y)>FACE:b=y
    if i+x>0 and i+x<span and j+z>0 and j+z<span:
     var off:=wander(x+i,z+j)
     a[k]+=Vector3(off.x,0.,off.y)
   normal[k]=Vector3(l-r,2.,u-b).normalized()
 if steep:
  # Cut each cell along its more level diagonal. One fixed direction turns every other slanted edge into stairs.
  ix=ix.duplicate()
  for j in d:
   for i in w:
    var k:=j*(w+1)+i
    if absf(a[k].y-a[k+w+2].y)>=absf(a[k+1].y-a[k+w+1].y):continue
    var c:=(j*w+i)*6
    ix[c+2]=k+w+2
    ix[c+3]=k
 var arrays:=[]
 arrays.resize(Mesh.ARRAY_MAX)
 arrays[Mesh.ARRAY_VERTEX]=a
 arrays[Mesh.ARRAY_NORMAL]=normal
 arrays[Mesh.ARRAY_INDEX]=ix
 var shape:=ArrayMesh.new()
 shape.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
 var group:=MeshInstance3D.new()
 group.mesh=shape
 group.material_override=land
 group.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(group)

# Land beyond the border follows the edge heights outward, so the horizon never opens onto an empty backdrop.
func outskirts(h:PackedFloat32Array)->void:
 var rings:=[0.,14.,46.,150.]
 var row:=span+1
 var half:=span*.5
 var a:=PackedVector3Array()
 var normal:=PackedVector3Array()
 var ix:=PackedInt32Array()
 var border:=[]
 for i in span:border.append(Vector2i(i,0))
 for i in span:border.append(Vector2i(span,i))
 for i in span:border.append(Vector2i(span-i,span))
 for i in span:border.append(Vector2i(0,span-i))
 var n:=border.size()
 for k in rings.size():
  for c in border:
   var p:=Vector2(c.x-half,c.y-half)
   var out:=p/half
   var y:float=h[c.x+c.y*row]
   var q:Vector2=p+out*rings[k]
   var rise:float=0. if y<-.05 else rings[k]*.05*(.6+.4*sin(q.x*.07)*cos(q.y*.06))
   a.append(Vector3(q.x,y+rise,q.y))
   normal.append(Vector3.UP)
 for k in rings.size()-1:
  for i in n:
   var j:=(i+1)%n
   ix.append_array([k*n+i,(k+1)*n+i,k*n+j,k*n+j,(k+1)*n+i,(k+1)*n+j])
 var arrays:=[]
 arrays.resize(Mesh.ARRAY_MAX)
 arrays[Mesh.ARRAY_VERTEX]=a
 arrays[Mesh.ARRAY_NORMAL]=normal
 arrays[Mesh.ARRAY_INDEX]=ix
 var shape:=ArrayMesh.new()
 shape.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
 var node:=MeshInstance3D.new()
 node.mesh=shape
 node.material_override=land
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(node)

# Scenery past the border: no shadows, no detail levels, no part in the rules.
func fringe(h:PackedFloat32Array,tree:ArrayMesh)->void:
 var random:=RandomNumberGenerator.new()
 random.seed=span*31+atlas.sky
 var half:=span*.5
 var cells:={}
 for i in 9500:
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
  var m:=MultiMesh.new()
  m.transform_format=MultiMesh.TRANSFORM_3D
  m.use_custom_data=true
  m.mesh=tree
  m.instance_count=row.size()
  for j in row.size():
   m.set_instance_transform(j,row[j])
   m.set_instance_custom_data(j,Color(0.,1.,0.,0.))
  var node:=MultiMeshInstance3D.new()
  node.multimesh=m
  node.material_override=pine
  node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  add_child(node)

# The drill field lists its trees on disk. Only those inside the playable square can be felled.
func drill_trees(actors,track:bool)->PackedFloat32Array:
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

func forest(actors,track:bool)->void:
 var middle:ArrayMesh=actors.mesh_for("fir1")
 var tree:ArrayMesh=Spire.reduce(middle)
 tree_lods=[actors.mesh_for("fir0"),middle,tree]
 pine=paint(preload("res://world/pine.gdshader"))
 pine.set_shader_parameter("pine",actors.picture("pine"))
 var drill:bool=atlas==null
 var stride:=6 if drill else 5
 var records:PackedFloat32Array=drill_trees(actors,track) if drill else actors.sim.trees()
 if not drill:fringe(actors.world_h,tree)
 var cells:={}
 if not drill:trunks.resize(records.size()/5)
 for i in range(0,records.size(),stride):
  var k:=Vector2i(floori(records[i]/24.),floori(records[i+1]/24.))
  if not cells.has(k):cells[k]=[]
  cells[k].append(i)
 for row in cells.values():
  var m:=MultiMesh.new()
  m.transform_format=MultiMesh.TRANSFORM_3D
  m.mesh=tree
  m.use_custom_data=true
  m.instance_count=row.size()
  for j in row.size():
   var i:int=row[j]
   var x:=records[i]
   var z:=records[i+1]
   var scale_factor:=records[i+2]
   var basis3:=Basis(Vector3.UP,records[i+3]).scaled(Vector3.ONE*scale_factor)
   var origin:=Vector3(x,records[i+5] if drill else actors.elevation(Vector2(x,z))-.065,z)
   var t:=Transform3D(basis3,origin)
   m.set_instance_transform(j,t)
   m.set_instance_custom_data(j,Color(records[i+4],scale_factor,0.,0.))
   if i/stride<trunks.size():trunks[i/stride]=[m,j,t]
  var group:=MultiMeshInstance3D.new()
  group.multimesh=m
  group.material_override=pine
  var first:int=row[0]
  var mid:=Vector2(floorf(records[first]/24.),floorf(records[first+1]/24.))*24.+Vector2.ONE*12.
  patches.append([mid,group,2])
  add_child(group)

func reveal(actors,version:int)->void:
 if atlas==null or seen==version:return
 seen=version
 var bytes:PackedByteArray=actors.sim.fog()
 if bytes.is_empty():bytes=PackedByteArray([255])
 var n:=roundi(sqrt(bytes.size()))
 var img:=Image.create_from_data(n,n,false,Image.FORMAT_R8,bytes)
 if mask.get_width()==n:mask.update(img)
 else:mask.set_image(img)

func water(actors)->void:
 var plane:=PlaneMesh.new()
 plane.size=Vector2.ONE*(span+230)
 var surface:=MeshInstance3D.new()
 surface.mesh=plane
 surface.position.y=.012
 tide=paint(WAVES)
 tide.set_shader_parameter("bed",actors.tex("seabed"))
 surface.material_override=tide
 surface.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(surface)

func shower()->void:
 var m:=MultiMesh.new()
 m.transform_format=MultiMesh.TRANSFORM_3D
 m.mesh=QuadMesh.new()
 m.instance_count=2900 if sky==1 else 2300
 m.custom_aabb=AABB(Vector3(-300,-10,-300),Vector3(600,80,600))
 var showers:=MultiMeshInstance3D.new()
 showers.multimesh=m
 rain=paint(SHOWER)
 showers.material_override=rain
 showers.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(showers)

func flow(actors,t:float)->void:
 if atlas!=null:
  var cc:Array=actors.current.home
  land.set_shader_parameter("keep",Vector2(cc[0],cc[1]))
 if tide:tide.set_shader_parameter("seconds",t)
 if rain:
  rain.set_shader_parameter("seconds",t)
  rain.set_shader_parameter("centre",actors.focus)
  rain.set_shader_parameter("reach",clampf(actors.zoom*2.15,36.,190.))
 if pine:pine.set_shader_parameter("seconds",t)
 if atlas!=null:
  extras.update(actors,t)
  monuments.animate(t)
 # The veil is as thick from high above as from close by, so a blizzard never hides the map.
 if sky==3 and prior!=actors.zoom:env.volumetric_fog_density=minf(.007,.2/actors.zoom)
 if anchor.distance_squared_to(actors.focus)>4. or prior!=actors.zoom:
  anchor=actors.focus
  prior=actors.zoom
  for entry in patches:
   var delta:float=entry[0].distance_to(anchor)
   var lod:=0 if delta<39. and prior<=35. else (1 if delta<96. and prior<=86. else 2)
   if lod!=entry[2]:
    entry[2]=lod
    entry[1].multimesh.mesh=tree_lods[lod]
