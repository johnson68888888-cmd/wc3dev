# Decode private images like roster.prefetch, with a bounded queue and no waits in play.
extends RefCounted

const Geometry=preload("res://geometry.gd")
const READERS=3
const MIB=1024*1024
var left:=0
enum {PAINT,WEB,POSE}
var waiting:=[]
var next:=0
var running:=[]
var known:={}
var paints:={}
var titans:=[]
var folder:String
var aliases:={}

class Job:
 var key:String
 var format:int
 var path:String
 var size:Vector2i
 var image:Image
 var done:=false
 var ticket:int
 var slot:int

 func decode()->void:
  match format:
   PAINT:image=Geometry.unpack(path)
   WEB:
    image=Image.load_from_file(path+".webp")
    image.generate_mipmaps()
   POSE:
    var bytes:=FileAccess.get_file_as_bytes(path+".vat")
    image=Image.create_from_data(size.x,size.y,false,Image.FORMAT_RGBAH,bytes)

func queue(name_key:String,format:int,size:=Vector2i.ZERO)->Job:
 var key:String=aliases.get(name_key,name_key) if format==PAINT else name_key
 var tag:=str(format)+key
 if known.has(tag):return known[tag]
 var job:=Job.new()
 job.key=key
 job.format=format
 job.path=folder+key
 job.size=size
 job.slot=waiting.size()
 waiting.append(job)
 known[tag]=job
 return job

func buildings(view)->void:
 for parts in view.works.forms.table.values():
  for row in parts:
   var p:String=row.paint
   if paints.has(p):continue
   var jobs:=[queue(p,PAINT)]
   if row.get("compressed",false) or row.has("spire") or row.has("mech"):
    jobs.append(queue(p+"-n",PAINT))
    jobs.append(queue(p+"-orm",PAINT))
   else:
    jobs.append(queue(p+"Normal-2",WEB))
    jobs.append(queue(p+"MetallicRoughness-1",WEB))
   paints[p]=jobs

# Jump the queue when the player picks a blueprint. Never wait for a decoder on the input thread.
func pending(view,paint:String)->bool:
 if not paints.has(paint):return false
 var first:=next
 var missing:=false
 for job:Job in paints[paint]:
  if target(view,job).has(job.key):continue
  missing=true
  if job.slot<next:continue
  var other:Job=waiting[first]
  other.slot=job.slot
  waiting[other.slot]=other
  waiting[first]=job
  job.slot=first
  first+=1
 return missing

func plan(view)->void:
 folder=view.folder
 aliases=view.aliases
 var ultra:bool=view.Prefs.of("gfx")=="ultra"
 left=(3072 if ultra else 384)*MIB
 if ultra:bosses(view)
 actors(view)
 buildings(view)
 known.clear()
 start(view)

func bosses(view)->void:
 for form in view.rules.war.forms:
  var jobs:=[]
  var full:=true
  for key in [form.id]+form.gear:
   jobs.append(queue(key,PAINT))
   jobs.append(queue(key+"-n",PAINT))
   jobs.append(queue(key+"-orm",PAINT))
   pose(view,key)
   var motion=known.get(str(POSE)+key)
   if motion:jobs.append(motion)
   elif not view.pose_textures.has(key):full=false
  if full:titans.push_front([form,jobs])

func assemble(view)->bool:
 if titans.is_empty():return false
 var head:Array=titans.back()
 for job:Job in head[1]:
  if not job.done:return false
 var form:Dictionary=head[0]
 var rigs:Dictionary=view.curses.rigs
 if not rigs.has(form.id):rigs[form.id]=view.curses.make(form)
 titans.pop_back()
 return true

# A body and its gear appear in the same frame. Rank the combined read, including each shared weapon just once.
func actors(view)->void:
 var costs:={}
 for parts in view.roster:
  var bundle:=[]
  var total:=0
  for id in parts[0]:
   var key:String=id.get_slice("|",1)
   if not view.meshes.has(key) or not view.meshes[key].poses:continue
   if view.pose_textures.has(key):continue
   var size:=dimensions(view,key)
   total+=size.x*size.y
   bundle.append(key)
  for key in bundle:costs[key]=maxi(total,costs.get(key,0))
 var keys:=costs.keys()
 keys.sort_custom(func(a,b):return costs[a]>costs[b])
 for key in keys:
  if not pose(view,key):continue
  var desc:Dictionary=view.meshes[key]
  queue(key,PAINT)
  if desc.has("skin"):
   queue(key+"-orm",PAINT)
   if desc.skin.has("relief"):queue(key+"-n",PAINT)
   if desc.skin.has("lit") and desc.has("glow"):queue(key+"-lit",PAINT)

func dimensions(view,key:String)->Vector2i:
 var grid:Dictionary=view.tracks.get(key,view.meshes[key])
 return Vector2i(grid.width,grid.rows*view.meshes[key].poses)

func pose(view,key:String)->bool:
 if view.pose_textures.has(key):return false
 var size:=dimensions(view,key)
 var bytes:=size.x*size.y*8
 if bytes>left or known.has(str(POSE)+key):return false
 left-=bytes
 queue(key,POSE,size)
 return true

func target(view,job:Job)->Dictionary:
 if job.format==POSE:return view.pose_textures
 if job.format==WEB:return view.works.forms.maps
 return view.surfaces

func start(view)->void:
 while running.size()<READERS and next<waiting.size():
  var job:Job=waiting[next]
  next+=1
  if target(view,job).has(job.key):
   job.done=true
   continue
  job.ticket=WorkerThreadPool.add_task(job.decode)
  running.append(job)

func step(view)->bool:
 for i in running.size():
  var job:Job=running[i]
  if not WorkerThreadPool.is_task_completed(job.ticket):continue
  WorkerThreadPool.wait_for_task_completion(job.ticket)
  running.remove_at(i)
  var cache:=target(view,job)
  if not cache.has(job.key):cache[job.key]=ImageTexture.create_from_image(job.image)
  job.image=null
  job.done=true
  start(view)
  return true
 return false

func finish()->void:
 for job in running:WorkerThreadPool.wait_for_task_completion(job.ticket)
 running.clear()
