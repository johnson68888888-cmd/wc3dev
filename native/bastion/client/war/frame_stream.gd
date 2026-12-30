# Limit streaming by bytes and residency. A visible batch can promote its whole outfit without waiting.
extends "res://war/frame_plan.gd"

const MIB=Upload.MIB
const BUDGET=Upload.LIMIT
const RESIDENT=1780*MIB
const VIDEO=5792*MIB
var waiting:Array[Job]=[]
var running:Array[Job]=[]
var urgent:Array[Job]=[]
var cached:Array[Job]=[]
var resident:=0
var reserved:=0
var read_count:=0
var sent:=0
var frame:=-1
var failures:=0
var evicted:=0
var cooldown:=0
var streaming:=false
var region:=-2
var horde:=false

func plan(view)->void:
 streaming=true
 var ui=view.get_parent().hud
 for job in jobs:
  if not job.done:waiting.append(job)
 reorder(view,ui.region,ui.with_horde)
 start()

func reorder(view,map:int,waves:bool)->void:
 if region==map and horde==waves:return
 region=map
 horde=waves
 prioritize(view,map,waves)
 waiting.sort_custom(func(a,b):return a.rank>b.rank)

func idle()->bool:
 return running.is_empty() and urgent.is_empty() and waiting.is_empty()

func promote(job:Job)->void:
 if job.done or job.urgent:return
 job.urgent=true
 if not running.has(job):urgent.append(job)

func pending(_view,paint_key:String)->bool:
 return paints.has(paint_key) and request(paints[paint_key])

func request(group:Array)->bool:
 var missing:=false
 for job:Job in group:
  if job.done:continue
  missing=true
  promote(job)
 return missing

func watch(node:GeometryInstance3D,k:int)->void:
 if not groups[k].is_empty():node.visibility_changed.connect(changed.bind(node,groups[k]))

# The court changes forms in four slots. The horde borrows two fixed meshes.
func copies(view)->void:
 var court=view.forge.great
 var group:=[]
 for key in court.FORMS:
  if not motions.has(key):continue
  var job:Job=motions[key]
  job.motion.reflections=court.bodies
  group.append_array(groups[job.rigs.front()])
 group=unique(group)
 for node in court.bodies:node.visibility_changed.connect(changed.bind(node,group))
 var horde=view.horde
 for i in horde.TWICE:
  var key:String=horde.TWICE[i]
  if not motions.has(key):continue
  var job:Job=motions[key]
  horde.lend(i)
  var node:MultiMeshInstance3D=horde.layers[horde.first_vision+i]
  job.motion.wearers.append(node.material_override)
  watch(node,job.rigs.front())

func changed(node:GeometryInstance3D,group:Array)->void:
 var active:=node.is_visible_in_tree()
 for job:Job in group:
  job.active+=1 if active else -1
  if active and not job.done:promote(job)
  job.seen=Engine.get_process_frames()

func start()->void:
 while not urgent.is_empty() or not waiting.is_empty():
  if running.size()>=READERS+int(not urgent.is_empty()):break
  var job:Job
  if not urgent.is_empty():job=urgent.pop_back()
  else:
   job=waiting.pop_back()
   if job.done or job.urgent or job.skipped:continue
   if job.motion:
    var demand:=reserved+job.motion.bytes
    if resident+demand>RESIDENT or video_used()+demand>VIDEO:continue
  if job.motion:reserved+=job.motion.bytes
  job.ticket=WorkerThreadPool.add_task(job.decode)
  running.append(job)

func collect()->void:
 var i:=running.size()
 while i>0:
  i-=1
  var job:=running[i]
  if job.ticket<0 or not WorkerThreadPool.is_task_completed(job.ticket):continue
  WorkerThreadPool.wait_for_task_completion(job.ticket)
  job.ticket=-1
  if not job.recycling:
   read_count+=1
   continue
  job.recycling=false
  running.remove_at(i)
  if job.urgent:urgent.append(job)

func victim(pool:Array[Job]=cached)->int:
 var oldest:=-1
 for i in pool.size():
  var other:=pool[i]
  if other.active!=0 or not other.done:continue
  if not other.motion and (not other.sheet or not other.sheet.bound):continue
  if oldest<0 or other.seen<pool[oldest].seen:oldest=i
 return oldest

func video_used()->int:
 return RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)

func room(view,job:Job)->bool:
 if cooldown>frame:return false
 var bytes:=job.motion.bytes if job.motion else job.image.get_data_size()
 var fits:=not job.motion or resident+bytes<=RESIDENT
 if fits and video_used()+bytes<=VIDEO:return true
 if not job.urgent:
  if job.motion:reserved-=bytes
  # A visible job may have claimed the space while this file was being read.
  job.skipped=true
  job.recycling=true
  job.ticket=WorkerThreadPool.add_task(job.recycle)
  return false
 evict(view,fits)
 return false

# Release the dormant outfit together, keeping its small mip chain until it comes back into view.
func trim(view)->bool:
 var index:=victim(wardrobe)
 if index<0:return false
 var released:=false
 for job:Job in groups[wardrobe[index].rigs.front()]:
  if job.motion or not job.done or job.active or job.rigs.is_empty():continue
  if not job.sheet or not job.sheet.bound:continue
  var bytes:=job.sheet.preview.get_data_size()
  if not charge(bytes):continue
  view.texture_bytes+=bytes
  job.done=false
  job.skipped=true
  job.sheet.shrink()
  released=true
 if released:cooldown=frame+4
 return released

func evict(view,allow_paint:=false)->bool:
 if frame<cooldown:return false
 var index:=victim()
 # A long parade can fill the entire cache with skins and leave no room for the next animation.
 if allow_paint and (resident<RESIDENT/4 or index<0) and trim(view):return true
 if index<0:return false
 var old:=cached[index]
 var bytes:=old.motion.sheet.preview.get_data_size()
 if not headless and not old.motion.sheet.bound:bytes=0
 if not charge(bytes):return false
 if not headless:view.texture_bytes+=bytes
 cached.remove_at(index)
 for k in old.rigs:publish(k,false)
 old.motion.retire()
 resident-=old.motion.bytes
 old.done=false
 old.skipped=true
 evicted+=1
 # Let deferred frees pass through the render queue before reserving a replacement.
 cooldown=frame+4
 return true

# Never animate a weapon against a stationary hand or the other way round.
func publish(k:int,ready:bool)->void:
 if ready:
  for job:Job in groups[k]:
   if job.motion and not job.done:return
 for job:Job in groups[k]:
  if job.motion and (ready or job.active==0):job.motion.publish(ready)

func complete(job:Job)->void:
 running.erase(job)
 job.image=null
 job.done=true
 job.urgent=false
 job.seen=frame
 if job.motion:
  cached.append(job)
  job.motion.bands.clear()
  for k in job.rigs:publish(k,true)
 start()

func reject(job:Job)->void:
 failures+=1
 push_error("Asset upload failed: "+job.key)
 running.erase(job)
 if job.motion:
  if job.motion.line:resident-=job.motion.bytes
  else:reserved-=job.motion.bytes
  job.motion.retire()
  job.motion.bands.clear()
 job.image=null
 start()

func begin_frame()->void:
 var now:=Engine.get_process_frames()
 if frame!=now:
  frame=now
  sent=0

func charge(bytes:int)->bool:
 begin_frame()
 if sent+bytes>BUDGET:return false
 sent+=bytes
 return true

func step(view)->bool:
 begin_frame()
 start()
 collect()
 var chosen:Job
 for job in running:
  if job.ticket>=0:continue
  if job.motion:
   if job.motion.busy:continue
   if job.motion.failed:
    reject(job)
    return false
   if job.motion.line==job.motion.height:
    complete(job)
    return true
  elif job.sheet.busy:continue
  elif job.sheet.failed:
   reject(job)
   return false
  elif job.sheet.bound:
   complete(job)
   return true
  elif not job.image or job.next_bytes()>BUDGET:
   reject(job)
   return false
  if not chosen or job.urgent and not chosen.urgent:chosen=job
 if not chosen:return false
 var n:=chosen.next_bytes()
 if n+sent>BUDGET:return false
 if (chosen.motion.line if chosen.motion else chosen.sheet.cursor)==0:
  if not room(view,chosen):return false
  if chosen.motion:
   reserved-=chosen.motion.bytes
   resident+=chosen.motion.bytes
 if not charge(n):return false
 if not headless:view.texture_bytes+=n
 if chosen.motion:chosen.motion.send(headless)
 elif not headless:chosen.sheet.update(chosen.image)
 elif chosen.sheet.advance():complete(chosen)
 return true

func distance_mesh(view)->void:
 if distant.is_empty() or not urgent.is_empty():return
 var data:FrameMesh=distant.back()
 begin_frame()
 var bytes:=data.far_bytes()
 if sent+bytes>BUDGET or frame<cooldown:return
 if not headless and video_used()+bytes>VIDEO:
  evict(view,true)
  return
 sent+=bytes
 distant.pop_back()
 view.works.forms.shapes[data.key][1]=data.mesh()

func finish()->void:
 if previews>=0:WorkerThreadPool.wait_for_group_task_completion(previews)
 for job in running:
  if job.ticket>=0:WorkerThreadPool.wait_for_task_completion(job.ticket)
 running.clear()
 Structure.cloths.clear()
 Structure.shapes.clear()
 if not headless:RenderingServer.call_on_render_thread(release.bind(jobs))

static func release(retired:Array[Job])->void:
 for job in retired:
  if job.motion:job.motion.release(true)
  elif job.sheet:job.sheet.retire(true)
