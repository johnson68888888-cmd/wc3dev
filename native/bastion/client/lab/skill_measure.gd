# Run the same 1080p lab route on either build. Skip no slow frames, exclude capture and world setup.
extends "res://lab/qa.gd"
const Book=preload("res://skills/book.gd")
const ROUTE=["pillar","tide","rain","storm","current","dash","ink"]
const RATE=60.
var sink:FileAccess
var target:RID
var last:=0
var first:=0

func pipelines()->int:
 return RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_DRAW)

func run(host,path:String)->void:
 game=host
 folder=path
 await settled()
 var lab=game.lab
 target=get_viewport().get_viewport_rid()
 RenderingServer.viewport_set_measure_render_time(target,true)
 Engine.max_fps=0
 sink=FileAccess.open(folder.path_join("frames.csv"),FileAccess.WRITE)
 sink.store_line("skill,phase,frame,interval_us,view_us,renderer_us,gpu_us,draws,triangles")
 lab.bare=true
 lab.queue_redraw()
 if OS.get_cmdline_user_args().has("battle") and lab.skills.get("studio")==true:lab.act("studio")
 first=pipelines()
 last=first
 for i in ROUTE.size():
  if i:
   lab.choose(lab.book.size()-1,0,i)
   await settled()
  if OS.get_cmdline_user_args().has("matched"):
   game.world.stand(Vector2(.1,-3.8),25.,.23,-.27)
   game.world.zoom=25.
   game.world.camera_update()
  await measure(lab.skills,ROUTE[i])
 sink.close()
 print("MEASURED skills ",get_viewport().size," pipelines on draw ",last-first," start ",first)
 game.shutdown(0)

func measure(view,key:String)->void:
 var life:float=Book.ROWS[key].life
 var clock:=Time.get_ticks_usec()
 var n:=ceili(life*RATE)
 for j in n*2:
  var t:=j%n/RATE
  var start:=Time.get_ticks_usec()
  view.fixed=t
  view.draw_at(t)
  var view_us:=Time.get_ticks_usec()-start
  await RenderingServer.frame_post_draw
  var now:=Time.get_ticks_usec()
  var warmed:=pipelines()
  if warmed>last:
   print("COMPILE ",key," frame=",j," draws=",warmed-last)
   last=warmed
  var cpu:=RenderingServer.viewport_get_measured_render_time_cpu(target)
  var gpu:=RenderingServer.viewport_get_measured_render_time_gpu(target)
  var draws:=Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)
  var triangles:=Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)
  sink.store_line("%s,%d,%d,%d,%d,%d,%d,%d,%d"%[key,int(j>=n),j%n,now-clock,view_us,cpu*1000,gpu*1000,draws,triangles])
  clock=now
 sink.flush()
