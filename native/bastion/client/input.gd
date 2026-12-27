extends "res://tactics/orders.gd"
var bookmarks:={}

func pace_step(up:int)->void:
 action("speed"+str(clampi(game.speed+up,0,4)))

# Every key goes through the table in ui/prefs.gd. Digits, Esc, Alt, F4 to F8 and F11 are fixed.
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
  if not game.dialog and close_gear():return
  if ui.clear_view:
   ui.clear_view=false
   game.world.markers(false)
   ui.queue_redraw()
  elif ui.marking or ui.deputy_open or not ui.intent.is_empty() or ui.placing>=0 or ui.drag or ui.casting>=0 or ui.academy:cancel()
  elif not game.dialog:action("menu")
  return
 if game.dialog:return
 if not game.s.company.watch and not ui.academy and ui.console_key(e):return
 if id=="load":
  action("load")
  return
 if id=="bare":
  cancel()
  ui.clear_view=not ui.clear_view
  game.world.markers(ui.clear_view)
  ui.queue_redraw()
  return
 if id=="north":
  strategic("north")
  return
 if e.keycode==KEY_F4 and game.s.war.mode>0:action("panout")
 if e.keycode>=KEY_F5 and e.keycode<=KEY_F8:
  bookmark(e.keycode-KEY_F5+1,e.shift_pressed)
  return
 match id:
  "pause","save":
   action(id)
   return
  "faster":
   pace_step(1)
   return
  "slower":
   pace_step(-1)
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
 if id.begins_with("skill"):
  if not ui.picked_hero():return
  var j:=int(id.right(1))
  if e.shift_pressed:game.order({"op":"toggle","slot":j})
  elif e.ctrl_pressed or ui.Prefs.held("learn"):game.order({"op":"learn","slot":j})
  else:ability(j)
  return
 if tactics_key(e,id):return
 if id=="tab0":action(id)

func bookmark(n:int,keep:bool)->void:
 var w=game.world
 if keep:
  bookmarks[n]=[w.focus,w.zoom,w.bearing,w.tilt]
  ui.say("镜头书签 %d 已存储"%n)
 elif bookmarks.has(n):
  var b:Array=bookmarks[n]
  ui.follow=-1
  w.reach_for=-1.
  w.focus=b[0]
  w.zoom=b[1]
  w.bearing=b[2]
  w.tilt=b[3]
  aim()
 else:ui.say("镜头书签 %d 还是空的，按 Shift 加 F%d 存储"%[n,n+4])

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
 var sense:float=ui.Prefs.of("mouseSens")
 if e is InputEventMouseMotion:
  if id!=ui.hover:
   ui.hover=id
   ui.queue_redraw()
  if ui.sheet_open and id=="chart":ui.queue_redraw()
  if not battle:return
  if game.paused:ui.queue_redraw()
  if pan or mini_drag:ui.follow=-1
  if pan and orbiting:
   w.bearing=wrapf(w.bearing-e.relative.x*.007*sense,-PI,PI)
   w.tilt=clampf(w.tilt+e.relative.y*.004*sense,-.29,.32)
  elif pan:w.focus-=Vector2(e.relative.x,e.relative.y/sin(w.pitch)).rotated(-w.bearing)*w.zoom/1000.
  if mini_drag:w.focus=(p-ui.MAP.get_center())/ui.MAP.size*w.span
  if ui.drag or ui.placing>=0 or ui.casting>=0 or pan or mini_drag:aim()
  if not ui.intent.is_empty():ui.queue_redraw()
  return
 if not e is InputEventMouseButton:return
 if not e.pressed:
  if e.button_index==MOUSE_BUTTON_MIDDLE:pan=false
  if e.button_index==MOUSE_BUTTON_LEFT:
   mini_drag=false
   if ui.laying and battle:
    aim()
    ui.laying=false
    if id!="" or not ui.on_field(p):return
    var a:Vector2=ui.start_wall
    var q:Vector2=ui.snap
    var cmd:={"op":"rampart","k":ui.placing,"p":[a.x,a.y],"q":[q.x,q.y]}
    if ui.placing==Ids.site("gate"):cmd={"op":"build","k":ui.placing,"p":[a.x,a.y],"vertical":ui.vertical}
    game.order(cmd,aim if e.shift_pressed else cancel)
   if ui.drag and battle:
    ui.drag=false
    select_at(p,e.shift_pressed)
  return
 if battle and ui.marking:
  if e.button_index==MOUSE_BUTTON_RIGHT:
   cancel()
   return
  if e.button_index==MOUSE_BUTTON_LEFT and (id=="map" or (id=="" and ui.on_field(p))):
   ui.send_point((p-ui.MAP.get_center())/ui.MAP.size*w.span if id=="map" else w.ground(p),false)
   return
 if battle and ui.secondary(id,e):return
 if battle and e.button_index==MOUSE_BUTTON_RIGHT and (not ui.intent.is_empty() or ui.placing>=0 or ui.drag or ui.casting>=0 or ui.academy):
  cancel()
  return
 if battle and id=="map":
  var mark:Vector2=(p-ui.MAP.get_center())/ui.MAP.size*w.span
  if e.button_index==MOUSE_BUTTON_LEFT and not ui.intent.is_empty():
   go_to(mark,e.shift_pressed,ui.intent)
   if not e.shift_pressed:ui.intent=""
  elif e.button_index==MOUSE_BUTTON_LEFT:
   ui.follow=-1
   mini_drag=true
   w.focus=mark
   aim()
  elif e.button_index==MOUSE_BUTTON_RIGHT and not game.s.company.watch:go_to(mark,e.shift_pressed)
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
   w.wheel(p,pow(.88,ui.Prefs.of("camSpeed")*(1. if e.button_index==MOUSE_BUTTON_WHEEL_UP else -1.)))
   if game.qa:
    w.glide(9.)
    aim()
  MOUSE_BUTTON_MIDDLE:
   pan=true
   orbiting=e.ctrl_pressed
  MOUSE_BUTTON_RIGHT:issue_at(p,e.shift_pressed)
  MOUSE_BUTTON_LEFT:
   if not ui.intent.is_empty():
    issue_at(p,e.shift_pressed)
   elif ui.casting>=0:
    var q:Vector2=w.ground(p)
    game.order({"op":"cast","slot":ui.casting,"p":[q.x,q.y]},cancel)
   elif ui.placing>=0:
    aim()
    if ui.placing in Ids.walls or ui.placing==Ids.site("gate"):
     ui.laying=true
     ui.start_wall=ui.snap
     return
    game.order({"op":"build","k":ui.placing,"p":[ui.snap.x,ui.snap.y]},aim if e.shift_pressed else cancel)
   else:
    ui.drag=true
    ui.double_pick=e.double_click
    ui.origin=p
