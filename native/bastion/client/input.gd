# Route pointer and keyboard events to the current screen.

extends "res://tactics/keys.gd"

func over_map(p:Vector2)->Vector2:
 return (p-ui.MAP.get_center())/ui.MAP.size*game.world.span

func release_left()->void:
 mini_drag=false
 ui.drag=false
 ui.scrubbing=false
 ui.sliding=""
 if ui.grab>=0:let_go()
 if ui.laying:
  ui.laying=false
  if ui.placing>=0:aim()
 ui.queue_redraw()

# A lost release must never commit the next click as a selection, placement or item transfer.
func interrupt()->void:
 pan=false
 orbiting=false
 release_left()
 clicked_at=Vector2.INF
 tap.id=""
 looked=Vector2.INF
 if game.world:game.world.halt()

func recover_buttons()->void:
 if pan and not Input.is_mouse_button_pressed(MOUSE_BUTTON_MIDDLE):
  pan=false
  orbiting=false
 if mini_drag or ui.drag or ui.laying or ui.grab>=0 or ui.scrubbing:
  if not Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):release_left()

# The release puts it down: one building, or a row from the press to here.
func build(p:Vector2,keep:bool)->void:
 aim()
 ui.laying=false
 if ui.hit(p)!="" or not ui.on_field(p):
  aim()
  return
 var k:int=ui.placing
 var plan:Dictionary=game.world.signs.plan
 var list:PackedFloat32Array=plan.plots
 var free:=0
 for i in range(0,list.size(),4):free+=int(list[i+2]>0.)
 if free==0:
  aim()
  ui.say(plan.reason)
  game.world.play("deny")
  return
 if ui.drafting:
  var first:Vector2=ui.start_wall
  game.order({"op":"blueprint","draft":{"action":"add","k":k,"p":[first.x,first.y],
   "q":[ui.snap.x,ui.snap.y],"vertical":ui.vertical}},aim)
  aim()
  return
 if list.size()>4:
  var a:Vector2=ui.start_wall
  game.order({"op":"rampart","k":k,"p":[a.x,a.y],"q":[ui.snap.x,ui.snap.y],"gaps":true},aim)
 else:game.order({"op":"build","k":k,"p":[list[0],list[1]],"vertical":list[3]>0.},aim)
 if keep or k in Ids.walls:aim()
 else:cancel()

func moved(e:InputEventMouseMotion,id:String,battle:bool)->void:
 var p:Vector2=e.position
 var w=game.world
 if id!=ui.hover:
  ui.hover=id
  ui.queue_redraw()
 if ui.sheet_open and id=="chart":ui.queue_redraw()
 if not battle:return
 if pan:
  w.turn(-e.relative.x*.0072*ui.Prefs.of("mouseSens"))
  if orbiting:w.tilt=clampf(w.tilt+e.relative.y*.004*ui.Prefs.of("mouseSens"),-.29,.32)
 if mini_drag:w.radar_to(over_map(p))
 if ui.placing>=0 or ui.casting>=0 or pan:aim()

func released(e:InputEventMouseButton,battle:bool)->void:
 if e.button_index==MOUSE_BUTTON_MIDDLE:
  pan=false
  orbiting=false
 if e.button_index!=MOUSE_BUTTON_LEFT:return
 if mini_drag and battle:game.world.radar_to(over_map(e.position))
 mini_drag=false
 if not battle:return
 if ui.laying and ui.placing>=0:build(e.position,e.shift_pressed)
 if ui.drag:
  ui.drag=false
  select_at(e.position,e.shift_pressed)

func on_minimap(e:InputEventMouseButton)->void:
 var mark:=over_map(e.position)
 if e.button_index==MOUSE_BUTTON_LEFT:
  if e.alt_pressed:call_out(mark)
  elif ui.casting>=0:cast(mark)
  elif not ui.intent.is_empty():
   go_to(mark,e.shift_pressed,ui.intent)
   if not e.shift_pressed:ui.intent=""
  else:
   end_follow()
   mini_drag=true
   game.world.radar_to(mark)
 elif e.button_index==MOUSE_BUTTON_RIGHT and not game.s.company.watch:
  if not ui.intent.is_empty() or ui.placing>=0 or ui.casting>=0:cancel()
  else:go_to(mark,e.shift_pressed)

func cast(q:Vector2)->void:
 if game.order({"op":"cast","slot":ui.casting,"p":[q.x,q.y]},after_order()):cancel()

func ability(slot:int)->void:
 if ui.casting==slot:
  cancel()
  return
 var h=game.s.leader
 if game.paused and h!=null and h.id!=0 and h.learned[slot]>0:
  var spell=game.world.rules.champion.spells[Ids.hero_index(h.k)*5+slot]
  if not spell.point:
   cancel()
   game.order({"op":"cast","slot":slot},after_order())
   return
 super.ability(slot)

func process(e:InputEvent)->void:
 if e is InputEventKey:
  if not e.echo:looked=Vector2.INF
  key(e)
  return
 if not e is InputEventMouse:return
 if e is InputEventMouseButton:
  looked=Vector2.INF
  if e.canceled:
   interrupt()
   return
 var p:Vector2=e.position
 ui.pointer=p
 if ui.menu_mouse(e):return
 var id:String=ui.hit(p)
 var battle:bool=game.mode=="battle" and not game.dialog
 var w=game.world
 if battle and gear_mouse(e,id):return
 if e is InputEventMouseMotion:
  moved(e,id,battle)
  return
 if not e is InputEventMouseButton:return
 if not e.pressed:
  released(e,battle)
  return
 mouse_press(e,p,id,battle,w)

func mouse_press(e:InputEventMouseButton,p:Vector2,id:String,battle:bool,w)->void:
 hush=Time.get_ticks_msec()+250
 if battle and ui.marking:
  if e.button_index==MOUSE_BUTTON_RIGHT:
   cancel()
   return
  if e.button_index==MOUSE_BUTTON_LEFT and (id=="map" or (id=="" and ui.on_field(p))):
   ui.send_point(over_map(p) if id=="map" else w.ground(p),false)
   return
 if battle and ui.drafting and id=="" and ui.on_field(p) and e.button_index==MOUSE_BUTTON_RIGHT:
  var erase:Vector2=w.ground(p)
  game.order({"op":"blueprint","draft":{"action":"remove","p":[erase.x,erase.y]}},aim)
  return
 if battle and (ui.ward_click(id,e) or ui.secondary(id,e)):return
 if battle and e.button_index==MOUSE_BUTTON_RIGHT and (not ui.intent.is_empty() or ui.placing>=0 or ui.drag
  or ui.casting>=0 or ui.academy):
  cancel()
  return
 if battle and id=="map":
  on_minimap(e)
  return
 if id!="":
  if battle and id.begins_with("skill") and e.button_index==MOUSE_BUTTON_RIGHT:
   game.order({"op":"toggle","slot":int(id.right(1))})
  if e.button_index==MOUSE_BUTTON_LEFT:action(id)
  return
 if not battle or (not ui.clear_view and (not ui.on_field(p))):return
 if game.s.company.watch and e.button_index in [MOUSE_BUTTON_LEFT,MOUSE_BUTTON_RIGHT]:return
 match e.button_index:
  MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN:
   w.wheel(p,pow(1.12,ui.Prefs.of("camSpeed")*(-1. if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1.)))
  MOUSE_BUTTON_MIDDLE:
   pan=true
   orbiting=e.ctrl_pressed
  MOUSE_BUTTON_RIGHT:issue_at(p,e.shift_pressed)
  MOUSE_BUTTON_LEFT:
   if not ui.intent.is_empty():issue_at(p,e.shift_pressed)
   elif ui.casting>=0:cast(w.ground(p))
   elif ui.placing>=0:
    aim()
    ui.laying=true
    ui.start_wall=ui.snap
   elif ui.drafting:ui.say(tr("在右下方选择要规划的建筑"))
   else:press_select(p)
