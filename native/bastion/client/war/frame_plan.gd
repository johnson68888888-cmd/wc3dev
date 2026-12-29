# Link each appearance to its shared textures, including colony props outside the construction palette.
extends RefCounted

const Upload=preload("res://war/frame_upload.gd")
const Sheet=preload("res://war/frame_texture.gd")
const Geometry=preload("res://geometry.gd")
const Structure=preload("res://colony/structure.gd")
const Ids=preload("res://identity.gd")
const Court=preload("res://deeds/court.gd")
const Horde=preload("res://deeds/horde.gd")
const READERS=preload("res://world/roster.gd").READERS

class Job:
 var key:String
 var path:String
 var motion:Upload
 var image:Image
 var sheet:Sheet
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
   image=Geometry.unpack(path)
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

 func decode()->void:
  if motion:motion.read(path)
  else:image=Geometry.unpack(path)

 func recycle()->void:
  if motion:motion.bands.clear()
  image=null

var jobs:Array[Job]=[]
var paints:={}
var motions:={}
var skins:={}
var groups:Array[Array]=[]
var sites:={}
var structures:Array[Dictionary]=[]
var previews:=-1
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
 # Secondary effects copy shader parameters once. Keep their private pose readers resident.
 for key in Court.FORMS+Horde.TWICE.values():
  if view.meshes.has(key):
   view.load_pose(key)
   view.picture(view.base_of(key))
   view.mesh_for(key)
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
   jobs_for_site.append_array(layers(view,row.paint,forms.layers_of(row)))
  sites[key]=unique(jobs_for_site)
 for d in view.rules.buildings:
  if d.has("texture"):view.mod_image(view,d.texture)
 Structure.table=view.read_json("colony")
 Structure.goods=view.read_json("props")
 for id in Structure.table:
  var key:String="colony-"+id
  sites[id]=layers(view,key,[key,key+"-n",key+"-orm"])
  structures.append_array(Structure.table[id].parts)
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
   if job.motion:job.rigs.append(k)
 buildings(view)
 previews=WorkerThreadPool.add_group_task(preview,jobs.size(),READERS)

func preview(i:int)->void:
 jobs[i].preview()

func install(view)->void:
 WorkerThreadPool.wait_for_group_task_completion(previews)
 previews=-1
 view.worker_reads+=jobs.size()
 for job in jobs:
  if job.motion:
   job.motion.binding=job.motion.sheet.setup(job.image,headless)
   for ink in job.motion.wearers:job.motion.apply(ink)
   view.texture_bytes+=job.image.get_data_size()
  elif view.surfaces.has(job.key):job.done=true
  elif job.done:view.store_image(job.key,job.image)
  else:
   job.sheet=Sheet.new()
   view.surfaces[job.key]=job.sheet.setup(job.image,headless)
   view.texture_bytes+=job.image.get_data_size()
  job.image=null
  await view.breathe()

func prefer(group:Array,rank:int)->void:
 for job:Job in group:job.rank=mini(job.rank,rank)

func prioritize(view,map:int,waves:bool)->void:
 for job in jobs:job.rank=6
 var rules:Dictionary=view.rules
 if map>=0 and map<rules.maps.size():
  for site in rules.maps[map].layer.sites:
   for k in rules.buildings[Ids.site("mercenaryCamp")].train:
    if rules.units[k].get("origin","")==site.get("skin",""):prefer(groups[k],2)
  for camp in rules.maps[map].layer.camps:
   for uid in camp.members:prefer(groups[Ids.troops[uid]],1)
   if camp.members.is_empty():
    prefer(groups[Ids.troops[rules.frontier.chiefs[camp.tier]]],1)
    for uid in rules.frontier.camps.tiers[camp.tier].guards:prefer(groups[Ids.troops[uid]],1)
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
