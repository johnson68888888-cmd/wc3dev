# Keys, pointer paths, assignment, saved intent and a separate full-army maneuver.
extends "res://frontier/qa.gd"

func select_area(p:Vector2,q:Vector2)->void:
 var e:=InputEventMouseButton.new()
 e.button_index=MOUSE_BUTTON_LEFT
 e.position=p
 e.pressed=true
 game._input(e)
 var move:=InputEventMouseMotion.new()
 move.position=q
 game._input(move)
 e.pressed=false
 e.position=q
 game._input(e)

func commands()->void:
 action("new")
 await frames()
 action("arena")
 if not await battle():return
 var w=game.world
 await centre(Vector2(0.,6.),19.)
 await delegation()
 await grouping(w)
 await routes(w)
 var units:PackedFloat32Array=game.sim.batch(Ids.unit("walker-a"))
 var target:=Vector2(units[3],units[11])
 await centre(target,15.)
 var p:Vector2=w.pixel(target,.6)
 click(p)
 await frames()
 check(game.s.orders.inspect!=null and game.s.count==0,"enemy card")
 await shot("order-examine")
 hotkey(KEY_9)
 await frames()
 check(game.s.count==4,"recall attackers, found %d"%game.s.count)
 await centre(target,15.)
 p=w.pixel(target,.6)
 click(p,MOUSE_BUTTON_RIGHT)
 await frames()
 check(not game.s.orders.line.is_empty() and game.s.orders.line[0][0]=="focus",
  "right click attack, found "+str(game.s.orders.line))
 hotkey(KEY_A)
 var move:=InputEventMouseMotion.new()
 move.position=Vector2(992,488)
 game._input(move)
 await frames()
 await frames(3)
 save_picture("order-attack")
 click(p,MOUSE_BUTTON_RIGHT)
 check(game.hud.intent.is_empty(),"cancel target")
 hotkey(KEY_A)
 click(w.pixel(target+Vector2(4.,2.)))
 check(not game.s.orders.line.is_empty() and game.s.orders.line[0][0]=="assault",
  "attack ground, found "+str(game.s.orders.line))
 game.menu()
 await frames()

func delegation()->void:
 check(game.s.deputy.count(true)==0,"deputy is opt-in")
 action("deputy")
 await frames()
 for i in 5:
  action("duty"+str(i))
  await frames()
  check(game.s.deputy[i],"delegate "+game.hud.TITLES[i])
 await shot("deputy")
 for i in 5:
  action("duty"+str(i))
  await frames()
 check(game.s.deputy.count(true)==0,"dismiss deputy")
 action("deputy")
 await frames()

func grouping(w)->void:
 var one:=Vector2(-1.,w.rules.distance)
 var first:Vector2=w.pixel(one,.75)
 click(first)
 await frames()
 check(game.s.count==1,"pick projected body")
 hotkey(KEY_1,true)
 await frames()
 check(game.s.orders.groups[0]==1,"bind one")
 click(first,MOUSE_BUTTON_LEFT,false,true)
 await frames()
 check(game.s.count==4,"double click class")
 select_area(w.pixel(one+Vector2(-.55,-1.45)),w.pixel(one+Vector2(1.4,.55)))
 await frames()
 check(game.s.count==2,"box projected two")
 hotkey(KEY_2,true)
 await frames()
 check(game.s.orders.groups[1]==2,"bind pair")
 hotkey(KEY_A,true)
 hotkey(KEY_9,true)
 hotkey(KEY_1)
 await frames()
 check(game.s.count==1 and game.speed==1,"recall instead of speed")
 hotkey(KEY_2,false,true)
 await frames()
 check(game.s.orders.groups[1]>=2 and game.s.count==1,"Shift adds to the squad")
 action("squad9")
 await frames()
 check(game.s.count==4,"recall from strip")

func routes(w)->void:
 hotkey(KEY_M)
 check(game.hud.intent=="move","move cursor")
 click(w.pixel(Vector2(6.,6.)))
 click(w.pixel(Vector2(6.,9.)),MOUSE_BUTTON_RIGHT,true)
 hotkey(KEY_P)
 click(w.pixel(Vector2(-6.,9.)),MOUSE_BUTTON_LEFT,true)
 await frames()
 var route:Array=game.s.orders.line
 check(route.size()==3 and route[-1][0]=="patrol","queue destinations")
 await shot("order-chain")
 check(game.save_game(),"save march")
 await play(60)
 var end:String=game.sim.snapshot()
 hotkey(KEY_L)
 await frames()
 await play(60)
 check(game.sim.snapshot()==end,"load moving formation")
 await play(90)
 check(game.s.orders.line.size()==2 and game.s.orders.line[0][0]=="patrol","patrol loop")
 hotkey(KEY_H)
 await frames()
 check(game.s.orders.line.is_empty() and game.s.unit.hold,"cancel all segments")
 hotkey(KEY_S)
 hotkey(KEY_PERIOD,false,true)
 await frames()
 check(game.s.count==4,"idle army")
 await play(2)

func swivel()->void:
 if not await enter(5,false):return
 var w=game.world
 var site:Dictionary=w.field.monuments.rows[7]
 var p:=Vector2(site.x,site.z)
 await centre(p,26.)
 var e:=InputEventMouseButton.new()
 e.button_index=MOUSE_BUTTON_MIDDLE
 e.position=Vector2(800.,408.)
 e.pressed=true
 e.ctrl_pressed=true
 game._input(e)
 var move:=InputEventMouseMotion.new()
 move.relative=Vector2(217.,-65.)
 move.position=e.position+move.relative
 move.ctrl_pressed=true
 game._input(move)
 e.pressed=false
 game._input(e)
 await frames()
 check(absf(w.bearing)>1.48 and w.tilt<-.23,"rotate and tilt")
 check(w.field.monuments.pick(w.pixel(p,2.))==7,"side pick")
 var yaw:float=w.bearing
 await shot("order-orbit")
 check(game.save_game(),"save camera")
 hotkey(KEY_HOME)
 check(w.bearing==0. and w.tilt==0.,"reset view")
 hotkey(KEY_L)
 await frames()
 check(absf(w.bearing-yaw)<.0001 and w.tilt<-.23,"restore camera")
 game.controls.action("home")
 await frames()
 var pos:PackedFloat32Array=game.sim.batch(Ids.unit("ranger-unit"))
 var h:=Vector2(pos[3],pos[11])
 click(w.pixel(h,.84))
 await frames()
 check(game.s.count==1,"rotated body pick")
 select_area(Vector2(360,140),Vector2(1130,620))
 await frames()
 check(game.s.count==4,"rotated selection")
 action("north")
 await frames()
 check(w.bearing==0. and w.tilt==0.,"north button")
 game.menu()
 await frames()

func turn()->void:
 action("siege")
 await frames()
 action("mass")
 if not await battle():return
 await frames(6)
 hotkey(KEY_A,true)
 hotkey(KEY_5,true)
 await frames()
 var w=game.world
 check(game.s.count==4000 and game.s.orders.groups[4]==4000 and game.s.foes==10000,"bind all in melee")
 var vp:=get_viewport().get_viewport_rid()
 RenderingServer.viewport_set_measure_render_time(vp,true)
 var rows:=["frame,dt_us,request_us,advance_packet_us,draw_cpu_ms,draw_gpu_ms,allies,enemies"]
 var last:=Time.get_ticks_usec()
 var orders:=0
 for j in 160:
  var at:=Time.get_ticks_usec()
  if j%40==0:
   hotkey(KEY_M)
   var p:=Vector2(26.,0.).rotated(j*TAU/160.)
   click(w.pixel(p))
   if game.s.orders.line.size()==1:orders+=1
  var sent:=Time.get_ticks_usec()
  game.sim.advance(1)
  var elapsed:=Time.get_ticks_usec()-sent
  game.refresh(true)
  await frames(1)
  var now:=Time.get_ticks_usec()
  var cpu:=RenderingServer.viewport_get_measured_render_time_cpu(vp)
  var gpu:=RenderingServer.viewport_get_measured_render_time_gpu(vp)
  rows.append("%d,%d,%d,%d,%.4f,%.4f,%d,%d"%[j,now-last,sent-at,elapsed,cpu,gpu,game.s.allies,game.s.foes])
  last=now
 var file:=FileAccess.open(out+"order-turns.csv",FileAccess.WRITE)
 file.store_string("\n".join(rows)+"\n")
 file.close()
 check(orders==4 and game.s.step==160,"four turns over 160 fixed steps")
 await shot("order-mass")

func run(host,path:String)->void:
 game=host
 out=path+"/"
 await frames(5)
 await commands()
 await swivel()
 await turn()
 print("ORDER QA failures=",failed)
 game.shutdown(0 if not failed else 1)
