# Identical opening state and 16-second clock on either side of the worker migration.
extends "res://war/qa.gd"
const HEAD="us,dt_us,steps,sim_packet_us,render_cpu_ms,render_gpu_ms,tick,army,enemies,casts," + \
 "main_us,refresh_us,frame_id,hud_us,panel_us,shown"

func run(host,path:String)->void:
 if args.has("frames"):
  var suite=preload("res://qa/frame_run.gd").new()
  add_child(suite)
  await suite.run(host,path)
  return
 game=host
 out=path+"/"
 await frames()
 var council:=args.has("eight")
 var mass:=args.has("mass") or council
 var mode:="native" if mass else ("natural" if args.has("battle") else "five")
 if council:mode="eight"
 # The launcher shows these entries on one of its pages only.
 if not mass:
  game.controls.action("siege")
  await frames()
 game.controls.action("mass" if mass else ("five" if mode=="five" else "invasion"))
 if not await battle():
  game.shutdown(1)
  return
 if council:
  check(game.sim.commanders(),"eight active AI cities")
  game.enter()
 w=game.world
 await frames(8)
 game.controls.action("all")
 var start:String=game.sim.snapshot()
 for i in range(0,132,3):await advance(3)
 check(game.sim.restore(start),"restore warmup seed")
 # As in the lobby, keep tick() from consuming the launch receipt before launch_world().
 game.mode="loading"
 var resumed:bool=await game.launch_world({"mode":"resume"})
 check(resumed,"worker owns restored world")
 if not resumed or not game.threaded:
  game.shutdown(1)
  return
 game.enter()
 await frames(40)
 check(game.s.step==0 and friendly_force()==4000 and game.s.foes==10000,"full army")
 if council:check(game.s.company.allies.size()==8,"all eight cities")
 check(game.s.count==4000 and not w.muted and not w.hide_marks,"selected, bars and audio")
 check(game.s.war.actors.size()==(0 if mass else 5) and game.speed==1,"roster and speed")
 await profile_frames(mode,mass)
 print("PROFILE failures=",failed)
 game.shutdown(0 if not failed else 1)

func profile_frames(mode:String,mass:bool)->void:
 var vp=get_viewport()
 var pixels:=Vector2i(vp.get_texture().get_size()) if not headless() else Vector2i.ZERO
 var window:=DisplayServer.window_get_size()
 var vsync:=DisplayServer.window_get_vsync_mode()
 print("GPU test pixels=",pixels," window=",window," cap=",Engine.max_fps," vsync=",vsync," UI=",
  vp.get_visible_rect().size)
 check(pixels.y>=2150 and window.y>=2150 and not Engine.max_fps and (vsync==DisplayServer.VSYNC_DISABLED
  or OS.get_cmdline_user_args().has("paced")),"uncapped 4K")
 var rid:=vp.get_viewport_rid()
 RenderingServer.viewport_set_measure_render_time(rid,true)
 var rows:=[HEAD]
 await frames(15)
 var serial:=0
 game.sim.profile(true)
 game.paused=false
 game.reset_window()
 var t0:=Time.get_ticks_usec()
 var last:=t0
 while last-t0<16000000:
  await RenderingServer.frame_post_draw
  var now:=Time.get_ticks_usec()
  var cpu:=RenderingServer.viewport_get_measured_render_time_cpu(rid)
  var gpu:=RenderingServer.viewport_get_measured_render_time_gpu(rid)
  if game.steps:serial+=1
  rows.append("%d,%d,%d,%d,%.4f,%.4f,%d,%d,%d,%d,%d,%d,%d,%d,%d,%.4f"%[
   now-t0,now-last,game.steps,game.cpu_usec,cpu,gpu,game.s.step,friendly_force(),
   game.s.foes,game.s.war.rites.size(),game.main_us,game.refresh_us,serial,game.hud.draw_us,game.hud.panel_us, \
    game.shown])
  game.hud.draw_us=0
  game.hud.panel_us=0
  last=now
 game.paused=true
 game.sim.profile(false)
 write_rows(mode+"-frames.csv","\n".join(rows)+"\n")
 if await wait_for(func():return not game.sim.costs().is_empty(),"worker profile drain"):
  write_rows(mode+"-steps.csv",game.sim.costs())
 print("PROFILE ",mode," frames=",rows.size()-1," step=",game.s.step," soldiers=",friendly_force()," enemies=",
  game.s.foes)
 check(game.s.step>=316 and (mass or all_hit()),"full-speed simulation")
 await shot(mode+"-end")

func friendly_force()->int:
 if not game.s.company.multiple:return int(game.s.allies)
 var n:=0
 for c in game.s.company.allies:n+=int(c.men)
 return n

func write_rows(filename:String,data:String)->void:
 var stream:=FileAccess.open(out+filename,FileAccess.WRITE)
 stream.store_string(data)
 stream.close()
