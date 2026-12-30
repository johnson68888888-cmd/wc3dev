# Rotate the visible load every eight simulation steps. Three runs cover every load at each step of battle.
extends "res://lab/skill_crowd.gd"
const LEVELS=[0,21,30]
var live_loads:=LEVELS
var turn:=0
var frames:=0
var last_count:=-1

func run(host,path:String)->void:
 if not await prepare_mass(host,path,false):
  host.shutdown(1)
  return
 if not extra:levels=Fields.ROTATE if auras else live_loads
 game.world.stand(where,32.,.19,-.074)
 game.world.zoom=32.
 game.world.camera_update()
 for a in OS.get_cmdline_user_args():
  if a.begins_with("turn="):turn=posmod(int(a.substr(5)),levels.size())
 print("MOVING ",turn," step ",game.s.step," army ",game.s.allies," foes ",game.s.foes," zoom ",game.world.zoom)
 if game.s.step!=0 or game.s.allies!=4000 or game.s.foes!=10000:failures+=1
 for j in 32:
  submit(levels[-1],j/32.)
  await RenderingServer.frame_post_draw
 sink=FileAccess.open(folder.path_join("live.csv"),FileAccess.WRITE)
 sink.store_line("step,foes,casts,transition,interval_us,prepare_us,main_us,gpu_us,draws,triangles,steps")
 await live()
 sink.close()
 await flush()

func live()->void:
 game.sim.profile(true)
 game.paused=false
 game.reset_window()
 var start:=Time.get_ticks_usec()
 var clock:=start
 while game.s.step<320 and clock-start<36000000:
  var step:=int(game.s.step)
  var count:int=levels[(floori(step/8.)+turn)%levels.size()]
  var transition:=1 if count!=last_count else 0
  last_count=count
  var before:=Time.get_ticks_usec()
  var clocked:bool=auras!=null or (extra!=null and not extra.histories.is_empty())
  submit(count,game.shown*.05 if clocked else fposmod(game.shown*.05,1.))
  var prepare_us:=Time.get_ticks_usec()-before
  await RenderingServer.frame_post_draw
  var now:=Time.get_ticks_usec()
  var gpu:=RenderingServer.viewport_get_measured_render_time_gpu(view)
  var calls:=Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)
  var triangles:=Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)
  sink.store_line("%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d"%[step,game.s.foes,count,transition,now-clock,
   prepare_us,game.main_us,gpu*1000,calls,triangles,game.steps])
  clock=now
  frames+=1
 game.paused=true
 game.sim.profile(false)
 print("CLOCK us=",clock-start," frames=",frames," step=",game.s.step," foes=",game.s.foes)

func flush()->void:
 var costs:=""
 for j in 500:
  await get_tree().process_frame
  costs=game.sim.costs()
  if costs.length():break
 var out:=FileAccess.open(folder.path_join("steps.csv"),FileAccess.WRITE)
 out.store_string(costs)
 out.close()
 submit(levels[-1],.2)
 await get_tree().process_frame
 if not OS.get_cmdline_user_args().has("no-stills"):await shot("load")
 if costs.is_empty() or game.s.step<320 or bank.overflow:failures+=1
 print("ACTIVE failures=",failures," overflow=",bank.overflow)
 game.shutdown(1 if failures else 0)
