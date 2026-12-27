# The mouse on the slot column: a click, a hold, a drag to a slot, the shop or the ground. Then the gear keys.
extends "res://gear/actions.gd"
const DRAG_REACH=5.
const DRAG_AFTER=.22
var press_token:=0

func goods(id:String)->bool:
 if ui.talent_action(id) or ui.study_action(id) or gear_event(id):return true
 if id=="talents":
  ui.tab=3
  var h=game.s.leader
  if h==null:return true
  var tiers:Array=game.world.rules.champion.kinds[game.Ids.hero_index(h.k)].talents
  for j in tiers.size():
   if h.gifts[j]==null and h.level>=tiers[j].at:
    ui.talent_action("tier%d"%j)
    break
  return true
 if id=="inventory":
  if game.s.leader==null:ui.say("请先在祭坛召唤英雄")
  else:game.controls.action("hero")
  return true
 if id.begins_with("buy"):
  game.order({"op":"buy","k":int(id.right(1))})
  return true
 if id.begins_with("drink"):
  drink(int(id.right(1)))
  return true
 return false

func gear_keys(e:InputEventKey)->bool:
 if e.keycode==KEY_I:
  game.controls.action("sweep")
  return true
 if e.keycode==KEY_V:
  game.controls.action("inventory")
  return true
 var index:=[KEY_KP_7,KEY_KP_8,KEY_KP_9].find(e.keycode)
 if index>=0:
  game.controls.action("drink"+str(index))
  return true
 return false

func let_go()->void:
 press_token+=1
 hold_token+=1
 ui.grab=-1
 ui.lifted=false

# Esc closes the topmost thing of the hero's column, one at a time.
func close_gear()->bool:
 if ui.grab>=0:let_go()
 elif ui.held>=0:ui.held=-1
 elif ui.menu_open!="":ui.menu_open=""
 elif ui.tier_open>=0:
  ui.tier_open=-1
  ui.tier_pick=-1
 elif ui.forge!="":ui.set_forge("")
 elif ui.drawer!="":ui.drawer=""
 else:return false
 ui.queue_redraw()
 return true

func lift(token:int)->void:
 if token!=press_token or ui.grab<0:return
 ui.lifted=true
 ui.queue_redraw()

func press_slot(i:int,plain:bool)->void:
 var filled:bool=game.s.items.slots[i]!=null if i<12 else game.s.belt[i-12]!=null
 press_token+=1
 ui.grab=i
 ui.grab_from=ui.pointer
 ui.lifted=false
 hold_fired=false
 if not filled or not plain or ui.held>=0:return
 if ui.forge=="gearUp" and i<12:hold_start(i)
 elif ui.forge in ["","autoGear"]:game.get_tree().create_timer(DRAG_AFTER).timeout.connect(lift.bind(press_token))

func release_slot(e:InputEventMouseButton)->void:
 var from:int=ui.grab
 var was:bool=ui.lifted
 var act:Array=ui.drop_target(e.position) if was else []
 let_go()
 if was:
  match act[0]:
   "move":move_item(from,act[1])
   "sell":sell_slot(from)
   "drop":drop_slot(from)
 elif not hold_fired and ui.slot_at(e.position)==from:slot_click(from,e.shift_pressed,e.ctrl_pressed)
 hold_fired=false

func gear_mouse(e:InputEventMouse,id:String)->bool:
 if e is InputEventMouseMotion:
  if ui.grab<0:return false
  var free:bool=ui.forge in ["","autoGear"] and not e.shift_pressed and not e.ctrl_pressed
  if not ui.lifted and free and e.position.distance_to(ui.grab_from)>=DRAG_REACH:
   var i:int=ui.grab
   if game.s.items.slots[i]!=null if i<12 else game.s.belt[i-12]!=null:lift(press_token)
  if not ui.lifted and ui.slot_at(e.position)!=ui.grab:hold_token+=1
  ui.queue_redraw()
  return ui.lifted
 if not e is InputEventMouseButton:return false
 if not e.pressed:
  if e.button_index!=MOUSE_BUTTON_LEFT or ui.grab<0:return false
  release_slot(e)
  ui.queue_redraw()
  return true
 var slot:=int(id.substr(4)) if id.begins_with("slot") else -1
 if ui.menu_open!="" and not id.begins_with("menu:") and not id.begins_with("choose:"):ui.menu_open=""
 ui.queue_redraw()
 match e.button_index:
  MOUSE_BUTTON_LEFT:
   if slot<0:return false
   press_slot(slot,not e.shift_pressed and not e.ctrl_pressed)
   return true
  MOUSE_BUTTON_MIDDLE:
   if slot<0:return false
   if slot<12 and game.s.items.slots[slot]!=null:submit("keep",{"slot":slot})
   return true
  MOUSE_BUTTON_RIGHT:
   if ui.grab>=0:let_go()
   elif id=="salvageQ":ui.salvage_q=(ui.salvage_q+3)%4
   elif ui.forge!="":ui.set_forge("")
   elif slot>=0:
    var filled:bool=game.s.items.slots[slot]!=null if slot<12 else game.s.belt[slot-12]!=null
    ui.held=slot if filled and ui.held!=slot else -1
   elif ui.held>=0:ui.held=-1
   elif id.begins_with("loot"):gear_event(id)
   else:return false
   return true
 return false
