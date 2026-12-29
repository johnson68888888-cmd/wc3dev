# Keyboard commands and their priority while panels are open.
extends "res://tactics/dispatch.gd"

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
 var row:=[KEY_1,KEY_2,KEY_3,KEY_4,KEY_5,KEY_6,KEY_7,KEY_8,KEY_9,KEY_0,KEY_BRACKETLEFT,KEY_BRACKETRIGHT,KEY_BACKSLASH,
  KEY_SEMICOLON,KEY_APOSTROPHE]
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
 if not e.pressed or e.echo or (e.alt_pressed and e.keycode==KEY_TAB):return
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
   ui.say(tr("已暂停") if game.paused else tr("速度 ×{0}").format([String.num(ui.SPEEDS[game.speed])]))
   return
  "save":
   action(id)
   return
  "faster","slower":
   pace_step(1 if id=="faster" else -1)
   return
 command_key(e,id)

func command_key(e:InputEventKey,id:String)->void:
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
 order_key(e,id,c)

func order_key(e:InputEventKey,id:String,c:PackedInt32Array)->void:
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
