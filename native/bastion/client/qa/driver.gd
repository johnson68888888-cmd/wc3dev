# Common checks, input and captures for packaged tests.
extends Node

const Ids=preload("res://identity.gd")
var game
var out:String
var failed:=0
var quick:=false

func check(ok:bool,what:String)->void:
 print("PASS " if ok else "FAIL ",what)
 if not ok:
  failed+=1
  print("  found ",context())

func context()->String:
 var s:Dictionary=game.s
 return "mode=%s step=%s paused=%s status=%s gold=%s wood=%s pending=%d toast=%s"%[
  game.mode,s.get("step"),game.paused,s.get("status"),s.get("gold"),s.get("wood"),
  game.pending_orders.size(),game.hud.toast]

func wait_for(test:Callable,what:String,seconds:=12.)->bool:
 var until:=Time.get_ticks_msec()+int(seconds*1000.)
 while not test.call():
  if Time.get_ticks_msec()>=until:
   check(false,"timeout after %.1fs, expected "%seconds+what)
   return false
  await frames(1)
 return true

func settled()->bool:
 return game.pending_orders.is_empty() and (not game.threaded or game.sim.outstanding()==0)

func battle()->bool:
 return await wait_for(func():return game.mode=="battle" and settled(),"battle ready",30.)

func reach_step(target:int)->bool:
 return await wait_for(func():return game.s.step>=target,"step >= %d"%target,20.)

func play_steps(n:int,speed:=4)->void:
 if not game.threaded:
  game.sim.advance(n)
  game.refresh(true)
  await frames()
  return
 var end:=int(game.s.step)+n
 game.set_speed(speed)
 game.set_pause(false)
 await reach_step(end)
 game.set_pause(true)
 await wait_for(settled,"paused after step %d"%end)

func encode_snapshot(doc:Dictionary)->String:
 # Rust expects integers for ids and ticks. Godot decodes all JSON numbers as floats.
 var exp:=RegEx.new()
 exp.compile("\\.0(?=[,}\\]])")
 return exp.sub(JSON.stringify(doc,"",false,true),"",true)

func write_fixture(fixture:Dictionary)->bool:
 if not game.sim.restore(encode_snapshot(fixture)):return false
 game.enter()
 game.paused=true
 return true

func all_hit()->bool:
 return game.s.war.wounds.size()==5 and game.s.war.wounds.all(func(v):return v>0)

func headless()->bool:
 return DisplayServer.get_name()=="headless"

func check_display(ultra:=true)->void:
 if ultra:check(game.Prefs.now.gfx=="ultra","ultra graphics, found "+game.Prefs.now.gfx)
 if headless():
  print("SKIP headless 4K output")
  return
 var size:=drawn_size()
 check(size==Vector2i(3840,2160),"4K render target, found "+str(size))

## The pixels that are really drawn. The texture's own size counts the scale of the interface in.
func drawn_size()->Vector2i:
 return get_viewport().get_texture().get_image().get_size()

func save_picture(id:String,quality:=.965)->void:
 if headless():
  print("SKIP headless capture ",id)
  return
 var image:=get_viewport().get_texture().get_image()
 check(image!=null and image.save_jpg(out+id+".jpg",quality)==OK,"capture "+id)

func save_fixture(path:String,snapshot:String)->bool:
 var file:=FileAccess.open(path,FileAccess.WRITE)
 if not file:
  check(false,"open "+path+" error="+str(FileAccess.get_open_error()))
  return false
 file.store_line(JSON.stringify(game.local_state()))
 file.store_string(snapshot)
 file.close()
 return true

func load_fixture(path:String)->bool:
 # tick() would consume the launch receipt in battle mode.
 game.mode="loading"
 var ok:bool=await game.launch_world({"mode":"load","path":ProjectSettings.globalize_path(path)})
 check(ok,"restore "+path.get_file())
 if not ok:return false
 game.enter()
 return await battle()

func picture(key:String)->void:
 game.hud.pointer=Vector2(-100,-100)
 game.hud.expire=0
 game.hud.queue_redraw()
 await frames(6)
 save_picture(key,.97)

func clear_view(q:Vector2)->bool:
 var p:Vector2=game.world.pixel(q)
 return p.x>200. and p.x<1500. and p.y>240. and p.y<500.

# A place near home where this may stand.
func free_place(k:int,home:Vector2,from:float,in_view:=true)->Vector2:
 var size:Vector2=game.hud.dims(game.world.rules.buildings[k],false)*.5
 for j in 90:
  var q:Vector2=(home+Vector2.from_angle(j*.7)*(from+j*.12)-size).round()+size
  if game.sim.check_site(k,q.x,q.y,false)=="" and (not in_view or clear_view(q)):return q
 return home

func raise_site(key:String,from:float)->Dictionary:
 var home:=Vector2(game.s.home[0],game.s.home[1])
 var k:int=Ids.site(key)
 var q:=free_place(k,home,from,false)
 if q!=home:
  game.order({"op":"build","k":k,"p":[q.x,q.y]})
  await wait_for(settled,"place "+key)
  for b in game.s.sites:
   if b.own and b.k==k and b.x==q.x and b.z==q.y:return b
 check(false,"expected "+key+" at "+str(q))
 return {}

func over(id:String)->Vector2:
 for b in game.hud.buttons:
  if b[1]==id:return b[0].get_center()
 return Vector2(-9,-9)

# A press on what the next picture shows.
func button(id:String)->void:
 if not id.begins_with("build") and not await wait_for(func():return over(id).x>0,"button "+id):
  print("  available ",game.hud.buttons.map(func(b):return b[1]))
  return
 action(id)
 await frames(1)
 await wait_for(settled,id)

func click(p:Vector2,which:=MOUSE_BUTTON_LEFT,shift:=false,twice:=false)->void:
 var e:=InputEventMouseButton.new()
 e.position=p
 e.pressed=true
 e.button_index=which
 e.shift_pressed=shift
 e.double_click=twice
 game._input(e)
 e.pressed=false
 game._input(e)

func action(id:String)->void:
 # A player reaches the building list with B whatever is selected.
 if id.begins_with("build") and not game.hud.buttons.any(func(b):return b[1]==id):
  game.controls.action("tab0")
  game.controls.action(id)
  return
 for pair in game.hud.buttons:
  if pair[1]==id:
   click(pair[0].get_center())
   return
 check(false,"expected button "+id+", found "+str(game.hud.buttons.map(func(b):return b[1])))

func frames(n:=3)->void:
 for i in n:await RenderingServer.frame_post_draw

func shot(id:String)->void:
 game.hud.pointer=Vector2(1565,670)
 game.hud.expire=0
 game.hud.queue_redraw()
 await frames(5)
 save_picture(id)

func measure()->void:
 var viewport:=get_viewport().get_viewport_rid()
 RenderingServer.viewport_set_measure_render_time(viewport,true)
 await frames(35)
 var rows:=["us,dt_us,steps,sim_packet_us,render_cpu_ms,render_gpu_ms"]
 var start:=Time.get_ticks_usec()
 var prev:=start
 var n:=0
 var t0:int=game.s.step
 while prev-start<(1600000 if quick else 16000000):
  await RenderingServer.frame_post_draw
  var now:=Time.get_ticks_usec()
  var cpu:=RenderingServer.viewport_get_measured_render_time_cpu(viewport)
  var gpu:=RenderingServer.viewport_get_measured_render_time_gpu(viewport)
  rows.append("%d,%d,%d,%d,%.4f,%.4f"%[now-start,now-prev,game.steps,game.cpu_usec,cpu,gpu])
  n+=1
  prev=now
 check(n>0 and game.s.step>t0 and game.s.status==0 and not game.paused,"combat progressed from step %d"%t0)
 var file:=FileAccess.open(out+"native-frames.csv",FileAccess.WRITE)
 file.store_string("\n".join(rows)+"\n")
 file.close()
 print("MEASURE frames=",n," ms=",(prev-start)*.001," sim steps=",game.s.step-t0," FPS=",n*1000000./(prev-start),
  " allies=",game.s.allies," enemies=",game.s.foes)
 await shot("native-combat")

func hotkey(code:Key,ctrl:=false,shift:=false)->void:
 var e:=InputEventKey.new()
 e.pressed=true
 e.keycode=code
 e.ctrl_pressed=ctrl
 e.shift_pressed=shift
 game._input(e)
