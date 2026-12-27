# UI clicks and keyboard shortcuts use the same actions. Consume a press before interpreting it as map input.
extends RefCounted
var game
var ui
var mini_drag:=false
var pan:=false

func cancel()->void:
 ui.placing=0
 ui.drag=false
 mini_drag=false
 pan=false
 if game.world:game.world.ghost.hide()
 ui.queue_redraw()

func aim()->void:
 var w=game.world
 w.camera_update()
 if w.detail()!=w.previous_detail:
  w.troops()
  w.buildings(game.s.sites)
 if ui.placing:
  var off:float=w.rules.buildings[ui.placing].width*.5
  ui.snap=(w.ground(ui.pointer)-Vector2.ONE*off).round()+Vector2.ONE*off
  ui.denied=w.sim.check_site(ui.placing,ui.snap.x,ui.snap.y)
  w.preview(ui.placing,ui.snap,ui.denied.is_empty())
 ui.queue_redraw()

func action(id:String)->void:
 if id in ["block",""]:return
 if id.begins_with("level"):game.level=int(id.right(1))
 elif id=="quit":game.close()
 elif id=="new" or id=="mass":game.open_game(id)
 elif id=="load" and game.saved:
  if game.mode=="menu":game.open_game("load")
  elif game.restore_game():
   game.enter()
   ui.say("已读取战役进度")
  else:ui.say("存档无法读取")
 elif id=="full":
  var win:Window=game.get_window()
  win.mode=Window.MODE_WINDOWED if win.mode==Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
 elif game.mode=="battle":
  match id:
   "save":game.save_game()
   "exit":game.menu()
   "save_exit":
    if game.save_game():game.menu()
   "retry":game.open_game("mass" if game.s.heavy else "new")
   "resume","menu":
    cancel()
    game.dialog=id=="menu"
    game.stamp=Time.get_ticks_usec()
   "pause":
    game.paused=not game.paused
    game.stamp=Time.get_ticks_usec()
   "audio":
    game.world.muted=not game.world.muted
    if game.world.muted:game.world.silence()
   "home","hero","all","hold","stop","cancel","skip","repair","remove":
    cancel()
    game.order({"op":id})
    if id=="home":
     game.world.focus=Vector2(.5,1.85)
     aim()
    if id=="hero":
     if game.s.unit==null:ui.say("尚无可用英雄")
     else:
      game.world.focus=Vector2(game.s.unit.x,game.s.unit.z)
      aim()
   _:
    if id.begins_with("tab"):
     cancel()
     ui.tab=int(id.right(1))
    elif id.begins_with("speed"):
     game.speed=int(id.right(1))
     game.reset_window()
    elif id.begins_with("build"):
     ui.placing=int(id.substr(5))
     aim()
    elif id.begins_with("roster"):
     game.order({"op":"filter","k":int(id.substr(6))})
    elif id.begins_with("train"):
     game.order({"op":"train","k":int(id.substr(5))})
 ui.queue_redraw()

func key(e:InputEventKey)->void:
 if not e.pressed or e.echo:return
 if e.keycode==KEY_F11:action("full")
 if game.mode!="battle":return
 if e.keycode==KEY_ESCAPE:
  if ui.placing or ui.drag:cancel()
  elif not game.dialog:action("menu")
  elif game.s.status==0:action("resume")
  return
 if e.keycode==KEY_F9:action("load")
 if game.dialog:return
 match e.keycode:
  KEY_SPACE:action("pause")
  KEY_F1:action("hero")
  KEY_F2:action("home")
  KEY_F5:action("save")
  KEY_H:action("hold")
  KEY_X:action("stop")
  KEY_B:action("tab0")
  KEY_A:
   if e.ctrl_pressed:action("all")
  KEY_1,KEY_2,KEY_3,KEY_5:action("speed"+str(mini(e.keycode-KEY_0,4)))

func go_to(p:Vector2)->void:
 if game.order({"op":"move","p":[p.x,p.y]}):
  ui.ping=p
  ui.ping_until=Time.get_ticks_msec()+550

func process(e:InputEvent)->void:
 if e is InputEventKey:
  key(e)
  return
 if not e is InputEventMouse:return
 var p:Vector2=e.position
 ui.pointer=p
 var id:String=ui.hit(p)
 var battle:bool=game.mode=="battle" and not game.dialog
 var w=game.world
 if e is InputEventMouseMotion:
  if id!=ui.hover:
   ui.hover=id
   ui.queue_redraw()
  if not battle:return
  if pan:w.focus-=Vector2(e.relative.x,e.relative.y/sin(w.pitch))*w.zoom/1000.
  if mini_drag:w.focus=(p-ui.MAP.get_center())/ui.MAP.size*192.
  if ui.drag or ui.placing or pan or mini_drag:aim()
  return
 if not e is InputEventMouseButton:return
 if not e.pressed:
  if e.button_index==MOUSE_BUTTON_MIDDLE:pan=false
  if e.button_index==MOUSE_BUTTON_LEFT:
   mini_drag=false
   if ui.drag and battle:
    ui.drag=false
    var a:Vector2=w.ground(ui.origin)
    var b:Vector2=w.ground(p)
    game.order({"op":"select","lo":[a.x,a.y],"hi":[b.x,b.y],"add":e.shift_pressed})
  return
 if battle and e.button_index==MOUSE_BUTTON_RIGHT and (ui.placing or ui.drag):
  cancel()
  return
 if battle and id=="map":
  var mark:Vector2=(p-ui.MAP.get_center())/ui.MAP.size*192.
  if e.button_index==MOUSE_BUTTON_LEFT:
   mini_drag=true
   w.focus=mark
   aim()
  elif e.button_index==MOUSE_BUTTON_RIGHT:go_to(mark)
  return
 if id!="":
  if e.button_index==MOUSE_BUTTON_LEFT:action(id)
  return
 if not battle or p.y<=65 or p.y>=693:return
 match e.button_index:
  MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN:
   var before:Vector2=w.ground(p)
   w.zoom=clampf(w.zoom*(.88 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1./.88),10.,156.)
   w.camera_update()
   w.focus+=before-w.ground(p)
   aim()
  MOUSE_BUTTON_MIDDLE:pan=true
  MOUSE_BUTTON_RIGHT:go_to(w.ground(p))
  MOUSE_BUTTON_LEFT:
   if ui.placing:
    aim()
    if game.order({"op":"build","k":ui.placing,"p":[ui.snap.x,ui.snap.y]}):
     if not e.shift_pressed:cancel()
     else:aim()
   else:
    ui.drag=true
    ui.origin=p
