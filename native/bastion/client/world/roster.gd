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

# Start the large PNGs alongside the opening army. They would otherwise serialize the effect banks.
func effects()->Array:
 var keys:=["tide-whale","starClaw","shedPlate","bloodBat","rosePetal","bloodLance","wild-scree","tide-spear"]
 for row in preload("res://deeds/relics.gd").RELICS:
  if row.size()>1:keys.append_array([row[0],row[0]+"-normal"])
 return keys

func prepare_army(host)->void:
 preload("res://world/ahead.gd").begin()
 prepare_atlas()
 images.folder=folder
 if not host.get_parent().lab:
  for key in effects():images.request(self,aliases.get(key,key))
  opening_army[host.Ids.unit("ranger-unit")]=true
  for key in ["walker-a","walker-b","runner","fatty"]:first_wave[host.Ids.unit(key)]=true
  for plan in rules.plans.values():
   if plan.number==1:first_wave[host.Ids.troops[plan.unit]]=true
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
  roster.append(variants)
  await host.breathe()

func dyed(code:String)->String:
 var src:=rewrite(code,"varying float hit;","varying vec3 dye;\nvarying float hit;")
 src=rewrite(src,"void vertex(){","void vertex(){\n dye=textureLod(paint,UV,0.).rgb;")
 return rewrite(src,"texture(paint,UV).rgb","dye")

func march(code:String)->String:
 # Slots 0..19 are forward strides. A fast stride can reach 64 sixteenths without reversing.
 code=rewrite(code,"if(pace>=64.)","if(pace>=64.&&INSTANCE_CUSTOM.x>=20.)")
 var include:='#include "res://deeds/frames.gdshaderinc"'
 var flag:="uniform bool single=false;"
 code=rewrite(code,flag,"")
 code=rewrite(code,include,flag+"\n"+preload("res://deeds/frames.gdshaderinc").code)
 # A copied portrait material must follow the current sampler even after eviction.
 code=rewrite(code,"uniform int rows;","uniform int rows;\nuniform int portrait_rows;")
 return rewrite(code,"slot*rows","slot*(single?(textureSize(poses,0).y>portrait_rows?portrait_rows:0):rows)")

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
 var ink:=material_for(part,false,color)
 ink.shader=variant(ink.shader,"march",march)
 ink.set_shader_parameter("portrait_rows",int(tracks.get(part,meshes[part]).rows))
 if meshes[part].get("loose",false):ink.set_shader_parameter("loose",true)
 if meshes[part].get("palette",false):ink.shader=variant(ink.shader,"palette",dyed)
 dress(ink,whole)
 if d.has("texture"):ink.set_shader_parameter("paint",mod_image(host,d.texture))
 squads[batch_id]=host.batch(mesh_for(part),ink,true)
 squads[batch_id].visible=false
