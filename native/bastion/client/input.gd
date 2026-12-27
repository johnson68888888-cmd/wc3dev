# UI clicks and keyboard shortcuts use the same actions. Consume a press before interpreting it as map input.
extends "res://gear/touch.gd"
var mini_drag:=false
var pan:=false

func cancel()->void:
 ui.placing=0
 ui.academy=false
 ui.queried=-1
 ui.laying=false
 ui.vertical=false
 ui.casting=-1
 ui.gifts=false
 ui.inventory=false
 ui.swapping=-1
 ui.smith=-1
 ui.pending=""
 ui.carry_from=-1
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
  if ui.laying and ui.placing==16:
   var v:Vector2=ui.snap-ui.start_wall
   if v.length_squared()>.5:ui.vertical=absf(v.y)>absf(v.x)
   ui.snap=ui.start_wall
  ui.denied=w.sim.check_site(ui.placing,ui.snap.x,ui.snap.y,ui.vertical)
  w.preview(ui.placing,ui.snap,ui.denied.is_empty(),ui.vertical)
 ui.queue_redraw()

func ability(slot:int)->void:
 var h=game.s.leader
 if h==null or h.id==0:return
 var sp=game.world.rules.champion.spells[(int(h.k)-6)*5+slot]
 cancel()
 if h.learned[slot]==0:
  game.order({"op":"learn","slot":slot})
 elif sp.point and h.cd[slot]==0 and h.mp>=sp.mana and not h.locked:
  ui.casting=slot
  aim()
 else:game.order({"op":"cast","slot":slot})

func action(id:String)->void:
 if id in ["block",""]:return
 if game.mode=="menu" and ui.map_act(id):
  ui.queue_redraw()
  return
 if id.begins_with("level"):game.level=int(id.right(1))
 elif id=="quit":game.close()
 elif id in ["choose","siege","back"]:
  game.choosing=id=="choose"
  game.apocalypse=id=="siege"
 elif id in ["mass","five","invasion"] or id.begins_with("drill"):game.open_game(id)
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
  if goods(id):
   ui.queue_redraw()
   return
  match id:
   "talents":
    var active:bool=not ui.gifts
    cancel()
    ui.gifts=active
   "academy":
    var show:bool=not ui.academy
    cancel()
    ui.academy=show
   "catalog":
    cancel()
    ui.building_more=not ui.building_more
   "upgrade","unload":game.order({"op":id})
   "abandon":
    game.order({"op":"abandon","key":ui.topic})
    ui.queried=-1
   "save":game.save_game()
   "exit":game.menu()
   "save_exit":
    if game.save_game():game.menu()
   "retry":game.open_game(game.current_run())
   "panout":game.siege_camera(-1)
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
    ui.follow=-1
    if id=="home":
     game.world.focus=Vector2(game.s.sites[0].x,game.s.sites[0].z+1.35)
     aim()
    if id=="hero":
     if game.s.unit==null:ui.say("尚无可用英雄")
     else:
      game.world.focus=Vector2(game.s.unit.x,game.s.unit.z)
      aim()
   _:
    if id.begins_with("boss"):game.siege_camera(int(id.right(1)))
    elif id.begins_with("unload"):game.order({"op":"unload","slot":int(id.right(1))})
    elif id.begins_with("topic"):ui.topic=int(id.substr(5))
    elif id.begins_with("project"):
     cancel()
     ui.academy=true
     ui.topic=int(id.substr(7))
    elif id.begins_with("study"):
     var cmd:={"op":"study","key":ui.topic}
     if id.length()>5:cmd.pick=int(id.right(1))
     game.order(cmd)
     ui.queried=-1
    elif id.begins_with("skill"):ability(int(id.right(1)))
    elif id.begins_with("learn"):game.order({"op":"learn","slot":int(id.right(1))})
    elif id.begins_with("gift"):game.order({"op":"gift","tier":int(id[4]),"pick":int(id[5])})
    elif id.begins_with("tab"):
     cancel()
     ui.tab=int(id.right(1))
    elif id.begins_with("speed"):
     game.speed=int(id.right(1))
     game.reset_window()
    elif id.begins_with("build"):
     cancel()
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
 if game.mode=="menu" and e.keycode==KEY_ESCAPE:action("back")
 if game.mode!="battle":return
 if e.keycode==KEY_ESCAPE:
  if ui.clear_view:
   ui.clear_view=false
   game.world.markers(false)
   ui.queue_redraw()
  elif ui.placing or ui.drag or ui.casting>=0 or ui.gifts or ui.academy or ui.inventory:cancel()
  elif not game.dialog:action("menu")
  elif game.s.status==0:action("resume")
  return
 if e.keycode==KEY_F9:action("load")
 if game.dialog:return
 if e.keycode==KEY_F10:
  cancel()
  ui.clear_view=not ui.clear_view
  game.world.markers(ui.clear_view)
  ui.queue_redraw()
  return
 if e.keycode==KEY_F4 and game.s.war.mode>0:action("panout")
 if e.keycode==KEY_F3:
  action("academy")
  return
 if ui.academy and e.keycode not in [KEY_F5,KEY_SPACE,KEY_1,KEY_2,KEY_3,KEY_5]:return
 if not ui.clear_view and gear_keys(e):return
 if ui.placing==16 and e.keycode==KEY_R:
  ui.vertical=not ui.vertical
  aim()
  return
 if ui.picked_hero() and e.keycode in ui.KEYS:
  var j:int=ui.KEYS.find(e.keycode)
  if e.shift_pressed:game.order({"op":"toggle","slot":j})
  elif e.ctrl_pressed or Input.is_key_pressed(KEY_O):game.order({"op":"learn","slot":j})
  else:ability(j)
  return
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
  if ui.sheet_open and id=="chart":ui.queue_redraw()
  if not battle:return
  if w.field.monuments and game.paused:ui.queue_redraw()
  if pan or mini_drag:ui.follow=-1
  if pan:w.focus-=Vector2(e.relative.x,e.relative.y/sin(w.pitch))*w.zoom/1000.
  if mini_drag:w.focus=(p-ui.MAP.get_center())/ui.MAP.size*w.span
  if ui.drag or ui.placing or ui.casting>=0 or pan or mini_drag:aim()
  return
 if not e is InputEventMouseButton:return
 if not e.pressed:
  if e.button_index==MOUSE_BUTTON_MIDDLE:pan=false
  if e.button_index==MOUSE_BUTTON_LEFT:
   mini_drag=false
   if ui.laying and battle:
    aim()
    ui.laying=false
    if id!="" or p.y<=65 or p.y>=693:return
    var a:Vector2=ui.start_wall
    var q:Vector2=ui.snap
    var cmd:={"op":"rampart","k":ui.placing,"p":[a.x,a.y],"q":[q.x,q.y]}
    if ui.placing==16:cmd={"op":"build","k":16,"p":[a.x,a.y],"vertical":ui.vertical}
    if game.order(cmd) and not e.shift_pressed:cancel()
    else:aim()
   if ui.drag and battle:
    ui.drag=false
    var a:Vector2=w.ground(ui.origin)
    var b:Vector2=w.ground(p)
    game.order({"op":"select","lo":[a.x,a.y],"hi":[b.x,b.y],"add":e.shift_pressed})
  return
 if battle and e.button_index==MOUSE_BUTTON_RIGHT and right_inventory(id):return
 if battle and e.button_index==MOUSE_BUTTON_RIGHT and (ui.placing or ui.drag or ui.casting>=0 or ui.gifts or ui.academy):
  cancel()
  return
 if battle and id=="map":
  var mark:Vector2=(p-ui.MAP.get_center())/ui.MAP.size*w.span
  if e.button_index==MOUSE_BUTTON_LEFT:
   ui.follow=-1
   mini_drag=true
   w.focus=mark
   aim()
  elif e.button_index==MOUSE_BUTTON_RIGHT:go_to(mark)
  return
 if id!="":
  if battle and id.begins_with("skill") and e.button_index==MOUSE_BUTTON_RIGHT:
   game.order({"op":"toggle","slot":int(id.right(1))})
  if e.button_index==MOUSE_BUTTON_LEFT:action(id)
  return
 if not battle or (not ui.clear_view and (p.y<=65 or p.y>=693)):return
 match e.button_index:
  MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN:
   var before:Vector2=w.ground(p)
   w.zoom=clampf(w.zoom*(.88 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1./.88),10.,156.)
   w.camera_update()
   w.focus+=before-w.ground(p)
   aim()
  MOUSE_BUTTON_MIDDLE:pan=true
  MOUSE_BUTTON_RIGHT:
   var i:int=w.field.monuments.pick(p) if w.field.monuments else -1
   if i>=0 and game.s.count>0:
    var d:Dictionary=w.field.monuments.rows[i]
    go_to(Vector2(d.x,d.z))
   else:go_to(w.ground(p))
  MOUSE_BUTTON_LEFT:
   if ui.casting>=0:
    var q:Vector2=w.ground(p)
    if game.order({"op":"cast","slot":ui.casting,"p":[q.x,q.y]}):cancel()
   elif ui.placing:
    aim()
    if ui.placing in [5,6,16]:
     ui.laying=true
     ui.start_wall=ui.snap
     return
    if game.order({"op":"build","k":ui.placing,"p":[ui.snap.x,ui.snap.y]}):
     if not e.shift_pressed:cancel()
     else:aim()
   else:
    ui.drag=true
    ui.origin=p
