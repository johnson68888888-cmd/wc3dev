# Measure camera travel in real seconds, independent of the simulation clock.
extends "res://frontier/qa.gd"
const Mouse=preload("res://qa/controls.gd")

func arrow(code:Key,down:bool)->void:
 var e:=InputEventKey.new()
 e.keycode=code
 e.physical_keycode=code
 e.pressed=down
 Input.parse_input_event(e)
 Input.flush_buffered_events()

func travel(hz:int,diagonal:bool)->float:
 var w=game.world
 var dt:=1./hz
 w.stand(Vector2.ZERO,20.,0.)
 arrow(KEY_RIGHT,true)
 if diagonal:arrow(KEY_DOWN,true)
 game.steer(dt)
 var first:float=w.focus.length()
 for i in hz-1:game.steer(dt)
 arrow(KEY_RIGHT,false)
 if diagonal:arrow(KEY_DOWN,false)
 var held:float=w.focus.length()
 game.steer(dt)
 var coast:float=w.focus.length()-held
 for i in ceili(.2*hz):game.steer(dt)
 var total:float=w.focus.length()
 print("PAN ",hz," diag=",diagonal," first=",first," held=",held," coast=",coast," total=",total)
 check(first>0. and first<22.*dt*.97 and coast>0. and total-held<.7,"short start and stop at %d Hz"%hz)
 check(absf(total-22.)<.002,"one second travel")
 return held

func held_turn(hz:int)->float:
 var w=game.world
 w.stand(Vector2.ZERO,20.,0.)
 arrow(KEY_C,true)
 for i in hz:game.steer(1./hz)
 arrow(KEY_C,false)
 var yaw:float=w.bearing
 print("TURN ",hz," held=",yaw)
 for i in hz:game.steer(1./hz)
 check(absf(w.bearing-1.6)<.0001 and not w.turning,"turn settles at requested angle")
 return yaw

func motion_checks()->void:
 var prior_yaw:=0.
 var prior:=0.
 for hz in [30,60,144]:
  var straight:=travel(hz,false)
  check(absf(straight-travel(hz,true))<.001,"diagonal matches axis")
  if prior>0.:check(absf(straight-prior)<.001,"same distance before release")
  prior=straight
  var yaw:=held_turn(hz)
  if prior_yaw>0.:check(absf(yaw-prior_yaw)<.0001,"same angle before release")
  prior_yaw=yaw
 var w=game.world
 w.stand(Vector2.ZERO,20.,0.)
 game.controls.aim()
 var p:=Vector2(1110,357)
 var before:Vector2=w.ground(p)
 click(p,MOUSE_BUTTON_WHEEL_DOWN)
 check(w.reach_for>w.zoom,"wheel starts eased zoom")
 for i in 60:
  if w.glide(1./60.):game.controls.aim()
 check(w.pixel(before).distance_to(p)<.2,"wheel stays under pointer, px="+str(w.pixel(before).distance_to(p)))
 w.wheel(p,1.12)
 game.controls.tracking([7.,4.])
 if w.glide(.1):game.controls.aim()
 check(w.focus.distance_to(Vector2(7,4))<.001,"jump beats old wheel anchor, found "+str(w.focus))
 w.stand(Vector2.ZERO,20.,0.)
 game.controls.aim()
 w.wheel(p,1.12)
 var start:Vector2=w.ground(p)
 arrow(KEY_RIGHT,true)
 for i in 12:
  game.steer(1./60.)
 arrow(KEY_RIGHT,false)
 check(w.ground(p).x-start.x>3.,"wheel allows simultaneous pan")
 w.stand(Vector2.ONE*w.span,20.,0.)
 game.controls.aim()
 check(w.focus==Vector2.ONE*(w.span*.5-4.),"camera stops at border")
 w.stand(Vector2.ZERO,20.,0.)
 game.controls.aim()
 minimap_motion()
 panel_motion()

func panel_motion()->void:
 var w=game.world
 hotkey(KEY_F3)
 var was:Vector2=w.focus
 arrow(KEY_RIGHT,true)
 game.steer(.05)
 arrow(KEY_RIGHT,false)
 check(game.hud.academy and w.focus==was,"technology panel blocks held pan")
 hotkey(KEY_F3)
 arrow(KEY_RIGHT,true)
 game.steer(.05)
 arrow(KEY_RIGHT,false)
 was=w.focus
 game.controls.action("menu")
 game.steer(.05)
 game.controls.action("resume")
 game.steer(.05)
 check(w.focus==was,"opening a menu clears coast")
 var corner:Vector2=game.rim(Vector2(1,2),game.hud.span)
 check(corner==Vector2(-1,-1) and game.rim(game.hud.span*.5,game.hud.span)==Vector2.ZERO,"edge threshold")
 w.stand(Vector2.ZERO,19.,0.)
 game.controls.aim()
 game.Prefs.apply("camDefault")
 if w.glide(1.):game.controls.aim()
 check(w.focus.length()<.01,"settings zoom keeps center, found "+str(w.focus))
 w.stand(Vector2.ZERO,19.,0.)

func minimap_motion()->void:
 var w=game.world
 var p:Vector2=game.hud.MAP.get_center()+Vector2(40,0)
 var mark:Vector2=game.controls.over_map(p)
 click(p)
 game.steer(1./60.)
 var first:float=w.focus.x
 for i in 20:game.steer(1./60.)
 check(first>0. and first<mark.x and w.focus==mark,"minimap response "+str(first)+" to "+str(mark.x))
 var e:=Mouse.press_at(p,MOUSE_BUTTON_LEFT,true)
 game._input(e)
 var move:=InputEventMouseMotion.new()
 move.position=p+Vector2(-15,10)
 move.button_mask=MOUSE_BUTTON_MASK_LEFT
 game._input(move)
 game.steer(1./60.)
 check(w.focus.x<mark.x and w.focus.y>mark.y,"minimap tracks drag before release")
 e.position+=Vector2(23,12)
 e.pressed=false
 game._input(e)
 for i in 20:game.steer(1./60.)
 check(w.focus==game.controls.over_map(e.position),"minimap uses final release position")
 var z:float=w.zoom
 click(p,MOUSE_BUTTON_WHEEL_UP)
 check(w.zoom==z and w.reach_for<0.,"wheel over radar leaves view alone")

func follow_checks(w)->void:
 var c=game.controls
 hotkey(KEY_F,false,true)
 check(game.hud.trailing,"focus follows")
 arrow(KEY_RIGHT,true)
 game.steer(.03)
 arrow(KEY_RIGHT,false)
 check(not game.hud.trailing,"pan ends follow")
 hotkey(KEY_F,false,true)
 c.clear_selection()
 game.steer(.05)
 check(not game.hud.trailing,"empty selection ends follow")
 hotkey(KEY_A,true)
 w.stand(Vector2(0,6),19.,0.)
 c.aim()
 hotkey(KEY_F5,false,true)
 c.tracking([5.,7.])
 hotkey(KEY_F5)
 check(w.focus==Vector2(0,6),"bookmark jumps exactly")
 await frames()
 hotkey(KEY_1,true)
 c.tracking([9.,9.])
 hotkey(KEY_1)
 hotkey(KEY_1)
 check(c.middle()!=null and w.focus.distance_to(c.middle())<.001,"double group tap centers selection")
 w.stand(Vector2(0,6),19.,0.)
 c.aim()
