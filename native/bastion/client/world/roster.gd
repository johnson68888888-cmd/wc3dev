# Cache shared unit skins and all camera levels of the regular army before releasing input.
extends "res://world/atlas.gd"
const LEVELS=["","-mass","-horizon"]
var squads:={}
var pieces:={}
var surfaces:={}
var roster:=[]
var rules:Dictionary

func picture(key:String)->Texture2D:
 key=aliases.get(key,key)
 if not surfaces.has(key):surfaces[key]=super.picture(key)
 return surfaces[key]

# Decode many pictures at once on the worker pool. The textures themselves are made here, on the main thread.
func prefetch(keys:Array)->void:
 var missing:={}
 for name_key in keys:
  var key:String=aliases.get(name_key,name_key)
  if not surfaces.has(key):missing[key]=true
 var wanted:=missing.keys()
 var images:=[]
 images.resize(wanted.size())
 if wanted.is_empty():return
 var job:=WorkerThreadPool.add_group_task(func(i:int):
  images[i]=unpack(folder+wanted[i]),wanted.size(),-1,true)
 WorkerThreadPool.wait_for_group_task_completion(job)
 for i in wanted.size():surfaces[wanted[i]]=ImageTexture.create_from_image(images[i])

func tex(key:String)->Texture2D:
 var img:=Image.load_from_file(folder+key+".webp")
 img.generate_mipmaps()
 return ImageTexture.create_from_image(img)

func mod_image(host,key:String)->Texture2D:
 if not surfaces.has(key):
  var image:=Image.new()
  var bytes:PackedByteArray=host.sim.picture(key)
  if image.load_png_from_buffer(bytes)!=OK:return null
  image.generate_mipmaps()
  surfaces[key]=ImageTexture.create_from_image(image)
 return surfaces[key]

func prepare_army(host)->void:
 prepare_atlas()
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
   if u.warm:
    for part in batch_ids:ensure_part(host,k,part)
  if variants[0]!=variants[1]:variants.append(variants[1].map(func(id):return id+"|shade"))
  roster.append(variants)
  await host.breathe()

func dyed(code:String)->String:
 var src:=code.replace("varying float hit;","varying vec3 dye;\nvarying float hit;")
 src=src.replace("void vertex(){","void vertex(){\n dye=textureLod(paint,UV,0.).rgb;")
 return src.replace("texture(paint,UV).rgb","dye")

func ensure_part(host,k:int,batch_id:String)->void:
 if squads.has(batch_id):return
 var part:=batch_id.get_slice("|",1)
 var d:Dictionary=rules.units[k]
 var whole:=part.trim_suffix("-mass").trim_suffix("-horizon")
 var own:bool=meshes[whole].get("skin",{}).has("relief")
 var color:=Vector3.ONE if own else Vector3(.84,.9,1.) if d.tone=="steel" else Vector3(1.,1.05,.91)
 var ink:=material_for(part,false,color)
 # Walk cycles only run forward. Keep the sign bit for reversible skills in the shared shader.
 ink.shader=variant(ink.shader,"march",func(code):
  return code.replace("if(pace>=64.)","if(pace>=64.&&INSTANCE_CUSTOM.x>=20.)"))
 if meshes[part].get("loose",false):ink.set_shader_parameter("loose",true)
 if meshes[part].get("palette",false):ink.shader=variant(ink.shader,"palette",dyed)
 dress(ink,whole)
 if d.has("texture"):ink.set_shader_parameter("paint",mod_image(host,d.texture))
 if not pieces.has(part):pieces[part]=mesh_for(part)
 squads[batch_id]=host.batch(pieces[part],ink,true)
 squads[batch_id].visible=false
