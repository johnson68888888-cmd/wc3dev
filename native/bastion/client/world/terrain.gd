# Build terrain tiles, their borders and surface materials.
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
var sky:=0
var patches:=[]
var tree_lods:Array
var pine:ShaderMaterial
var extras:=preload("res://world/understory.gd").new()
var anchor:=Vector2(9999.,9999.)
var prior:=-1.

# Linear light by day and by night.
enum Look {DAY,NIGHT}
const MOON:=Vector3(-.55,.72,-.46)
const TONE:=[Color(1.,.9,.76),Color(.43,.69,1.)]
const POWER:=[1.19,.76]
const FILL:=[.143,.074]
const SKY_GAIN:=[.577,.44]
const ZENITH:=[Vector3(.52,.55,.6),Vector3(.25,.44,.78)]
const BOUNCE:=[Vector3(.12,.1,.07),Vector3(.08,.10,.15)]
const HALO:=[1.1,.38]
const FOCUS:=[24.,18.]
const EDGE:=[0.,.035]
const GLOW:=Vector2(.5,.62)
const MIST:=[Color("#c5cbd0"),Color("#a3bfdf")]
const RAIN:=[Color("#aeb9c4"),Color("#94afd1")]
var moon_tone:=Vector3.ZERO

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
 way=way.lerp(MOON,night).normalized()
 sun.basis=Basis.looking_at(-way)
 var tone:=TONE[Look.DAY].lerp(TONE[Look.NIGHT],night)
 sun.light_color=tone.linear_to_srgb()
 sun.light_energy=lerpf(POWER[Look.DAY],POWER[Look.NIGHT],night)
 fill.light_energy=lerpf(FILL[Look.DAY],FILL[Look.NIGHT],night)
 # The sky is filtered again whenever it changes, so it follows in small steps.
 if not dome_too:return
 var rgb:=Vector3(tone.r,tone.g,tone.b)
 moon_tone=rgb*lerpf(EDGE[Look.DAY],EDGE[Look.NIGHT],night*night)
 RenderingServer.global_shader_parameter_set(&"moon_direction",way)
 RenderingServer.global_shader_parameter_set(&"moon_tone",moon_tone)
 env.glow_intensity=lerpf(GLOW.x,GLOW.y,night)
 if sky==3:env.volumetric_fog_albedo=MIST[Look.DAY].lerp(MIST[Look.NIGHT],night)
 elif sky>0:env.volumetric_fog_albedo=RAIN[Look.DAY].lerp(RAIN[Look.NIGHT],night)
 var energy:=lerpf(SKY_GAIN[Look.DAY],SKY_GAIN[Look.NIGHT],night)
 dome.set_shader_parameter("above",ZENITH[Look.DAY].lerp(ZENITH[Look.NIGHT],night)*energy)
 dome.set_shader_parameter("below",BOUNCE[Look.DAY].lerp(BOUNCE[Look.NIGHT],night)*energy)
 dome.set_shader_parameter("sun_way",way)
 dome.set_shader_parameter("sun_focus",lerpf(FOCUS[Look.DAY],FOCUS[Look.NIGHT],night))
 dome.set_shader_parameter("sun_glow",rgb*lerpf(HALO[Look.DAY],HALO[Look.NIGHT],night))

const STACKS={"fine_alb":1024,"fine_nrm":1024,"coarse_alb":512,"coarse_nrm":512}

class Stack extends "res://ui/pictures.gd".Picture:
 var images:Array[Image]

 func decode()->void:
  var bytes:=FileAccess.get_file_as_bytes(source+"soil-"+key.replace("_","-")+".mips")
  var size:int=STACKS[key]
  var chain:=0
  var n:=size
  while n>0:
   chain+=n*n*4
   n/=2
  for at in range(0,bytes.size(),chain):
   images.append(Image.create_from_data(size,size,true,Image.FORMAT_RGBA8,bytes.slice(at,at+chain)))

 func upload()->void:
  var stack:=Texture2DArray.new()
  stack.create_from_images(images)
  target[key]=stack

static func prefetch_ground(reader,folder:String,view)->void:
 for key in ["cliff","stamps","cliff-relief","blades","seabed"]:reader.request(folder,key,view.tiles)
 for key in STACKS:
  if not layers.has(key):reader.enqueue(Stack.new(),folder,key,layers)

func bedding(actors,m:ShaderMaterial)->void:
 for key in STACKS:
  if not layers.has(key):
   var stack:=Stack.new()
   stack.key=key
   stack.source=actors.folder
   stack.target=layers
   stack.decode()
   stack.upload()
  m.set_shader_parameter(key,layers[key])
  await actors.breathe()

const SIDE=32
var job:=-1

class Tile:
 var pos:Vector2i
 var ix:PackedInt32Array
 var a:PackedVector3Array
 var normal:PackedVector3Array
 var steep:bool

class Grid:
 var span:int
 var h:PackedFloat32Array
 var drill:bool
 var tiles:Array[Tile]=[]

 # Rock faces wander a little, so a plateau has no ruled edge. Rules, paths and unit heights keep the plain grid.
 func wander(x:int,z:int)->Vector2:
  var a:=sin(x*.71+z*.37)+sin(z*1.13-x*.29+2.)
  var b:=sin(z*.67-x*.41+1.)+sin(x*1.21+z*.23+4.)
  return Vector2(a,b)*.13+Vector2(sin(x*12.99+z*78.23),sin(x*39.35+z*11.14))*.07

 static func indices(w:int,d:int)->PackedInt32Array:
  var ix:=PackedInt32Array()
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
  return ix

 func drill_field(tile:Tile)->void:
  var row:=span+1
  tile.ix=indices(span,span)
  var a:=PackedVector3Array()
  var normal:=PackedVector3Array()
  a.resize(h.size())
  normal.resize(h.size())
  var last:=h.size()-1
  for p in h.size():
   a[p]=Vector3(p%row-span/2,h[p],p/row-span/2)
   normal[p]=Vector3(h[maxi(0,p-1)]-h[mini(p+1,last)],2.,h[maxi(0,p-row)]-h[mini(p+row,last)]).normalized()
  tile.a=a
  tile.normal=normal

 func segment(index:int)->void:
  var tile:Tile=tiles[index]
  if drill:
   drill_field(tile)
   return
  var x:=tile.pos.x
  var z:=tile.pos.y
  var w:=mini(SIDE,span-x)
  var d:=mini(SIDE,span-z)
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
   var ix:=tile.ix.duplicate()
   for j in d:
    for i in w:
     var k:=j*(w+1)+i
     if absf(a[k].y-a[k+w+2].y)>=absf(a[k+1].y-a[k+w+1].y):continue
     var c:=(j*w+i)*6
     ix[c+2]=k+w+2
     ix[c+3]=k
   tile.ix=ix
  tile.steep=steep
  tile.a=a
  tile.normal=normal

func start_grid(actors)->Grid:
 var grid:=Grid.new()
 grid.h=actors.world_h
 grid.span=actors.height_side
 grid.drill=atlas==null
 var mesh_tiles:={}
 var step:=grid.span if grid.drill else SIDE
 for z in range(0,grid.span,step):
  for x in range(0,grid.span,step):
   var tile:=Tile.new()
   tile.pos=Vector2i(x,z)
   if not grid.drill:
    var size:=Vector2i(mini(SIDE,span-x),mini(SIDE,span-z))
    if not mesh_tiles.has(size):mesh_tiles[size]=Grid.indices(size.x,size.y)
    tile.ix=mesh_tiles[size]
   grid.tiles.append(tile)
 job=WorkerThreadPool.add_group_task(grid.segment,grid.tiles.size(),4)
 return grid

func add_grid(actors,grid:Grid)->void:
 while not WorkerThreadPool.is_group_task_completed(job) and actors.get_parent().mode=="loading" \
   and not actors.get_parent().lab:
  await get_tree().process_frame
 finish_grid()
 for tile in grid.tiles:
  tile_mesh(tile.a,tile.normal,tile.ix,tile.steep)
  await actors.breathe()
 if not grid.drill:outskirts(actors.world_h)

func finish_grid()->void:
 if job>=0:WorkerThreadPool.wait_for_group_task_completion(job)
 job=-1

func _exit_tree()->void:finish_grid()

func tile_mesh(a:PackedVector3Array,normal:PackedVector3Array,ix:PackedInt32Array,steep:bool)->void:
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
 tile_mesh(a,normal,ix,false)
