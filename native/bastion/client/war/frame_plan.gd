# Link each appearance to its shared textures, including colony props outside the construction palette.
extends RefCounted

const Upload=preload("res://war/frame_upload.gd")
const Sheet=preload("res://war/frame_texture.gd")
const FrameMesh=preload("res://war/frame_mesh.gd")
const Outline=preload("res://war/frame_outline.gd")
const Geometry=preload("res://geometry.gd")
const Structure=preload("res://colony/structure.gd")
const Ids=preload("res://identity.gd")
const READERS=preload("res://ui/pictures.gd").READERS

class Job:
 var key:String
 var path:String
 var motion:Upload
 var image:Image
 var sheet:Sheet
 var whole:ImageTexture
 var rigs:Array[int]=[]
 var ticket:=-1
 var done:=false
 var skipped:=false
 var recycling:=false
 var active:=0
 var urgent:=false
 var seen:=0
 var rank:=0

 # The tail already has the right colour space, normal channels and finish. No resampling or GPU readback.
 func preview()->void:
  if motion:
   var f:=FileAccess.open(path+".vat",FileAccess.READ)
   var data:=f.get_buffer(motion.width*motion.rows*8)
   image=Image.create_from_data(motion.width,motion.rows,false,Image.FORMAT_RGBAH,data)
   return
  if not FileAccess.file_exists(path+".bc7"):
   var picture:=preload("res://ui/pictures.gd").Picture.new()
   picture.source=path+".png"
   picture.decode()
   image=picture.image
   done=true
   return
  var f:=FileAccess.open(path+".bc7",FileAccess.READ)
  var w:=f.get_32()
  var h:=f.get_32()
  while maxi(w,h)>128:
   f.seek(f.get_position()+((w+3)>>2)*((h+3)>>2)*16)
   w=maxi(1,w>>1)
   h=maxi(1,h>>1)
  done=f.get_position()==8
  image=Image.create_from_data(w,h,true,Image.FORMAT_BPTC_RGBA,f.get_buffer(f.get_length()-f.get_position()))

 # Making a texture takes the scene thread up to 10 ms, so the worker does it.
 func make()->void:
  preview()
  if motion:motion.binding=motion.sheet.setup(image,true)
  elif done:whole=ImageTexture.create_from_image(image)
  else:
   sheet=Sheet.new()
   sheet.setup(image,not rigs.is_empty())

 func decode()->void:
  if motion:motion.read(path)
  else:
   image=Geometry.unpack(path)
   sheet.divide(image,Upload.LIMIT)

 func next_bytes()->int:
  return motion.next_bytes() if motion else sheet.next_bytes(image)

 func recycle()->void:
  if motion:motion.bands.clear()
  else:sheet.pieces.clear()
  image=null

var jobs:Array[Job]=[]
var paints:={}
var motions:={}
var skins:={}
var wardrobe:Array[Job]=[]
var groups:Array[Array]=[]
var guards:={}
var sites:={}
var structures:Array[Dictionary]=[]
var geometry:Array[FrameMesh]=[]
var previews:=-1
var outlines:Array[Outline]=[]
var distant:Array[FrameMesh]=[]
var later:={}
var headless:=false

func paint(view,group:Array,key:String)->void:
 key=view.aliases.get(key,key)
 if view.surfaces.has(key):return
 if not skins.has(key):
  var job:=Job.new()
  job.key=key
  job.path=view.folder+key
  jobs.append(job)
  skins[key]=job
 group.append(skins[key])

func part(view,group:Array,key:String,boss:bool)->void:
 var desc:Dictionary=view.meshes[key]
 if not desc.poses:return
 var base:String=view.base_of(key)
 var skin:Dictionary=view.meshes[base].get("skin",{})
 paint(view,group,base)
 if boss or not skin.is_empty():paint(view,group,base+"-orm")
 if boss or skin.has("relief"):paint(view,group,base+"-n")
 if skin.has("lit") and view.meshes[base].has("glow"):paint(view,group,base+"-lit")
 if view.pose_textures.has(key):return
 if not motions.has(key):
  var job:=Job.new()
  job.key=key
  job.path=view.folder+key
  job.motion=Upload.new(view.tracks.get(key,desc),int(desc.poses))
  view.streams[key]=job.motion
  motions[key]=job
  jobs.append(job)
 group.append(motions[key])

func actors(view)->void:
 for k in view.roster.size():
  var group:=[]
  groups.append(group)
  var u:Dictionary=view.rules.units[k]
  if u.has("texture"):view.mod_image(view,u.texture)
  if k in Ids.lords or k in Ids.woken:continue
  for level in unique(view.roster[k]):
   for id in level:part(view,group,id.get_slice("|",1),false)
  groups[k]=unique(group)
 for i in view.rules.war.forms.size():
  var form:Dictionary=view.rules.war.forms[i]
  for key in [form.id]+form.gear:part(view,groups[Ids.lord_kind(i)],key,true)

func unique(group:Array)->Array:
 var seen:={}
 for job in group:seen[job]=true
 return seen.keys()

func layers(view,key:String,names:Array)->Array:
 if not paints.has(key):
  var group:=[]
  for name_key in names:paint(view,group,name_key)
  paints[key]=group
 return paints[key]

func buildings(view)->void:
 var forms=view.works.forms
 for key in forms.table:
  var jobs_for_site:=[]
  for row in forms.table[key]:
   structures.append(row)
   if key!="catapultArm" and key!="cc":later[row.mesh]=true
   jobs_for_site.append_array(layers(view,row.paint,forms.layers_of(row)))
  sites[key]=unique(jobs_for_site)
 for d in view.rules.buildings:
  if d.has("texture"):view.mod_image(view,d.texture)
 Structure.table=view.read_json("colony")
 Structure.goods=Structure.Surface.goods(view)
 for id in Structure.table:
  var key:String="colony-"+id
  sites[id]=layers(view,key,[key,key+"-n",key+"-orm"])
  for row in Structure.table[id].parts:
   structures.append(row)
   later[row.mesh]=true
 var goods:Dictionary=Structure.goods
 for parts in goods.meshes.values():
  for piece in parts:
   structures.append(piece)
   var key:String=piece.paint
   layers(view,key,[key,key+"-orm"]+([key+"-n"] if piece.relief else []))
 for key in goods.props:
  var group:=[]
  for d in goods.props[key].parts:
   for piece in goods.meshes[d.mesh]:group.append_array(paints[piece.paint])
  sites[key]=unique(group)

func begin(view)->void:
 headless=DisplayServer.get_name()=="headless"
 actors(view)
 for k in groups.size():
  for job:Job in groups[k]:
   job.rigs.append(k)
 buildings(view)
 # Shared building and prop maps have no visibility counter. They must stay bound.
 for group in paints.values():
  for job:Job in group:job.rigs.clear()
 for job:Job in skins.values():
  if not job.rigs.is_empty():wardrobe.append(job)
 var skins:={}
 var seen:={}
 for row in structures:
  if seen.has(row.mesh) or view.works.forms.shapes.has(row.mesh):continue
  var data:=FrameMesh.new(view.folder,row.mesh,row,true)
  data.defer_far=later.has(row.mesh)
  seen[row.mesh]=data
  geometry.append(data)
 for b in view.rules.buildings:
  if b.model.begins_with("spire-") or b.model.begins_with("mech-"):
   outlines.append(Outline.new(b.model,view.works.forms,seen))
   for key in view.works.forms.layers_of(view.works.forms.table[b.model][0]):skins[key]=true
 later.clear()
 structures.clear()
 for key in motions:
  if not view.pieces.has(key):
   geometry.append(FrameMesh.new(view.folder,key,view.meshes[key],false,view.tracks.has(key)))
 for row in view.works.forms.samples():
  for key in view.works.forms.layers_of(row):skins[key]=true
 for key in skins:view.images.request(view,view.aliases.get(key,key))
 var readers:=1 if view.get_parent().behind else READERS
 previews=WorkerThreadPool.add_group_task(preview,jobs.size()+geometry.size(),readers)

func preview(i:int)->void:
 if i<jobs.size():jobs[i].make()
 else:geometry[i-jobs.size()].build()

func install(view)->void:
 while not WorkerThreadPool.is_group_task_completed(previews):await view.turned
 WorkerThreadPool.wait_for_group_task_completion(previews)
 if not outlines.is_empty():previews=WorkerThreadPool.add_group_task(assemble,outlines.size(),READERS)
 else:previews=-1
 view.worker_reads+=jobs.size()+geometry.size()
 for job in jobs:
  if job.motion:
   for ink in job.motion.wearers:job.motion.apply(ink)
   view.texture_bytes+=job.image.get_data_size()
  elif view.surfaces.has(job.key):
   job.done=true
   job.sheet=null
  else:
   view.surfaces[job.key]=job.whole if job.done else job.sheet.sampler
   job.whole=null
   view.texture_bytes+=job.image.get_data_size()
  job.image=null
  await view.breathe()

func assemble(i:int)->void:
 outlines[i].assemble()

func shapes(view)->void:
 if previews>=0:
  while not WorkerThreadPool.is_group_task_completed(previews):await view.turned
  WorkerThreadPool.wait_for_group_task_completion(previews)
  previews=-1
 for data in geometry:
  data.publish(view)
  await view.breathe()
 geometry.clear()
 await view.images.drain(view)
 for outline in outlines:
  outline.publish(view.works.forms)
  await view.breathe()
 outlines.clear()
 view.works.forms.emptied("catapultArm")

func prefer(group:Array,rank:int)->void:
 for job:Job in group:job.rank=mini(job.rank,rank)

func guard(uid:String)->void:
 var k:int=Ids.troops[uid]
 guards[k]=true
 prefer(groups[k],1)

func prioritize(view,map:int,waves:bool)->void:
 guards.clear()
 for job in jobs:job.rank=6
 var rules:Dictionary=view.rules
 if map>=0 and map<rules.maps.size():
  for site in rules.maps[map].layer.sites:
   for k in rules.buildings[Ids.site("mercenaryCamp")].train:
    if rules.units[k].get("origin","")==site.get("skin",""):prefer(groups[k],2)
  for camp in rules.maps[map].layer.camps:
   for uid in camp.members:guard(uid)
   if camp.members.is_empty():
    guard(rules.frontier.chiefs[camp.tier])
    for uid in rules.frontier.camps.tiers[camp.tier].guards:guard(uid)
  for key in preload("res://frontier/dens.gd").KINDS:prefer(sites[key],1)
 if waves:
  for k in view.get_parent().hud.horde_kinds():prefer(groups[k],1)
  for plan in rules.plans.values():
   if plan.number<=rules.waves:prefer(groups[Ids.troops[plan.unit]],1)
  for k in Ids.lords+Ids.woken:prefer(groups[k],3)
 # All town seats currently recruit from the same roster.
 for b in rules.buildings:
  if b.model in sites and b.uid=="core:cc":prefer(sites[b.model],0)
  for k in b.train:
   if not rules.units[k].has("origin"):prefer(groups[k],2)
 for k in rules.units.size():
  var u:Dictionary=rules.units[k]
  if u.scalesWithWaves and waves:prefer(groups[k],3)
  if u.uid.begins_with("core:hire-"):prefer(groups[k],4)
 for key in paints:prefer(paints[key],4)
