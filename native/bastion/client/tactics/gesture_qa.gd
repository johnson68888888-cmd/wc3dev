# Route short and interrupted gestures through the same input entry as a player.
extends "res://tactics/camera_qa.gd"

func pointer_button(p:Vector2,key:int,down:bool)->void:
 game._input(Mouse.press_at(p,key,down))

func interruptions(p:Vector2)->void:
 var c=game.controls
 var ui=game.hud
 pointer_button(p,MOUSE_BUTTON_LEFT,true)
 pointer_button(p,MOUSE_BUTTON_MIDDLE,true)
 arrow(KEY_RIGHT,true)
 game._notification(NOTIFICATION_APPLICATION_FOCUS_OUT)
 var focus:Vector2=game.world.focus
 game.steer(.05)
 check(game.world.focus==focus,"held key inert during blur")
 check(not ui.drag and not c.pan,"blur releases selection and orbit")
 game._notification(NOTIFICATION_APPLICATION_FOCUS_IN)
 game.steer(.05)
 check(game.world.focus==focus,"held key must be pressed again after focus returns")
 arrow(KEY_RIGHT,false)
 c.cancel()
 pointer_button(ui.MAP.get_center(),MOUSE_BUTTON_LEFT,true)
 game._notification(NOTIFICATION_WM_MOUSE_EXIT)
 check(not c.mini_drag,"window exit ends minimap capture")
 game._notification(NOTIFICATION_WM_MOUSE_ENTER)
 c.cancel()
 game.world.stand(Vector2(0,6),19.,0.)
 c.aim()
 p=game.world.pixel(Vector2(-1.,game.world.rules.distance),.75)
 pointer_button(p,MOUSE_BUTTON_LEFT,true)
 var release:=Mouse.press_at(p,MOUSE_BUTTON_LEFT,false)
 release.canceled=true
 check(ui.drag and c.actor_at(p)>0,"armed canceled click")
 var was:int=game.s.count
 game._input(release)
 check(not ui.drag and game.s.count==was,"canceled release never selects")
 c.cancel()
 pointer_button(p,MOUSE_BUTTON_MIDDLE,true)
 check(c.pan,"middle press captured")
 c.recover_buttons()
 check(not c.pan,"lost middle release recovers on polling")
 c.cancel()
 var paused:bool=game.paused
 var e:=InputEventKey.new()
 e.keycode=KEY_QUOTELEFT
 e.pressed=true
 e.echo=true
 game._input(e)
 check(game.paused==paused,"key repeat ignored")

func selection_checks(w)->void:
 var c=game.controls
 var p:Vector2=w.pixel(Vector2(-1.,w.rules.distance),.75)
 c.clear_selection()
 c.clicked_at=Vector2.INF
 w.scape.asked=""
 w.scape.mouth.stop()
 var played:int=w.scape.played
 pointer_button(p,MOUSE_BUTTON_LEFT,true)
 pointer_button(p+Vector2(9.,8.),MOUSE_BUTTON_LEFT,false)
 check(game.s.count==1,"small slip selects at press")
 check(w.scape.played>played or w.scape.asked=="select","pick requests unit voice on release")
 click(p,MOUSE_BUTTON_LEFT,true)
 check(game.s.count==0,"quick Shift click removes one, found %d"%game.s.count)
 click(p,MOUSE_BUTTON_LEFT,true)
 check(game.s.count==1,"quick Shift click restores one")
 pointer_button(p,MOUSE_BUTTON_LEFT,true)
 pointer_button(p+Vector2(90,90),MOUSE_BUTTON_LEFT,false)
 click(p)
 check(game.s.count==1,"drag cannot prime a double click")
 click(p)
 check(game.s.count==4,"two clicks pick visible kind")
 await follow_checks(w)
 var paused:bool=game.paused
 response_checks(p)
 if paused:game.set_pause(true)
 c.clear_selection()
 pointer_button(Vector2(600,850),MOUSE_BUTTON_LEFT,true)
 check(not game.hud.drag,"console cannot start field selection")
 pointer_button(p,MOUSE_BUTTON_LEFT,false)
 interruptions(p)
 c.clear_selection()
 c.clicked_at=Vector2.INF

func response_checks(p:Vector2)->void:
 var c=game.controls
 var w=game.world
 c.looked=p
 game.hud.pointer=p
 c.looks=0
 hotkey(KEY_A)
 c.watch()
 check(c.cursor=="target","attack cursor in first frame without motion")
 click(p,MOUSE_BUTTON_RIGHT)
 c.watch()
 check(c.cursor!="target","cancel clears target cursor immediately")
 var from:=Time.get_ticks_usec()
 w.signs.orders.clear()
 click(game.hud.MAP.get_center(),MOUSE_BUTTON_RIGHT)
 var elapsed:=Time.get_ticks_usec()-from
 check(w.signs.orders.size()==1 and w.signs.orders[0][0]==Vector2.ZERO,"minimap marker in input, us="+str(elapsed))

func construction_checks(w)->void:
 var c=game.controls
 var ui=game.hud
 c.action("build"+str(Ids.site("gate")))
 hotkey(KEY_R)
 check(ui.vertical,"R rotates a planned gate")
 click(Vector2(800,400),MOUSE_BUTTON_RIGHT)
 check(ui.placing<0,"right click cancels build")
 c.action("build"+str(Ids.site("house")))
 ui.news.clear()
 var n:int=game.s.sites.size()
 click(w.pixel(Vector2.ZERO))
 check(game.s.sites.size()==n and not ui.denied.is_empty() and ui.toast==ui.denied,"explain invalid footprint")
 var spot:=free_place(Ids.site("house"),Vector2.ZERO,6.)
 click(w.pixel(spot),MOUSE_BUTTON_LEFT,true)
 check(game.s.sites.size()==n+1 and ui.snap==spot and ui.placing>=0,"snap and keep placing with Shift")
 c.cancel()

func clock_checks(speed:int)->void:
 print("CONTROL speed=",speed)
 game.sim.begin(3,game.levels[game.level].v,false)
 game.enter()
 var w=game.world
 await centre(Vector2(0.,2.),30.)
 set_clock(speed)
 motion_checks()
 await centre(Vector2(0.,6.),19.)
 await selection_checks(w)
 await centre(Vector2(0.,2.),30.)
 set_clock(speed)
 construction_checks(w)
 check(game.paused==(speed<0),"placement preserves clock")
 game.sim.encounter(Ids.unit("ranger"),1)
 game.live_qa=false
 game.enter()
 await centre(Vector2(0.,12.),30.)
 set_clock(speed)
 pointer_button(Vector2(345,140),MOUSE_BUTTON_LEFT,true)
 pointer_button(Vector2(1160,590),MOUSE_BUTTON_LEFT,false)
 check(game.s.count==13 and game.hud.picked_hero(),"mixed company with hero")
 var before:int=game.hud.active_kind
 var switch:=InputEventKey.new()
 switch.keycode=KEY_TAB
 switch.pressed=true
 switch.alt_pressed=true
 game._input(switch)
 check(game.hud.active_kind==before,"Alt Tab leaves the active subgroup alone")
 hotkey(KEY_H)
 var doc:Dictionary=JSON.parse_string(game.sim.snapshot())
 check(doc.state.units.filter(func(u):return u.hold).size()==13,"hold reaches every selected kind")
 click(w.pixel(Vector2(7,12)),MOUSE_BUTTON_RIGHT)
 hotkey(KEY_P)
 click(w.pixel(Vector2(-7,12)),MOUSE_BUTTON_LEFT,true)
 check(game.s.orders.line.size()==2 and game.s.orders.line[1][0]=="patrol","mixed move and queued patrol")
 check(not game.paused and game.speed==(1 if speed<0 else speed),"direct order clock")
 game.live_qa=false
 await cast_checks(speed)

func set_clock(speed:int)->void:
 game.live_qa=true
 game.set_speed(3 if speed<0 else speed)
 game.set_pause(speed<0)

func cast_checks(speed:int)->void:
 game.sim.trial(Ids.unit("ranger"))
 game.enter()
 await centre(Vector2(0.,12.),29.)
 var ui=game.hud
 var w=game.world
 set_clock(speed)
 hotkey(KEY_W)
 check(ui.casting==1,"aim point cast")
 hotkey(KEY_W)
 check(ui.casting<0,"same key cancels")
 if ui.casting<0:hotkey(KEY_W)
 click(Vector2(810,370),MOUSE_BUTTON_RIGHT)
 check(ui.casting<0,"right click cancels cast")
 hotkey(KEY_W)
 ui.pointer=w.pixel(Vector2(4.6,13.75))
 ui.queue_redraw()
 await frames()
 check(ui.aim_ok and ui.casting==1,"in range preview")
 ui.pointer=Vector2(1490,134)
 ui.queue_redraw()
 await frames()
 check(not ui.aim_ok,"beyond range preview")
 ui.news.clear()
 var mana:float=game.s.leader.mp
 game.controls.cast(Vector2(45.,34.))
 check(game.paused==(speed<0) and game.s.leader.mp==mana and ui.toast!="","refused cast preserves clock "+ui.toast)
 if ui.casting<0:hotkey(KEY_W)
 game.controls.cast(Vector2(4.6,13.75))
 check(not game.paused and game.speed==(1 if speed<0 else speed) and game.s.leader.mp<mana,"accepted cast clock")
 game.live_qa=false
 game.sim.trial(Ids.unit("blademaster"))
 game.enter()
 await frames()
 set_clock(speed)
 hotkey(KEY_Q)
 check(not game.paused and game.s.leader.locked,"accepted instant cast resumes")
 game.live_qa=false
 game.set_pause(true)

func live_orders()->void:
 game.menu()
 game.live_qa=true
 await game.open_game("drill"+str(Ids.unit("ranger")))
 if not await battle():return
 var w=game.world
 var ui=game.hud
 await frames()
 check(game.threaded and game.paused,"worker waits before input")
 var mana:float=game.s.leader.mp
 hotkey(KEY_W)
 ui.news.clear()
 click(ui.MAP.get_center()+Vector2(60,0))
 if not await wait_for(settled,"refused cast receipt"):return
 check(game.paused and game.s.leader.mp==mana and ui.toast!="","worker rejection holds pause "+ui.toast)
 if ui.casting<0:hotkey(KEY_W)
 click(w.pixel(Vector2(4.6,13.75)))
 if not await wait_for(func():return not game.paused,"accepted cast resumes"):return
 check(game.s.leader.mp<mana and game.speed==1,"paid once before resuming")
 game.set_pause(true)
 await wait_for(settled,"clock stopped")
 w.signs.orders.clear()
 var start:=Time.get_ticks_usec()
 click(w.pixel(Vector2(-5.,12.)),MOUSE_BUTTON_RIGHT)
 var elapsed:=Time.get_ticks_usec()-start
 check(w.signs.orders.size()==1 and game.paused,"worker marker before receipt, us="+str(elapsed))
 await wait_for(func():return not game.paused,"move resumes after acceptance")
 game.menu()
 await frames()

func visibility_checks(w)->void:
 var c=game.controls
 var doc:Dictionary=JSON.parse_string(game.sim.snapshot())
 var first:Dictionary=doc.state.units[0]
 var pt:=Vector2(first.pos[0],first.pos[1])
 w.stand(Vector2(0,2),22.,PI,-.29)
 c.aim()
 var p:Vector2=w.pixel(pt,.75)
 check(not c.site_at(p).is_empty() and c.actor_at(p)==first.id,"unit under roof and building share a ray")
 click(p)
 check(game.s.count==1 and game.s.selected==0,"unit before building")
 first.hp=0
 if write_fixture(doc):
  check(c.actor_at(p)!=first.id,"dead body no longer pickable")
 else:check(false,"casualty fixture")
 game.sim.begin(3,game.levels[game.level].v,false)
 game.enter()
 await frames()
