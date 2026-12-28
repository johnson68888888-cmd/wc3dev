extends "res://tactics/orders.gd"

# One step back a press, nearest thing first. False when nothing was left to undo.
func step_back()->bool:
 if ui.clear_view:
  ui.clear_view=false
  game.world.markers(false)
 elif ui.academy or ui.drag:cancel()
 elif ui.placing>=0 or ui.drafting:cancel()
 elif not ui.intent.is_empty() or ui.casting>=0 or ui.marking:
  ui.intent=""
  ui.casting=-1
  ui.marking=false
 elif close_gear():pass
 elif ui.deputy_open:cancel()
 elif ui.tab==0 and chosen()[0]+chosen()[1]>0:game.selection_tab()
 else:
  var c:=chosen()
  if c[0]==0 and c[1]==0 and c[2]==0:return false
  clear_selection()
 ui.queue_redraw()
 return true

func pace_step(up:int)->void:
 if game.paused:
  game.set_pause(false)
  action("speed%d"%game.speed)
 else:action("speed%d"%clampi(game.speed+up,0,4))

func hero_key()->void:
 var h=game.s.leader
 if h==null:return
 if h.id==0:
  # Fallen: the altar is where it comes back.
  for b in game.s.sites:
   if b.own and int(b.k)==Ids.site("altar"):
    cancel()
    game.order({"op":"pick","id":int(b.id)})
    tracking([b.x,b.z])
    return
  return
 cancel()
 var again:=twice("hero")
 game.order({"op":"hero"})
 if again:tracking([h.x,h.z])

# A digit picks a building while the list is open, unless a squad answers to it.
func digit(e:InputEventKey)->bool:
 var row:=[KEY_1,KEY_2,KEY_3,KEY_4,KEY_5,KEY_6,KEY_7,KEY_8,KEY_9,KEY_0,KEY_BRACKETLEFT,KEY_BRACKETRIGHT,KEY_BACKSLASH,KEY_SEMICOLON,KEY_APOSTROPHE]
 var i:=row.find(ui.Prefs.code_of(e))
 if i<0:return false
 var squad_there:bool=i<9 and game.s.orders.groups[i]>0
 var c:=chosen()
 var listed:bool=ui.placing>=0 or ui.build_shown() and (c[0]+c[1]>0 or not squad_there)
 var k:int=ui.build_at(i) if listed and not e.shift_pressed and not e.ctrl_pressed else -1
 if k>=0:ui.ask_build(k)
 elif i<9:squad(i+1,e.ctrl_pressed,e.shift_pressed)
 return true

# Every key but the fixed ones is looked up in ui/prefs.gd.
func key(e:InputEventKey)->void:
 if e.keycode==KEY_ALT and game.mode=="battle":
  game.world.loot.update(game.s)
  ui.queue_redraw()
 if not e.pressed or e.echo:return
 if ui.menu_key(e):return
 if game.mode=="menu" and ui.typed(e):return
 var id:String=ui.Prefs.action_of(e)
 if e.keycode==KEY_F11:action("full")
 if game.mode=="menu" and e.keycode==KEY_ESCAPE:action("back")
 if game.mode!="battle":return
 if e.keycode==KEY_ESCAPE:
  if game.dialog:return
  if not step_back():action("menu")
  return
 if id=="load":action("load")
 if game.dialog:return
 # The open building page and the group grid have keys of their own.
 if not game.s.company.watch and not ui.academy and ui.console_key(e):return
 match id:
  "bare":
   cancel()
   ui.clear_view=not ui.clear_view
   game.world.markers(ui.clear_view)
   ui.queue_redraw()
   return
  "north":
   strategic("north")
   return
  "pause":
   action("pause")
   ui.say("已暂停" if game.paused else "速度 ×%s"%String.num(ui.SPEEDS[game.speed]))
   return
  "save":
   action(id)
   return
  "faster","slower":
   pace_step(1 if id=="faster" else -1)
   return
 if e.keycode==KEY_F4 and game.s.war.mode>0:action("panout")
 if e.keycode>=KEY_F5 and e.keycode<=KEY_F8:
  bookmark(e.keycode-KEY_F5+1,e.shift_pressed)
  return
 if game.s.company.watch:return
 if id=="academy":
  action(id)
  return
 if ui.academy:return
 if not ui.clear_view and gear_keys(id):return
 if ui.placing==Ids.site("gate") and ui.Prefs.code_of(e)==KEY_R:
  ui.vertical=not ui.vertical
  aim()
  return
 var c:=chosen()
 if e.ctrl_pressed and ui.Prefs.code_of(e)==KEY_A:
  action("all")
  return
 if digit(e):return
 if e.keycode==KEY_TAB:
  game.order({"op":"cycle","back":e.shift_pressed})
  return
 if e.keycode==KEY_BACKSPACE:
  undo_key()
  return
 if e.ctrl_pressed and not id.begins_with("skill"):return
 var nth:=recruit(e)
 var home:=alike().filter(trains) if nth>=0 else []
 if not home.is_empty():
  var troops:Array=game.world.rules.buildings[home[0].k].train
  if nth<troops.size():
   game.order({"op":"train","k":int(troops[nth])})
   return
 if id.begins_with("skill"):
  if not ui.picked_hero():return
  var j:=int(id.right(1))
  if e.shift_pressed:game.order({"op":"toggle","slot":j})
  elif e.ctrl_pressed or ui.Prefs.held("learn"):game.order({"op":"learn","slot":j})
  else:ability(j)
  return
 match id:
  "home":
   if e.shift_pressed:action("roam")
   else:home_key()
  "focus":focus_key(e.shift_pressed)
  "hero":hero_key()
  "deputy":deputy_key(e.shift_pressed)
  "tab0":
   if ui.tab==0 and c[0]+c[1]>0:game.selection_tab()
   else:action("tab0")
   ui.queue_redraw()
  "remove":
   if c[1]!=0:action(id)
  "repair","upgrade":
   if c[0]==0:action(id)
  "idle":action("idle_all" if e.shift_pressed else "idle")
  "all","skip":action(id)
  "move","assault","patrol","hold","stop":
   if c[0]>0:action(id)

func over_map(p:Vector2)->Vector2:
 return (p-ui.MAP.get_center())/ui.MAP.size*game.world.span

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
  if game.qa:w.glide(9.)
 if mini_drag:
  ui.follow=-1
  ui.trailing=false
  w.focus=over_map(p)
 if ui.placing>=0 or ui.casting>=0 or pan or mini_drag:aim()

func released(e:InputEventMouseButton,battle:bool)->void:
 if e.button_index==MOUSE_BUTTON_MIDDLE:pan=false
 if e.button_index!=MOUSE_BUTTON_LEFT:return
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
   ui.follow=-1
   ui.trailing=false
   mini_drag=true
   game.world.focus=mark
   aim()
 elif e.button_index==MOUSE_BUTTON_RIGHT and not game.s.company.watch:
  if not ui.intent.is_empty() or ui.placing>=0 or ui.casting>=0:cancel()
  else:go_to(mark,e.shift_pressed)

func cast(q:Vector2)->void:
 if game.order({"op":"cast","slot":ui.casting,"p":[q.x,q.y]}):cancel()
 resume()

func process(e:InputEvent)->void:
 if e is InputEventKey:
  key(e)
  return
 if not e is InputEventMouse:return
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
 if battle and e.button_index==MOUSE_BUTTON_RIGHT and (not ui.intent.is_empty() or ui.placing>=0 or ui.drag or ui.casting>=0 or ui.academy):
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
   if game.qa:
    w.glide(9.)
    aim()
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
   elif ui.drafting:ui.say("在右下方选择要规划的建筑")
   else:press_select(p)
