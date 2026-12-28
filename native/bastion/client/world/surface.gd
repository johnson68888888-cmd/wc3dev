# Each map owns its sky, terrain chunks and tree index. The camera and combat draw pools survive a map change.
extends "res://field.gd"
# A height change between neighbouring corners above this is a rock face. Ramps and shores stay below it.
const FACE:=1.2
const HAZE:=[Color("#39443f"),Color("#7b8895")]
const DRILL=preload("res://world/arena.gdshader")
const GROUND=preload("res://world/soil.gdshader")
const SKY=preload("res://world/sky.gdshader")
const SNAG=preload("res://world/snag.gdshader")
# Layers never change between maps, so they are read once.
static var layers:={}
var dome:=ShaderMaterial.new()
var fill:=DirectionalLight3D.new()
var snag:ShaderMaterial
var snags:Array
var swards:=[]
var meadow:ShaderMaterial
const WAVES=preload("res://world/shore.gdshader")
const Prefs=preload("res://ui/prefs.gd")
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
 daylight()
 if atlas==null:
  extras.free()
  return
 monuments=preload("res://frontier/scenery.gd").new()
 add_child(monuments)
 monuments.prepare(actors,atlas)
 var dressed:Array=actors.rules.maps[atlas.key].layer.get("dress",[])
 if dressed.size():
  var things:=preload("res://frontier/dressing.gd").new()
  add_child(things)
  things.prepare(actors,self,dressed)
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

# One light set for every map: the web version's sun, sky, warm fill and film curve.
func daylight()->void:
 env.tonemap_exposure=1.157
 env.tonemap_white=16.
 env.adjustment_enabled=true
 env.adjustment_saturation=1.03
 dome.shader=SKY
 var sky_light:=Sky.new()
 sky_light.sky_material=dome
 sky_light.process_mode=Sky.PROCESS_MODE_REALTIME
 sky_light.radiance_size=Sky.RADIANCE_SIZE_256
 env.sky=sky_light
 env.ambient_light_source=Environment.AMBIENT_SOURCE_SKY
 env.ambient_light_energy=1.
 env.reflected_light_source=Environment.REFLECTION_SOURCE_SKY
 fill.light_color=Color(1.,.62,.38).linear_to_srgb()
 fill.shadow_enabled=false
 fill.sky_mode=DirectionalLight3D.SKY_MODE_LIGHT_ONLY
 fill.basis=Basis.looking_at(-Vector3(30.,25.,40.).normalized())
 add_child(fill)
 light(.32,0.)

# day: 0 at dawn, 1 at dusk. night: how far the dark has come.
func light(day:float,night:float,dome_too:=true)->void:
 var climb:=lerpf(.36,1.1,sin(PI*day))
 var turn:=-2.2+(day-.5)*1.6
 var way:=Vector3(cos(climb)*cos(turn),sin(climb),cos(climb)*sin(turn))
 way=way.lerp(Vector3(-.45,.62,-.62),night).normalized()
 sun.basis=Basis.looking_at(-way)
 var tone:=Color(1.,.9,.76).lerp(Color(.66,.76,1.),night)
 sun.light_color=tone.linear_to_srgb()
 sun.light_energy=lerpf(1.19,.5,night)
 fill.light_energy=lerpf(.143,.09,night)
 # The sky is filtered again whenever it changes, so it follows in small steps.
 if not dome_too:return
 var above:=Vector3(.52,.55,.6).lerp(Vector3(.34,.42,.6),night)*lerpf(.577,.36,night)
 var below:=Vector3(.12,.1,.07).lerp(Vector3(.08,.06,.04),night)*lerpf(.577,.36,night)
 dome.set_shader_parameter("above",above)
 dome.set_shader_parameter("below",below)
 dome.set_shader_parameter("sun_way",way)
 dome.set_shader_parameter("sun_glow",Vector3(tone.r,tone.g,tone.b)*lerpf(1.1,.4,night))

static func layer_array(folder:String,file:String,size:int)->Texture2DArray:
 if layers.has(file):return layers[file]
 var bytes:=FileAccess.get_file_as_bytes(folder+file+".mips")
 var chain:=0
 var n:=size
 while n>0:
  chain+=n*n*4
  n/=2
 var images:Array[Image]=[]
 for at in range(0,bytes.size(),chain):
  images.append(Image.create_from_data(size,size,true,Image.FORMAT_RGBA8,bytes.slice(at,at+chain)))
 var stack:=Texture2DArray.new()
 stack.create_from_images(images)
 layers[file]=stack
 return stack

func bedding(actors,m:ShaderMaterial)->void:
 for kind in ["alb","nrm"]:
  m.set_shader_parameter("fine_"+kind,layer_array(actors.folder,"soil-fine-"+kind,1024))
  m.set_shader_parameter("coarse_"+kind,layer_array(actors.folder,"soil-coarse-"+kind,512))

func terrain(actors)->void:
 if atlas==null:
  super.terrain(actors)
  var field_ink:ShaderMaterial=get_child(get_child_count()-1).material_override
  field_ink.shader=DRILL
  bedding(actors,field_ink)
  return
 var bytes:PackedByteArray=actors.sim.landscape()
 var file:String=actors.rules.maps[atlas.key].id
 # A land laid out this session has no files. The core makes the same layers for it.
 var made:=file=="custom"
 var scheme:Dictionary=JSON.parse_string(actors.sim.soil_plan()) if made else {}
 var packed:PackedByteArray=actors.sim.soil_layer(0) if made else FileAccess.get_file_as_bytes(actors.folder+file+".soil")
 slopes.set_image(Image.create_from_data(span,span,false,Image.FORMAT_RGBA8,packed))
 cover.set_image(Image.create_from_data(span,span,false,Image.FORMAT_RGBA8,bytes))
 reveal(actors,0)
 land=paint(GROUND)
 bedding(actors,land)
 var plot:Array
 var paths:Texture2D
 if made:
  plot=scheme.paths
  var ink:=Image.create_from_data(1024,1024,false,Image.FORMAT_RGBA8,actors.sim.soil_layer(1))
  ink.generate_mipmaps()
  paths=ImageTexture.create_from_image(ink)
 else:
  plot=actors.read_json("ground").paths[file]
  paths=actors.picture(file+"-paths")
 land.set_shader_parameter("paths",paths)
 land.set_shader_parameter("paths_width",plot[0])
 land.set_shader_parameter("plaza",Vector2(plot[1],plot[2]))
 var realm:Image=Image.create_empty(span,span,false,Image.FORMAT_RG8) if made else Image.create_from_data(span,span,false,Image.FORMAT_RG8,FileAccess.get_file_as_bytes(actors.folder+file+".realm"))
 land.set_shader_parameter("realm",ImageTexture.create_from_image(realm))
 land.set_shader_parameter("stone",actors.tex("cliff"))
 land.set_shader_parameter("rough",actors.tex("cliff-relief"))
 add_child(extras)
 extras.prepare(self,actors,atlas,packed,bytes)
 grass(actors,plot,paths,scheme.meadow if made else actors.read_json("ground").meadows[file],actors.sim.soil_layer(2) if made else FileAccess.get_file_as_bytes(actors.folder+file+".meadow"))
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
 # Only rock faces are tall enough to throw a shadow worth drawing.
 if not steep:group.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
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
 tree_lods=[actors.mesh_for("fir0"),middle,actors.mesh_for("fir2")]
 pine=paint(preload("res://world/pine.gdshader"))
 pine.set_shader_parameter("pine",actors.picture("pine"))
 var drill:bool=atlas==null
 var stride:=6 if drill else 5
 var records:PackedFloat32Array=drill_trees(actors,track) if drill else actors.sim.trees()
 if not drill:
  fringe(actors.world_h,tree_lods[2])
  dead_wood(actors,records)
 var cells:={}
 if not drill:trunks.resize(records.size()/5)
 for i in range(0,records.size(),stride):
  if not drill and records[i+4]>.5:continue
  var k:=Vector2i(floori(records[i]/24.),floori(records[i+1]/24.))
  if not cells.has(k):cells[k]=[]
  cells[k].append(i)
 for row in cells.values():
  var m:=MultiMesh.new()
  m.transform_format=MultiMesh.TRANSFORM_3D
  m.mesh=middle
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
  patches.append([mid,group,1,tree_lods])
  add_child(group)

# Bare trees stand in patches of their own: another mesh, another skin, the same index for felling.
func dead_wood(actors,records:PackedFloat32Array)->void:
 var shapes:Dictionary=actors.read_json("ground").models
 for key in shapes:actors.meshes[key]=shapes[key]
 snags=[actors.mesh_for("snag0"),actors.mesh_for("snag1")]
 snag=paint(SNAG)
 var skins:=[]
 for kind in ["alb","nrm"]:
  var img:Image=layer_array(actors.folder,"soil-bark-"+kind,512).get_layer_data(0)
  skins.append(ImageTexture.create_from_image(img))
 snag.set_shader_parameter("bark",skins[0])
 snag.set_shader_parameter("grooves",skins[1])
 trunks.resize(records.size()/5)
 var cells:={}
 for i in range(0,records.size(),5):
  if records[i+4]<.5:continue
  var k:=Vector2i(floori(records[i]/48.),floori(records[i+1]/48.))
  if not cells.has(k):cells[k]=[]
  cells[k].append(i)
 for k in cells:
  var row:Array=cells[k]
  var m:=MultiMesh.new()
  m.transform_format=MultiMesh.TRANSFORM_3D
  m.mesh=snags[1]
  m.use_custom_data=true
  m.instance_count=row.size()
  for j in row.size():
   var i:int=row[j]
   var at:=Vector2(records[i],records[i+1])
   var t:=Transform3D(Basis(Vector3.UP,records[i+3]).scaled(Vector3.ONE*records[i+2]),Vector3(at.x,actors.elevation(at),at.y))
   m.set_instance_transform(j,t)
   m.set_instance_custom_data(j,Color(1.,records[i+2],0.,0.))
   trunks[i/5]=[m,j,t]
  var group:=MultiMeshInstance3D.new()
  group.multimesh=m
  group.material_override=snag
  patches.append([Vector2(k)*48.+Vector2.ONE*24.,group,1,snags])
  add_child(group)

# The meadow arrives as finished draw rows, one block per 32 m cell.
func grass(actors,plot:Array,paths:Texture2D,blocks:Array,tufts:PackedByteArray)->void:
 var info:Dictionary=actors.read_json("ground")
 for key in info.models:actors.meshes[key]=info.models[key]
 meadow=paint(preload("res://world/blades.gdshader"))
 meadow.set_shader_parameter("sheet",actors.tex("blades"))
 meadow.set_shader_parameter("paths",paths)
 meadow.set_shader_parameter("paths_width",plot[0])
 meadow.set_shader_parameter("plaza",Vector2(plot[1],plot[2]))
 meadow.set_shader_parameter("built",extras.built)
 var shapes:=[actors.mesh_for("turf0"),actors.mesh_for("turf1"),actors.mesh_for("turf2")]
 var rows:=tufts.to_float32_array()
 var at:=0
 for cell in blocks:
  var count:int=cell[2]
  var m:=MultiMesh.new()
  m.transform_format=MultiMesh.TRANSFORM_3D
  m.use_custom_data=true
  m.mesh=shapes[1]
  m.instance_count=count
  m.buffer=rows.slice(at,at+count*16)
  at+=count*16
  var node:=MultiMeshInstance3D.new()
  node.multimesh=m
  node.material_override=meadow
  node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  add_child(node)
  swards.append([Vector2(cell[0],cell[1])*32.+Vector2.ONE*16.,node,shapes,count])

func trim()->void:
 for s in swards:
  var far:=Vector2(maxf(0.,s[0].distance_to(anchor)-14.),prior).length()
  var m:MultiMesh=s[1].multimesh
  m.mesh=s[2][0 if far<24. else (1 if far<58. else 2)]
  s[1].visible=far<170.
  m.visible_instance_count=int(s[3]*(1. if far<58. else (.6 if far<100. else .3))*Prefs.STEPS[Prefs.step].grass)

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

var showers:MultiMeshInstance3D
# The player's share of rain, snow and grass.
func thin()->void:
 if showers:showers.multimesh.visible_instance_count=int(showers.multimesh.instance_count*Prefs.of("weather"))
 if atlas!=null:trim()

func shower()->void:
 var m:=MultiMesh.new()
 m.transform_format=MultiMesh.TRANSFORM_3D
 m.mesh=QuadMesh.new()
 m.instance_count=2900 if sky==1 else 2300
 m.custom_aabb=AABB(Vector3(-300,-10,-300),Vector3(600,80,600))
 showers=MultiMeshInstance3D.new()
 showers.multimesh=m
 rain=paint(SHOWER)
 showers.material_override=rain
 showers.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(showers)

func flow(actors,t:float)->void:
 if atlas!=null:
  var cc:Array=actors.current.home
  land.set_shader_parameter("keep",Vector2(cc[0],cc[1]))
  meadow.set_shader_parameter("keep",Vector2(cc[0],cc[1]))
  meadow.set_shader_parameter("seconds",t)
 if tide:tide.set_shader_parameter("seconds",t)
 if rain:
  rain.set_shader_parameter("seconds",t)
  rain.set_shader_parameter("centre",actors.focus)
  rain.set_shader_parameter("reach",clampf(actors.zoom*1.76,36.,190.))
 if pine:pine.set_shader_parameter("seconds",t)
 if land:land.set_shader_parameter("seconds",t)
 if atlas!=null:
  extras.update(actors,t)
  monuments.animate(t)
 # The veil is as thick from high above as from close by, so a blizzard never hides the map.
 if sky==3 and prior!=actors.zoom:env.volumetric_fog_density=minf(.007,.245/actors.zoom)
 if anchor.distance_squared_to(actors.focus)>4. or prior!=actors.zoom:
  anchor=actors.focus
  prior=actors.zoom
  trim()
  for entry in patches:
   var delta:float=entry[0].distance_to(anchor)
   var eye:=Vector2(maxf(0.,delta-12.)*.8,prior).length()
   var lod:=mini(0 if eye<62. else (1 if eye<92. else 2),entry[3].size()-1)
   if lod!=entry[2]:
    entry[2]=lod
    entry[1].multimesh.mesh=entry[3][lod]
