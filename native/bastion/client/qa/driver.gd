# Common checks, input and captures for packaged tests.
extends Node

const Ids=preload("res://identity.gd")
var game
var out:String
var failed:=0
var quick:=false

func check(ok:bool,what:String)->void:
 print("PASS " if ok else "FAIL ",what)
 if not ok:failed+=1

func click(p:Vector2,button:=MOUSE_BUTTON_LEFT)->void:
 var e:=InputEventMouseButton.new()
 e.position=p
 e.button_index=button
 e.pressed=true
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
 check(false,"missing button "+id)

func frames(n:=3)->void:
 for i in n:await RenderingServer.frame_post_draw

func shot(id:String)->void:
 game.hud.pointer=Vector2(1565,670)
 game.hud.expire=0
 game.hud.queue_redraw()
 await frames(5)
 var image:=get_viewport().get_texture().get_image()
 check(image.save_jpg(out+id+".jpg",.965)==OK,id+" "+str(image.get_size()))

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
 var file:=FileAccess.open(out+"native-frames.csv",FileAccess.WRITE)
 file.store_string("\n".join(rows)+"\n")
 file.close()
 print("MEASURE frames=",n," ms=",(prev-start)*.001," sim steps=",game.s.step-t0," FPS=",n*1000000./(prev-start),
  " allies=",game.s.allies," enemies=",game.s.foes)
 await shot("native-combat")

func hotkey(code:Key)->void:
 var e:=InputEventKey.new()
 e.pressed=true
 e.keycode=code
 game._input(e)
