# Each map owns its sky, terrain chunks and tree index. The camera and combat draw pools survive a map change.
extends "res://field.gd"
const GROUND=preload("res://world/soil.gdshader")
const WOOD=preload("res://world/fir.gdshader")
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
var wood:ShaderMaterial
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
 env.background_color=Color("#121923") if atlas.cold else Color("#151817")
 if sky==3:
  env.volumetric_fog_density=.008
  env.volumetric_fog_albedo=Color("#c5cbd0")
  env.volumetric_fog_length=140.
 elif sky>0:
  env.volumetric_fog_density=.0016
  shower()
 if actors.rules.maps[atlas.key].map.water!="none":water(actors)

func terrain(actors)->void:
 if atlas==null:
  super.terrain(actors)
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

func paint(program:Shader)->ShaderMaterial:
 var m:=ShaderMaterial.new()
 m.shader=program
 m.set_shader_parameter("span",float(span))
 m.set_shader_parameter("tundra",atlas.cold)
 m.set_shader_parameter("vision",mask)
 m.set_shader_parameter("tiles",cover)
 m.set_shader_parameter("slopes",slopes)
 m.set_shader_parameter("height_map",heightmap)
 m.set_shader_parameter("rainy",atlas.sky==1)
 return m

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
 for j in d+1:
  for i in w+1:
   var p:=x+i+(j+z)*row
   var k:=i+j*(w+1)
   a[k]=Vector3(x+i-span*.5,h[p],z+j-span*.5)
   var dx:=h[p-1 if i+x>0 else p]-h[p+1 if i+x<span else p]
   var dz:=h[p-row if j+z>0 else p]-h[p+row if j+z<span else p]
   normal[k]=Vector3(dx,2.,dz).normalized()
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

func forest(actors,track:bool)->void:
 if atlas==null:
  super.forest(actors,track)
  return
 actors.meshes["distant"]=actors.read_json("distant")
 var tree:ArrayMesh=actors.mesh_for("distant")
 tree_lods=[actors.mesh_for("fir0"),actors.mesh_for("fir1"),tree]
 pine=paint(preload("res://world/pine.gdshader"))
 pine.set_shader_parameter("pine",actors.picture("pine"))
 wood=paint(WOOD)
 wood.set_shader_parameter("fir",tile(actors,"needles"))
 var records:PackedFloat32Array=actors.sim.trees()
 var cells:={}
 trunks.resize(records.size()/5)
 for i in range(0,records.size(),5):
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
   var origin:=Vector3(x,actors.elevation(Vector2(x,z))-.065,z)
   var t:=Transform3D(basis3,origin)
   m.set_instance_transform(j,t)
   m.set_instance_custom_data(j,Color(records[i+4],scale_factor,0.,0.))
   trunks[i/5]=[m,j,t]
  var group:=MultiMeshInstance3D.new()
  group.multimesh=m
  group.material_override=wood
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
 if atlas==null:return
 var cc:Dictionary=actors.current.sites[0]
 land.set_shader_parameter("keep",Vector2(cc.x,cc.z))
 if tide:tide.set_shader_parameter("seconds",t)
 if rain:
  rain.set_shader_parameter("seconds",t)
  rain.set_shader_parameter("centre",actors.focus)
  rain.set_shader_parameter("reach",clampf(actors.zoom*2.15,36.,190.))
 if wood:wood.set_shader_parameter("seconds",t)
 if pine:pine.set_shader_parameter("seconds",t)
 extras.update(actors,t)
 monuments.animate(t)
 if anchor.distance_squared_to(actors.focus)>4. or prior!=actors.zoom:
  anchor=actors.focus
  prior=actors.zoom
  for entry in patches:
   var delta:float=entry[0].distance_to(anchor)
   var lod:=0 if delta<39. and prior<=35. else (1 if delta<65. and prior<=65. else 2)
   if lod!=entry[2]:
    entry[2]=lod
    entry[1].multimesh.mesh=tree_lods[lod]
    entry[1].material_override=wood if lod==2 else pine
