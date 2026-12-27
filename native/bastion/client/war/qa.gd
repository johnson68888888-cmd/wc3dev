# Capture all five contacts by driving the menu and camera, then run the normal AI from the same formation.
extends "res://qa.gd"
var w
var args:=OS.get_cmdline_user_args()

func key(code:Key)->void:
 var e:=InputEventKey.new()
 e.pressed=true
 e.keycode=code
 game._input(e)

func run(host,path:String)->void:
 game=host
 out=path+"/"
 quick=args.has("quick")
 await frames()
 if not args.has("siegebench"):await shot("native-menu")
 action("siege")
 await frames()
 if not args.has("siegebench"):await shot("war-menu")
 action("invasion" if args.has("battle") else "five")
 for i in 100:
  await frames(1)
  if game.mode=="battle":break
 if game.mode!="battle":
  check(false,"open siege")
  game.shutdown(1)
  return
 w=game.world
 await frames(8)
 check(game.s.allies==4000 and game.s.foes==10000 and game.s.war.actors.size()==5,"10000 + 4000 + 5")
 if args.has("siegebench"):
  game.controls.action("all")
  await profile()
 else:
  await visual_review()
 print("CALAMITY QA failures=",failed)
 game.shutdown(0 if not failed else 1)

func advance(n:int)->void:
 game.sim.advance(n)
 game.refresh(true)
 w.voices.sync(game.s,false,1.)
 await frames(3)

func visual_review()->void:
 check(game.paused and game.s.step==0 and game.s.war.rites.size()==5,"synchronized start")
 game.controls.action("all")
 await frames()
 check(game.s.count==4000,"all selected")
 await shot("war-start")
 var initial:String=game.sim.snapshot()
 var order:=[4,2,1,0,3]
 var deadlines:=[53,53,49,59,46]
 for i in 5:
  var j:int=order[i]
  var due:int=deadlines[j]
  if due>game.s.step:await advance(due-int(game.s.step))
  action("boss"+str(j))
  await frames(4)
  check(game.hud.follow==j and w.curses.markers>0,"effects "+str(j))
  await shot("war-"+str(j))
  key(KEY_F10)
  await shot("war-clean-"+str(j))
  check(not w.signs.rings.visible and not w.signs.bars.visible,"clean field")
  key(KEY_F10)
  key(KEY_F4)
  await frames()
  if i==1:
   await shot("war-combined")
   check(game.save_game(),"save five")
   var before:String=game.sim.snapshot()
   await advance(12)
   check(game.restore_game() and game.sim.snapshot()==before,"read five")
   game.enter()
   await frames(4)
 await advance(11)
 await shot("war-impact")
 print("CONTACTS ",game.s.war.strikes," WOUNDS ",game.s.war.wounds)
 check(game.s.war.wounds.all(func(v):return v>0),"all five deal damage")
 check(w.voices.cache.keys().any(func(k):return k.begins_with("calamity:")),"spatial voice slices")
 check(game.sim.restore(initial),"reset")
 game.enter()
 key(KEY_F10)
 await advance(49)
 await shot("war-clear")
 key(KEY_F10)
 game.menu()
 await frames()
 action("siege")
 await frames()
 action("invasion")
 await frames(12)
 check(game.s.war.mode==2 and game.s.war.rites.is_empty(),"AI chooses moves")
 await advance(105)
 check(game.s.war.strikes.any(func(v):return v>0),"unscripted damage")
 await shot("war-natural")

func profile()->void:
 var viewport:=get_viewport().get_viewport_rid()
 RenderingServer.viewport_set_measure_render_time(viewport,true)
 var mode:="natural" if args.has("battle") else "five"
 var start:String=game.sim.snapshot()
 for i in range(0,132,3):await advance(3)
 check(game.sim.restore(start),"reset after shader warmup")
 game.enter()
 if args.has("clean"):key(KEY_F10)
 await frames(40)
 var rows:=["us,dt_us,steps,sim_packet_us,render_cpu_ms,render_gpu_ms,tick,army,enemies,casts"]
 var t0:=Time.get_ticks_usec()
 var last:=t0
 game.paused=false
 game.reset_window()
 while last-t0<(6100000 if quick else 16000000):
  await RenderingServer.frame_post_draw
  var now:=Time.get_ticks_usec()
  var cpu:=RenderingServer.viewport_get_measured_render_time_cpu(viewport)
  var gpu:=RenderingServer.viewport_get_measured_render_time_gpu(viewport)
  rows.append("%d,%d,%d,%d,%.4f,%.4f,%d,%d,%d,%d"%[now-t0,now-last,game.steps,game.cpu_usec,cpu,gpu,game.s.step,game.s.allies,game.s.foes,game.s.war.rites.size()])
  last=now
 game.paused=true
 var file:=FileAccess.open(out+mode+"-frames.csv",FileAccess.WRITE)
 file.store_string("\n".join(rows)+"\n")
 file.close()
 print("PROFILE ",mode," frames=",rows.size()-1," step=",game.s.step," us=",last-t0," soldiers=",game.s.allies," enemies=",game.s.foes)
 print("CONTACTS ",game.s.war.strikes," WOUNDS ",game.s.war.wounds)
 check(game.s.step>=120 and game.s.war.wounds.all(func(v):return v>0),"active simulation")
 await shot("war-"+mode+"-end")
