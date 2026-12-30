# Cache shared unit skins and all camera levels of the regular army before releasing input.
extends "res://world/atlas.gd"
const LEVELS=["","-mass","-horizon"]
var images:=Assets.new()
var tiles:={}
var squads:={}
var prepared:={}
var surfaces:={}
var roster:=[]
var rules:Dictionary
var worker_reads:=0
var first_wave:={}
var opening_army:={}

func picture(key:String)->Texture2D:
 key=aliases.get(key,key)
 if not surfaces.has(key):
  images.require(self,key)
 return surfaces[key]

func store_image(key:String,image:Image)->void:
 texture_bytes+=image.get_data_size()
 surfaces[key]=ImageTexture.create_from_image(image)

func prefetch(keys:Array)->void:
 for name_key in keys:images.request(self,aliases.get(name_key,name_key))
 for name_key in keys:images.require(self,aliases.get(name_key,name_key))

func tex(key:String)->Texture2D:
 if not tiles.has(key):images.tile(self,key)
 return tiles[key]

func mod_image(host,key:String)->Texture2D:
 if not surfaces.has(key):
  var image:=Image.new()
  var bytes:PackedByteArray=host.sim.picture(key)
  if image.load_png_from_buffer(bytes)!=OK:return null
  image.generate_mipmaps()
  store_image(key,image)
 return surfaces[key]

func prepare_army(host)->void:
 prepare_atlas()
 images.folder=folder
 if not host.get_parent().lab:
  opening_army[host.Ids.unit("ranger-unit")]=true
  for key in ["walker-a","walker-b","runner","fatty"]:first_wave[host.Ids.unit(key)]=true
  for plan in rules.plans.values():
   if plan.number==1:first_wave[host.Ids.troops[plan.unit]]=true
 await shaders_first(host.get_parent())
 if not host.get_parent().lab:await images.gather(self)
 for k in rules.units.size():
  var u:Dictionary=rules.units[k]
  var variants:=[]
  for suffix in LEVELS:
   var name_key:String=u.get("model",u.key)
   if meshes.has(name_key+suffix):name_key+=suffix
   var parts:Array=[name_key]+u.gear
   if u.role=="hammer-guard":parts=[name_key,"hammer"+suffix]
   var batch_ids:Array=parts.map(func(part):return u.uid+"|"+part)
   if suffix!="" and name_key!=variants[0][0].get_slice("|",1):
    for i in range(1,batch_ids.size()):
     if batch_ids[i]==variants[0][i]:batch_ids[i]+="|"+suffix
   variants.append(batch_ids)
   if u.warm or opening_army.has(k) or first_wave.has(k) or not host.get_parent().lab and k in host.Ids.heroes:
    for part in batch_ids:
     ensure_part(host,k,part)
     await host.breathe()
  if variants[0]!=variants[1]:variants.append(variants[1].map(func(id):return id+"|shade"))
  if variants.size()==4 and meshes[variants[0][0].get_slice("|",1)].has("ranks"):
   variants.append([variants[0][0]+"|ranks"])
  roster.append(variants)
  await host.breathe()

func shaders_first(game)->void:
 var ahead:=preload("res://world/ahead.gd")
 if not game.lab:ahead.compile(rewritten(),not game.behind)
 while game.behind and not ahead.compiled():await get("turned")

# The mass mesh casts once for both foreground bands.
func unshadowed(k:int,id:String)->bool:
 return roster[k].size()>=4 and (id in roster[k][0] or id.ends_with("|ranks"))

# Only the free projectile is visible between release and catch. The arm keeps its complete motion.
func thrown(code:String,flights:Array)->String:
 var tests:=PackedStringArray()
 for span in flights:tests.append("(key>=%.7f&&key<%.7f)"%[span[0],span[1]])
 var start:="move_between_steps(MODEL_MATRIX,INSTANCE_CUSTOM.yz,VERTEX,NORMAL);"
 return rewrite(code,start,start+"\n if("+"||".join(tests)+")VERTEX=vec3(0.);")

func ensure_part(host,k:int,batch_id:String)->void:
 if squads.has(batch_id):return
 if prepared.has(batch_id):
  squads[batch_id]=prepared[batch_id]
  return
 var part:=batch_id.get_slice("|",1)
 var d:Dictionary=rules.units[k]
 var whole:=base_of(part)
 var own:bool=meshes[whole].get("skin",{}).has("relief")
 var color:=Vector3.ONE if own else Vector3(.84,.9,1.) if d.tone=="steel" else Vector3(1.,1.05,.91)
 var ranked:=batch_id.ends_with("|ranks")
 var ink:=material_for(part,false,color,ranked)
 ink.shader=variant(ink.shader,"march",march)
 ink.set_shader_parameter("portrait_rows",int(tracks.get(part,meshes[part]).rows))
 if meshes[part].get("loose",false):ink.set_shader_parameter("loose",true)
 if meshes[part].has("flights"):ink.shader=variant(ink.shader,part,thrown.bind(meshes[part].flights))
 if meshes[part].get("palette",false):ink.shader=variant(ink.shader,"palette",dyed)
 dress(ink,whole)
 if part.ends_with("-horizon") or part.ends_with("-mass"):ink.shader=variant(ink.shader,"horizon",horizon)
 if d.has("texture"):ink.set_shader_parameter("paint",mod_image(host,d.texture))
 squads[batch_id]=host.batch(mesh_for(part,ranked),ink,true)
 squads[batch_id].visible=false
