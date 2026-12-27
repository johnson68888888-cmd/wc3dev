# Shared inventory input. Every mutation is a command, including keyboard use outside the shop.
extends "res://gear/actions.gd"

func goods(id:String)->bool:
 if gear_event(id):return true
 if id=="inventory":
  if game.s.leader==null:
   ui.say("请先在祭坛召唤英雄")
   return true
  var activate:bool=not ui.inventory
  game.controls.cancel()
  ui.inventory=activate
  ui.bag_page=0
  return true
 for token in ["drink","buy","sell","stack"]:
  if not id.begins_with(token):continue
  var slot:=int(id.right(1))
  if token=="buy":game.order({"op":"buy","k":slot})
  elif token=="sell":game.order({"op":"sell","slot":slot})
  elif token=="stack" and ui.swapping>=0:
   if slot!=ui.swapping:game.order({"op":"rearrange","slot":ui.swapping,"to":slot})
  else:
   var item=game.s.belt[slot]
   if item!=null:
    var recall:bool=item.item==2
    game.order({"op":"use","slot":slot},recalled if recall else Callable())
  ui.swapping=-1
  return true
 return false

func recalled()->void:
 game.world.focus=Vector2(game.s.leader.x,game.s.leader.z)
 game.controls.aim()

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

func right_inventory(id:String)->bool:
 if id.begins_with("loot"):return gear_event(id)
 if not ui.inventory:return false
 if ui.carry_from>=0:
  ui.carry_from=-1
  ui.queue_redraw()
  return true
 if gear_open(id):return true
 if id.begins_with("stack") and ui.swapping<0:
  var slot:=int(id.right(1))
  if game.s.belt[slot]!=null:ui.swapping=slot
 elif ui.swapping>=0:ui.swapping=-1
 else:game.controls.cancel()
 ui.queue_redraw()
 return true
