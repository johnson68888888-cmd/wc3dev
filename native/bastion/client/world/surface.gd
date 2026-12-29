# Each map owns its sky, terrain chunks and tree index. The camera and combat draw pools survive a map change.
extends "res://world/terrain.gd"
const Batches=preload("res://world/batches.gd")
func setup(actors,meta)->void:
 atlas=meta
 span=actors.span
 heightmap=actors.visual.height_field
 await build_world(actors,false)
 await actors.breathe(.83)
 await plant_forest(actors)
 await actors.breathe(.85)
 daylight()
 if atlas==null:
  extras.free()
  return
 monuments=preload("res://frontier/scenery.gd").new()
 add_child(monuments)
 await monuments.prepare(actors,atlas)
 await actors.breathe(.97)
 var dressed:Array=actors.rules.maps[atlas.key].layer.get("dress",[])
 if dressed.size():
  var things:=preload("res://frontier/dressing.gd").new()
  add_child(things)
  things.prepare(actors,self,dressed)
 sky=atlas.sky
 env.background_color=HAZE[int(atlas.cold)]
 if sky==3:
  env.volumetric_fog_density=.004
  env.volumetric_fog_albedo=MIST[Look.DAY]
  env.volumetric_fog_length=140.
 elif sky>0:
  env.volumetric_fog_density=.0009
  env.volumetric_fog_albedo=RAIN[Look.DAY]
  shower()
 if actors.rules.maps[atlas.key].map.water!="none":water(actors)

func terrain(actors)->void:
 var grid:=start_grid(actors)
 if atlas==null:
  land=paint(DRILL)
  var splat:=FileAccess.get_file_as_bytes(actors.folder+"splat.bin")
  var weights:=Image.create_from_data(768,768,false,Image.FORMAT_RGBA8,splat)
  land.set_shader_parameter("weights",ImageTexture.create_from_image(weights))
  await bedding(actors,land)
  await add_grid(actors,grid)
  # Ground effects use a null campaign material to recognize the drill mesh.
  land=null
  return
 var bytes:PackedByteArray=actors.sim.landscape()
 var file:String=actors.rules.maps[atlas.key].id
 # A land laid out this session has no files. The core makes the same layers for it.
 var made:=file=="custom"
 var scheme:Dictionary=JSON.parse_string(actors.sim.soil_plan()) if made else {}
 var packed:PackedByteArray=actors.sim.soil_layer(0) if made else FileAccess.get_file_as_bytes(
  actors.folder+file+".soil")
 slopes.set_image(Image.create_from_data(span,span,false,Image.FORMAT_RGBA8,packed))
 cover.set_image(Image.create_from_data(span,span,false,Image.FORMAT_RGBA8,bytes))
 reveal(actors,0)
 land=paint(GROUND)
 await bedding(actors,land)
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
 var realm:Image=Image.create_empty(span,span,false,Image.FORMAT_RG8) if made else Image.create_from_data(span,span,
  false,Image.FORMAT_RG8,FileAccess.get_file_as_bytes(actors.folder+file+".realm"))
 land.set_shader_parameter("realm",ImageTexture.create_from_image(realm))
 land.set_shader_parameter("stone",actors.tex("cliff"))
 land.set_shader_parameter("rough",actors.tex("cliff-relief"))
 add_child(extras)
 await actors.breathe(.76)
 await extras.prepare(self,actors,atlas,packed,bytes)
 await actors.breathe(.8)
 var blocks:Array=scheme.meadow if made else actors.read_json("ground").meadows[file]
 await grass(actors,plot,paths,blocks,actors.sim.soil_layer(2) if made
  else FileAccess.get_file_as_bytes(actors.folder+file+".meadow"))
 await add_grid(actors,grid)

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

var forest_rows:PackedFloat32Array
func forest(actors,track:bool)->void:
 tree_lods=["fir0","fir1","fir2"].map(actors.mesh_for)
 pine=paint(preload("res://world/pine.gdshader"))
 pine.set_shader_parameter("pine",actors.picture("pine"))
 woods=[[tree_lods,pine]]
 if atlas!=null and not atlas.cold:
  var oak:=paint(actors.variant(pine.shader,"oak",func(code):return "#define BROADLEAF\n"+code))
  oak.set_shader_parameter("pine",actors.picture("oak"))
  woods.append([["oak0","oak1","oak2"].map(actors.mesh_for),oak])
 forest_rows=extras.drill_trees(actors,track,trunks) if atlas==null else actors.sim.trees()

func plant_forest(actors)->void:
 var records:=forest_rows
 forest_rows=PackedFloat32Array()
 var drill:bool=atlas==null
 var stride:=6 if drill else 5
 if not drill:
  await extras.fringe(actors,self)
  await dead_wood(actors,records)
 var cells:={}
 for i in range(0,records.size(),stride):
  if not drill and records[i+4]>.5:continue
  var k:=Vector2i(floori(records[i]/24.),floori(records[i+1]/24.))
  if not cells.has(k):cells[k]=[]
  cells[k].append(i)
 for cell in cells:
  await actors.breathe()
  var row:Array=cells[cell]
  var kind:Array=woods[int(woods.size()>1 and hash(cell)%3==0)] # One grove in three is oak.
  var m:=Batches.instances()
  m.mesh=kind[0][1]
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
  group.material_override=kind[1]
  var mid:=Vector2(cell)*24.+Vector2.ONE*12.
  patches.append([mid,group,1,kind[0]])
  add_child(group)

# Bare trees stand in patches of their own: another mesh, another skin, the same index for felling.
func dead_wood(actors,records:PackedFloat32Array)->void:
 var shapes:Dictionary=actors.read_json("ground").models
 for key in shapes:actors.meshes[key]=shapes[key]
 snags=[actors.mesh_for("snag0"),actors.mesh_for("snag1")]
 snag=paint(SNAG)
 var skins:=[]
 for kind in ["alb","nrm"]:
  var key:String="soil-bark-"+kind
  if not layers.has(key):
   var bytes:=FileAccess.get_file_as_bytes(actors.folder+key+".mips")
   var img:=Image.create_from_data(512,512,true,Image.FORMAT_RGBA8,bytes)
   layers[key]=ImageTexture.create_from_image(img)
  skins.append(layers[key])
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
  await actors.breathe()
  var m:=Batches.instances()
  m.mesh=snags[1]
  m.instance_count=row.size()
  for j in row.size():
   var i:int=row[j]
   var at:=Vector2(records[i],records[i+1])
   var t:=Transform3D(Basis(Vector3.UP,records[i+3]).scaled(Vector3.ONE*records[i+2]),Vector3(at.x,
    actors.elevation(at),at.y))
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
  await actors.breathe()
  var count:int=cell[2]
  var m:=Batches.instances()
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
 var m:=Batches.instances(false,false)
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
 for kind in woods:kind[1].set_shader_parameter("seconds",t)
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
