# The clock issues bounded permits. No worker step runs on the engine thread.
extends "res://session.gd"

# The battle time in the picture, in steps.
var shown:=0.

func mission(id:String)->Dictionary:
 var level_value:float=levels[level].v
 if id=="load":return {"mode":"load","path":ProjectSettings.globalize_path(slot_path(reading))}
 if id=="found":
  return hud.founding(level_value)
 if id in ["five","invasion"]:
  return {"mode":"siege","style":1 if id=="five" else 2,"tier":level}
 if id.begins_with("drill"):
  return {"mode":"trial","hero":int(id.trim_prefix("drill").get_slice("-",0)),"opponent":int(id.get_slice("-",1)) if "-" in id else hud.opponent}
 return {"mode":"battle","seed":3,"level":level_value,"mass":id=="mass"}

func write_record(path:String)->void:
 var id:int=sim.write_replay(path) if threaded else 0
 if id:pending_orders[id]={"op":"recorded","path":path}
 else:hud.say("回放无法保存")

func simulation_lost()->void:
 var host=self
 pending_orders.clear()
 writing=false
 host.menu()
 if world:
  world.queue_free()
  world=null
 sim=null
 threaded=false
 hud.say("战斗线程已停止，请重新开局或读取存档")

func launch_world(start:Dictionary)->bool:
 if not sim.start_stream():
  simulation_lost()
  return false
 threaded=true
 pending_orders.clear()
 var ticket:int=sim.launch(JSON.stringify(start))
 while ticket:
  var update:int=sim.receive()
  if update<0:break
  if update&2:
   var replies:Array=JSON.parse_string(sim.receipts())
   for result in replies:
    if int(result.id)!=ticket:continue
    if result.error!="":
     hud.say(result.error)
     return false
    if start.mode=="load":set_local(JSON.parse_string(result.value))
    return true
  await get_tree().process_frame
 simulation_lost()
 return false

func order(data:Dictionary,success:Callable=Callable())->bool:
 var host=self
 var line:=JSON.stringify(data)
 world.scape.ordered(data)
 if threaded:
  var id:int=sim.submit(line)
  if not id:return false
  # The bridge has already changed the selection. Its rings follow in this picture.
  world.signs.dirty=true
  pending_orders[id]={"op":data.op,"success":success}
  return true
 var reason:String=sim.command(line)
 if reason.is_empty():host.refresh(true)
 return acknowledge({"op":data.op,"success":success},reason)

# One of several orders given by one key. Only when all are refused does the last reason show.
func order_each(data:Dictionary,tally:Dictionary)->void:
 var line:=JSON.stringify(data)
 var task:={"op":data.op,"success":Callable(),"tally":tally}
 if threaded:
  var id:int=sim.submit(line)
  if id:pending_orders[id]=task
  return
 var host=self
 var reason:String=sim.command(line)
 host.refresh(true)
 acknowledge(task,reason)

func set_pause(value:bool)->void:
 if order({"op":"pause","paused":value}):
  paused=value
  stamp=Time.get_ticks_usec()

func set_speed(index:int)->void:
 var host=self
 if order({"op":"speed","index":index}):
  speed=index
  host.reset_window()

func acknowledge(task:Dictionary,reason:String)->bool:
 var host=self
 if task.op=="saved":writing=false
 if task.has("tally"):
  task.tally.left-=1
  if reason.is_empty():task.tally.ok=true
  if task.tally.left>0 or task.tally.ok:return true
 if reason!="":
  hud.say(reason,"warn")
  world.play("deny")
  return false
 if task.op=="saved":
  stored(task.slot,task.then)
  return true
 if task.op=="recorded":
  hud.say("回放已保存到 "+task.path)
  return true
 if task.op in ["pause","speed"]:return true
 if task.op in ["select","home","hero","all","filter","pick","drag","squad","idle","clear"]:
  host.selection_tab()
 if task.success.is_valid():task.success.call()
 return true

# Steps asked for and not yet shown.
var owed:=0
var beat:=0.
var drift:=0.
# A step is asked for this much ahead of its time, so it is always ready when the picture reaches it.
func lead()->float:
 return minf(1.,.35*Hud.SPEEDS[speed])

# The time between two pictures jitters by a millisecond or so. Even it out and work the remainder off slowly.
func pace(dt:float)->float:
 drift+=dt
 # A new rhythm, such as after a hitch, is taken over at once. No time is ever lost.
 if beat<=0. or dt>.05 or absf(drift-beat)>beat:
  var all:=drift
  beat=dt
  drift=0.
  return all
 beat=lerpf(beat,dt,.1)
 var give:=beat+(drift-beat)*.08
 drift-=give
 return give

func ingest()->void:
 var host=self
 var update:int=sim.receive()
 if update<0:
  simulation_lost()
  return
 if update&1:
  steps=sim.completed()
  cpu_usec=sim.elapsed_us()
  done+=steps
  owed=maxi(0,owed-steps)
  fresh_map=bool(update&4)
  var start:=Time.get_ticks_usec()
  host.refresh(false,true)
  refresh_us=Time.get_ticks_usec()-start
 if update&2:
  var replies:Array=JSON.parse_string(sim.receipts())
  for result in replies:
   var key:=int(result.id)
   if not pending_orders.has(key):continue
   var task:Dictionary=pending_orders[key]
   pending_orders.erase(key)
   acknowledge(task,result.error)

func tick(dt:float)->void:
 var host=self
 var main_start:=Time.get_ticks_usec()
 refresh_us=0
 var elapsed:float=dt*Hud.SPEEDS[speed]*20.
 if threaded:
  # A finished step waits until the last one has been shown to its end.
  if owed==0 or dialog or paused or debt+elapsed+owed>=1.:ingest()
  if mode!="battle":return
  if dialog or paused:
   main_us=Time.get_ticks_usec()-main_start
   if not dialog:world.animate(0.)
   return
 debt+=elapsed
 window+=elapsed
 var accrued:=floori(window)
 window-=accrued
 due+=accrued
 var request:=mini(5,floori(debt+(lead() if threaded else 0.)))
 if request>0:
  if threaded:
   var granted:int=sim.schedule(request)
   debt-=granted
   owed+=granted
  else:
   var start:=Time.get_ticks_usec()
   steps=sim.advance(request)
   cpu_usec=Time.get_ticks_usec()-start
   done+=steps
   debt-=steps
   var packet_start:=Time.get_ticks_usec()
   host.refresh()
   refresh_us=Time.get_ticks_usec()-packet_start
 if due>=100:
  if speed==4 and done*100<due*95:
   set_speed(3)
   hud.say("战斗进度低于 95%，已降至 3 倍速")
  due=0
  done=0
 # The picture runs one step behind the newest and never stands still waiting for it.
 var back:=clampf(1.-owed-debt,0.,1.)
 main_us=Time.get_ticks_usec()-main_start
 shown=float(host.s.step)-back
 if host.hud.follow>=0:host.hud.follow_lord(back)
 world.animate(back)
