# Exercise the shipped UI and simulation together. Always use a separate save slot.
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

func run(host,path:String)->void:
 game=host
 out=path+"/"
 quick=OS.get_cmdline_user_args().has("quick")
 if OS.get_cmdline_user_args().has("spells"):
  await trials()
  print("HERO QA failures=",failed)
  game.shutdown(0 if not failed else 1)
  return
 await shot("native-menu")
 action("new")
 await frames()
 action("arena")
 for _n in 100:
  await frames(1)
  if game.mode=="battle":break
 if game.mode!="battle":
  check(false,"boot")
  get_tree().quit(1)
  return
 game.paused=true
 var w=game.world
 var sim=game.sim
 check(game.s.gold==300 and game.s.wood==180 and game.s.allies==4,"opening")
 await shot("native-open")
 check(game.s.step==0,"pause excludes wall time")
 game.controls.action("speed4")
 game.tick(1.)
 check(game.speed==3 and game.s.step==5 and game.debt==95.,"5x debt guard")
 game.set_speed(1)
 game.debt=0.
 game.reset_window()
 await frames()
 action("build"+str(Ids.site("barracks")))
 click(w.pixel(Vector2(6.,1.)))
 await frames()
 check(game.s.sites.size()==2 and game.s.gold==180,"barracks click")
 if game.s.sites.size()==2:
  sim.advance(242)
  game.refresh(true)
  # The page shows the building once it is clicked, as after any placement.
  click(w.pixel(Vector2(6.,1.),1.))
  await frames()
  action("train"+str(Ids.unit("ranger-unit")))
  await frames()
  action("train"+str(Ids.unit("guardsman")))
  check(game.selected().queue.size()==2,"training")
  click(w.pixel(Vector2(4.,6.)),MOUSE_BUTTON_RIGHT)
  await shot("native-train")
  check(game.save_game() and game.save_game(),"save and overwrite")
  var fixed:String=sim.snapshot()
  sim.advance(120)
  check(game.restore_game() and sim.snapshot()==fixed,"load roundtrip")
  sim.advance(320)
  game.refresh(true)
  check(game.s.allies==6,"two soldiers")
  game.controls.action("tab0")
  await frames()
  action("build"+str(Ids.site("house")))
  click(w.pixel(Vector2(-6.5,1.5)))
  sim.advance(210)
  game.refresh(true)
  await frames()
  action("build"+str(Ids.site("tower")))
  click(w.pixel(Vector2(-3.,-5.)))
  sim.advance(280)
  game.refresh(true)
  check(game.s.sites.size()==4,"house and tower")
  await shot("native-city")
  game.controls.action("all")
  click(w.pixel(Vector2(-2.,6.2)),MOUSE_BUTTON_RIGHT)
  sim.advance(65)
  game.refresh(true)
  var guards:PackedFloat32Array=sim.batch(Ids.unit("guardsman"))
  var lead:=Vector2(guards[3],guards[11])
  check(game.s.count==6 and lead.distance_to(Vector2(-2.,6.2))<.3,"move order")
  var ranger:=Vector2(game.s.unit.x,game.s.unit.z)
  check(ranger.distance_to(lead)>1. and ranger.distance_to(lead)<3.6 and game.s.orders.line.is_empty(),"rear rank")
  game.order({"op":"skip"})
  sim.advance(690)
  game.refresh(true)
  w.zoom=43.
  game.controls.aim()
  await shot("native-wave")
  sim.advance(420)
  game.refresh(true)
  check(game.s.kills>0 and game.s.wave==1,"wave combat")
 await heroes()
 game.menu()
 await frames()
 action("siege")
 await frames()
 action("mass")
 await frames(10)
 game.paused=true
 check(game.s.heavy and game.s.step==0 and game.s.allies==4000 and game.s.foes==10000,"14000 actors")
 game.controls.action("all")
 await frames(12)
 await shot("native-army")
 print("MEASURE console us=",game.hud.draw_us)
 game.controls.action("roster"+str(Ids.unit("ranger-unit")))
 check(game.s.count==1000,"roster")
 game.controls.action("all")
 game.paused=false
 game.reset_window()
 await measure()
 print("NATIVE QA failures=",failed)
 game.shutdown(0 if failed==0 else 1)

func heroes()->void:
 game.menu()
 await frames()
 # The newest save is offered beside the launch button.
 action("new")
 await frames(4)
 action("load")
 await frames(8)
 check(game.mode=="battle" and game.s.step==247 and game.s.sites.size()==2,"continue from menu")
 var w=game.world
 var sim=game.sim
 sim.advance(320)
 game.refresh(true)
 game.controls.action("tab0")
 await frames()
 action("build"+str(Ids.site("altar")))
 click(w.pixel(Vector2(-6.5,1.5)))
 sim.advance(320)
 game.refresh(true)
 await frames()
 check(game.s.sites.size()==3,"altar")
 if game.s.sites.size()!=3:return
 var altar:String=sim.snapshot()
 for i in Ids.heroes:
  check(sim.restore(altar),"restore altar")
  game.enter()
  await frames()
  action("train"+str(i))
  sim.advance(184)
  game.refresh(true)
  game.controls.action("hero")
  check(game.s.hero==float(i) and game.s.count==1,"hero "+str(i))
  if game.s.unit!=null:
   var hero=game.s.unit
   game.order({"op":"move","p":[hero.x+2.,hero.z+2.5],"kind":"move"})
   sim.advance(32)
   game.refresh(true)
   game.controls.action("hero")
  w.zoom=11.5
  game.controls.aim()
  await shot("native-hero"+str(i))
  action("learn0")
  await frames()
  check(game.s.leader.learned[0]==1 and game.s.leader.points==0,"learn, hero "+str(i))
  click(game.hud.cell(8).get_center(),MOUSE_BUTTON_RIGHT)
  check(game.s.leader.auto[0],"autocast enabled")
  click(game.hud.cell(8).get_center(),MOUSE_BUTTON_RIGHT)
  check(not game.s.leader.auto[0],"autocast disabled")
  action("skill0")
  if i in [Ids.unit("ranger"),Ids.unit("frost-knight")]:click(w.pixel(Vector2(game.s.leader.x+3.,game.s.leader.z)))
  check(game.s.leader.locked and game.s.leader.cd[0]>0,"cast, hero "+str(i))
  sim.advance(7)
  game.refresh(true)
  await shot("native-cast"+str(i))
  game.controls.action("talents")
  await shot("native-gifts"+str(i))

func trials()->void:
 for i in 4:
  await frames(4)
  action("choose")
  await frames()
  if i==0:await shot("training-hall")
  action("drill"+str(Ids.heroes[i]))
  for j in 50:
   await frames(1)
   if game.mode=="battle":break
  if game.mode!="battle":
   check(false,"open trial")
   return
  var w=game.world
  var sim=game.sim
  await frames(5)
  check(game.s.leader.level==10 and game.paused and game.s.foes>70,"start trial %d"%i)
  game.controls.action("talents")
  await frames()
  # The first press marks a talent, the second takes it.
  action("pick0")
  await frames()
  check(game.s.leader.gifts[0]==null,"one press only marks a talent")
  action("pick0")
  await frames()
  check(game.s.leader.gifts[0]==0,"talent")
  await shot("talents-"+str(i))
  game.controls.action("talents")
  await frames()
  var start:String=sim.snapshot()
  for slot in [0,1,4]:
   check(sim.restore(start),"replay setup")
   game.enter()
   await frames()
   var event:=InputEventKey.new()
   event.keycode=game.Prefs.key("skill%d"%slot)
   event.pressed=true
   game._input(event)
   if game.hud.casting>=0:
    var target:Vector2=w.pixel(Vector2(4.6,13.75))
    game.hud.pointer=target
    game.hud.queue_redraw()
    await frames()
    click(target)
   var key:String=w.rules.champion.spells[i*5+slot].key
   check(game.s.leader.cast==i*5+slot and game.s.leader.cd[slot]>0,"hotkey "+key)
   var count:=12
   if key=="frostwyrm":count=36
   elif key=="flare":count=27
   elif key=="dash":count=5
   elif key=="pierce":count=6
   elif key=="raiseghoul":count=27
   for j in count:
    sim.advance(1)
    game.refresh(true)
    await frames(1)
   await shot("spell-"+key)
   if key=="frostwyrm":
    check(w.visual.dragon.visible and w.visual.jaw.length()>0. and w.visual.rites.live.gust>=1,"jaw to impact")
    sim.advance(18)
    game.refresh(true)
    await shot("spell-fly")
   if key=="bladestorm":
    w.voices.sync(game.s,false,1.)
    check(w.voices.rotor.playing,"storm loop")
    sim.advance(100)
    game.refresh(true)
    await frames()
    check(not w.voices.rotor.playing,"storm loop ends")
  game.menu()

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
 print("MEASURE frames=",n," ms=",(prev-start)*.001," sim steps=",game.s.step-t0," FPS=",n*1000000./(prev-start)," allies=",game.s.allies," enemies=",game.s.foes)
 await shot("native-combat")
