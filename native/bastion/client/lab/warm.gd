# Loads the models of the open page while nobody clicks, so that the next choice shows at once.
extends RefCounted
const QUIET=350
var world
var catalog:Dictionary
var queue:=[]
var pictures:=[]
var jobs:={}
var last:=0

func setup(host,list:Array)->void:
 world=host
 catalog=host.rules
 queue.clear()
 for k in list:
  var u:Dictionary=catalog.units[k]
  var lord:=-1
  for i in catalog.war.forms.size():
   if catalog.war.forms[i].id==u.uid.get_slice(":",1):lord=i
  if lord>=0:
   if not world.curses or not world.curses.rigs.has(catalog.war.forms[lord].id):queue.append(["lord",lord])
  else:
   for id in world.roster[k][0]:
    if not world.squads.has(id):queue.append(["part",k,id])

func touched()->void:
 last=Time.get_ticks_msec()

func names(entry:Array)->Array:
 var out:=[]
 var keys:Array=[catalog.war.forms[entry[1]].id]+catalog.war.forms[entry[1]].gear if entry[0]=="lord" else [entry[2].get_slice("|",1)]
 for key in keys:
  key=key.trim_suffix("-mass").trim_suffix("-horizon")
  for tail in ["","-n","-orm","-lit"]:
   if FileAccess.file_exists(world.folder+key+tail+".bc7") or FileAccess.file_exists(world.folder+key+tail+".png"):out.append(key+tail)
 return out

# One small piece in each picture. Files are read and unpacked beside the main thread.
func step()->void:
 for key in jobs.keys():
  if WorkerThreadPool.is_task_completed(jobs[key].id):
   WorkerThreadPool.wait_for_task_completion(jobs[key].id)
   var img=jobs[key].box[0]
   jobs.erase(key)
   if img and not world.surfaces.has(key):world.surfaces[key]=ImageTexture.create_from_image(img)
   return
 if queue.is_empty() or Time.get_ticks_msec()-last<QUIET:return
 var entry:Array=queue[0]
 var missing:=names(entry).filter(func(k):return not world.surfaces.has(k))
 if not missing.is_empty():
  for key in missing:
   if jobs.has(key) or jobs.size()>=4:continue
   var box:=[null]
   var path:String=world.folder+key
   var id:=WorkerThreadPool.add_task(func():box[0]=preload("res://geometry.gd").unpack(path))
   jobs[key]={"id":id,"box":box}
  return
 if entry[0]=="lord" and not world.curses:
  world.curses=load("res://war/effects.gd").new()
  world.add_child(world.curses)
  world.curses.prepare(world)
  return
 queue.pop_front()
 if entry[0]=="lord":
  var f:Dictionary=catalog.war.forms[entry[1]]
  if not world.curses.rigs.has(f.id):
   world.curses.rigs[f.id]=world.curses.make(f)
   for node in world.curses.rigs[f.id]:node.hide()
 elif not world.squads.has(entry[2]):world.ensure_part(world,entry[1],entry[2])

func finish()->void:
 for key in jobs:WorkerThreadPool.wait_for_task_completion(jobs[key].id)
 jobs.clear()
