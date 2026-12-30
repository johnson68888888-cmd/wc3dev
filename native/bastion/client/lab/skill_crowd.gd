# Test unassigned casts in a native mass-attack snapshot, separately from the moving stage and the cost of simulation.
extends "res://lab/qa.gd"
const Book=preload("res://skills/book.gd")
const Bank=preload("res://skills/library.gd")
const Motion=preload("res://skills/motion.gd")
const Score=preload("res://skills/sequence.gd")
const PEAK={"pillar":.54,"tide":2.21,"rain":1.05,"storm":1.14,"current":1.04,"dash":1.52,"ink":1.52,
 "quake":1.075,"gravity":1.74,"aegis":1.34,"bloom":1.88,"sunshot":1.16,"chains":.91,
 "tempest":1.74,"glacier":2.29,"firestorm":1.93,"gate":2.33,"briar":1.91,"rift":.624,"seraph":1.71,"bloodmoon":1.41,
 "mirage":.456,"glaive":1.172,"riposte":.875,"brand":1.497,"miasma":1.843,"salvo":2.154,"banner":1.865,
 "rewind":2.26,"phoenix":2.721}
const LEVEL=[0,1,6,7,8,9,13,21,30]
const Fields=preload("res://lab/aura_crowd.gd")
const Retinue=preload("res://lab/retinue/mass.gd")
var extra:Retinue
var auras:Fields
var levels:=LEVEL
var keys:=PEAK.keys()
const TIMES=185
var bank
var sink:FileAccess
var view:RID
var where:=Vector2(-45.,-2.)
var units:=0

func prepare_mass(host,path:String,frozen:bool)->bool:
 game=host
 folder=path
 await settled()
 game.lab.bare=true
 game.lab.queue_redraw()
 game.lab.skills.select("",false)
 game.mode="loading"
 if not await game.launch_world(game.mission("mass")):return false
 game.enter()
 game.world.muted=true
 game.paused=true
 game.world.silence()
 if frozen and not await stage():return false
 bank=Bank.new()
 game.world.add_child(bank)
 var args:=OS.get_cmdline_user_args()
 if args.has("new") or args.has("pets") or args.has("orders"):
  extra=Retinue.new()
  bank.sea=false
 await bank.prepare(game.world)
 if extra:
  extra.setup(bank,where,args.has("pets"),args.has("orders"))
  levels=extra.levels()
 if not OS.get_cmdline_user_args().has("wings") and not OS.get_cmdline_user_args().has("auras"):
  bank.bind_echo("runner",["guardsman"],Vector2(20.,39.),Vector2(.0,19.))
 if OS.get_cmdline_user_args().has("auras"):
  auras=Fields.new()
  auras.setup(bank,where)
  levels=Fields.LOADS
 print("CROWD pixels=",get_viewport().size," cap=",Engine.max_fps," vsync=",DisplayServer.window_get_vsync_mode())
 view=get_viewport().get_viewport_rid()
 RenderingServer.viewport_set_measure_render_time(view,true)
 return true

func run(host,path:String)->void:
 await frozen_battle(host,path)

func frozen_battle(host,path:String)->void:
 if not await prepare_mass(host,path,true):
  push_error("Cannot start the mass practice battle")
  host.shutdown(1)
  return
 sink=FileAccess.open(folder.path_join("crowd.csv"),FileAccess.WRITE)
 sink.store_line("zoom,casts,pass,frame,interval_us,prepare_us,gpu_us,draws,triangles")
 for zoom in [29.,64.]:
  game.world.stand(where,zoom,.19,-.074)
  game.world.camera_update()
  game.refresh(true)
  game.world.animate(0.)
  for i in 13:
   submit(levels[-1],i*.05)
   await RenderingServer.frame_post_draw
  for count in levels:
   submit(count,.22)
   await get_tree().process_frame
   await shot("z%d-%d"%[zoom,count])
  for turn in 2:
   for i in levels.size():
    await measure(zoom,levels[i if turn==0 else -1-i],turn)
 bank.begin()
 bank.finish()
 sink.close()
 if bank.overflow or units<1000:
  failures+=1
  push_error("Check the mass scene and the effect cap")
 print("CROWD units=",units," step=",game.s.step," saturated=",bank.overflow," failures=",failures)
 game.shutdown(1 if failures else 0)

func stage()->bool:
 game.mode="loading"
 # Freeze identical fighters, ground, shadows and impacts for every A/B pair.
 var goal:=280
 var wait_until:=Time.get_ticks_msec()+30000
 while game.s.step<goal:
  var reply:int=game.sim.receive()
  if reply<0 or Time.get_ticks_msec()>wait_until:return false
  if reply&2:game.sim.receipts()
  if reply&1:game.refresh(false,true)
  var left:int=goal-game.s.step-game.sim.outstanding()
  if left>0:game.sim.schedule(mini(5,left))
  await get_tree().process_frame
 game.mode="battle"
 game.refresh(true)
 for k in game.sim.active_batches():units+=int(game.sim.batch(k).size()/16)
 print("MASS units=",units," foes=",game.s.foes," step=",game.s.step)
 return true

func submit(count:int,t:float)->void:
 if extra:
  extra.submit(bank,count,t)
  return
 if auras:
  auras.submit(bank,count,t)
  return
 bank.begin()
 for i in count:
  var id:=3 if count==1 else (7+i if count==6 else i)
  if count==8:id=13+i
  if count==9:id=21+i
  var key:String=keys[id]
  var slot:=id%7
  var row:Dictionary=Book.ROWS[key]
  var x:=0. if count==1 else -9.+6.*(slot%4)
  var z:=0. if count==1 else (-4.21 if slot<4 else 3.94)
  if id>=7:x-=row.range*.52
  var p:=Vector3(where.x+x,0.,where.y+z)
  var dest:Vector3=p+Vector3.RIGHT*row.range
  var points:=PackedVector3Array()
  if key in ["aegis","bloom"]:
   for j in 3:points.append(dest+Motion.ward_direction(j)*row.radius)
  elif key=="glaive":
   for j in 3:points.append(bank.on_ground(p.lerp(dest,.5+j*.25))+Vector3.UP*1.1)
  elif (key in Score.KEYS and key!="gate") or key in ["brand","mirage","banner","miasma"]:
   for j in 3:points.append(Score.root(bank,dest,row.radius,j)+Vector3.UP*1.1)
  var tag:="runner" if key in ["dash","ink"] else ""
  bank.cast(key,p,dest,row.radius,PEAK[key]+t,937+id*37,Color.WHITE,-1.,Vector3.INF,Vector3.INF,points,tag)
 bank.finish()

func measure(zoom:float,count:int,turn:int)->void:
 var clock:=Time.get_ticks_usec()
 for i in TIMES:
  var start:=Time.get_ticks_usec()
  submit(count,(i%61)/60.)
  var cpu:=Time.get_ticks_usec()-start
  await RenderingServer.frame_post_draw
  var now:=Time.get_ticks_usec()
  var gpu:=RenderingServer.viewport_get_measured_render_time_gpu(view)
  var calls:=Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)
  var triangles:=Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)
  sink.store_line("%d,%d,%d,%d,%d,%d,%d,%d,%d"%[zoom,count,turn,i,now-clock,cpu,gpu*1000,calls,triangles])
  clock=now
 sink.flush()
