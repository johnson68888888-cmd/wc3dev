# Inventory and forge routing. The native validator owns all prices, targeting and durability checks.
extends RefCounted
var game
var ui

func submit(act:String,args:Dictionary={})->bool:
 var cmd:=args.duplicate()
 cmd.act=act
 return game.order({"op":"gear","cmd":cmd},changed_gear.bind(act))

func changed_gear(act:String)->void:
 ui.pending=""
 ui.carry_from=-1
 if ui.smith>=0 and game.s.items.slots[ui.smith]==null:ui.smith=-1
 if act=="practice":
  ui.say("演练装备已落在英雄周围，按 "+ui.key_text("sweep")+" 拾取")
  ui.inventory=false
 if act=="claim":
  ui.say("传奇已落地，按 "+ui.key_text("sweep")+" 拾取附近物品")
  if game.s.items.offers.is_empty():ui.inventory=false

func showing(slot:int)->void:
 ui.pending=""
 ui.socket=0
 ui.smith=slot
 ui.smith_page=1 if slot>=0 and game.s.items.slots[slot].ink!=null else 0
 ui.carry_from=-1
 ui.queue_redraw()

func gear_open(id:String)->bool:
 if not id.begins_with("wear"):return false
 var i:=int(id.substr(4))
 if game.s.items.slots[i]!=null:showing(i)
 return true

func equip_slot(i:int)->void:
 if ui.carry_from>=0:
  if i==ui.carry_from:ui.carry_from=-1
  else:submit("transfer",{"slot":ui.carry_from,"to":i})
 elif game.s.items.slots[i]!=null:
  if Input.is_key_pressed(KEY_SHIFT):ui.carry_from=i
  elif ui.smith>=0:showing(i)
  else:submit("equip",{"slot":i})

func decision(id:String)->bool:
 if ui.pending==id:
  ui.pending=""
  return true
 ui.pending=id
 return false

func forge_command(id:String)->bool:
 var slot:int=ui.smith
 if slot<0:return false
 var single:={"slot":slot}
 if id.begins_with("craft"):
  ui.smith_page=int(id.right(1))
  ui.pending=""
 elif id=="enhance":submit("hammer",single)
 elif id=="lockGear":submit("keep",single)
 elif id in ["discard","melt","trade"]:
  if decision(id):submit(id,single)
 elif id.begins_with("etch"):submit("inscribe",{"slot":slot,"index":int(id.right(1))})
 elif id.begins_with("rerolled"):submit("decide",{"slot":slot,"pick":int(id.right(1))})
 elif id=="original":submit("decide",single)
 elif id.begins_with("hole"):ui.socket=int(id.right(1))
 elif id=="eject":submit("socket",{"slot":slot,"hole":ui.socket})
 elif id.begins_with("gem"):submit("socket",{"slot":slot,"hole":ui.socket,"jewel":int(id.substr(3))})
 elif id=="refine":submit("promote",single)
 elif id.begins_with("infuse"):
  if decision(id):submit("promote",{"slot":slot,"leg":int(id.substr(6))})
 elif id.begins_with("offer"):
  if decision(id):
   var j:=int(id.substr(5))
   var leg:int=game.s.items.slots[j].leg
   submit("promote",{"slot":slot,"leg":leg,"sacrifice":j,"confirmed":true})
 else:return false
 return true

func gear_event(id:String)->bool:
 if id.begins_with("loot"):submit("pickup",{"id":int(id.substr(4))})
 elif id=="legends":
  game.controls.cancel()
  ui.inventory=true
  ui.bag_page=1
 elif id=="sample":
  submit("practice")
 elif id=="sweep":submit("sweep",{"min":ui.minimum})
 elif not ui.inventory:return false
 elif id.begins_with("wear"):equip_slot(int(id.substr(4)))
 elif id.begins_with("bagPage"):
  ui.bag_page=int(id.right(1))
  showing(-1)
 elif id.begins_with("wish"):
  var leg:=int(id.substr(4))
  submit("wish",{"leg":leg if game.s.items.wish!=leg else null})
 elif id.begins_with("claim"):
  if game.s.items.offers.is_empty():return true
  var a:Dictionary=game.s.items.offers.front()
  submit("claim",{"id":int(a.id),"leg":int(id.substr(5))})
 elif id.begins_with("minimum"):ui.Prefs.put("lootMin",float(id.right(1)))
 elif id.begins_with("autoMelt"):
  var q:=int(id.right(1))-1
  submit("auto",{"q":q if q>=0 else null})
 elif id=="bagSort":
  submit("sort")
  showing(-1)
 elif id=="clearBag":
  if decision(id):submit("clear",{"q":game.world.rules.stores.bag.maxQ})
 elif id=="reclaim":submit("reclaim")
 elif id=="smith":
  if ui.smith>=0:showing(-1)
  else:
   for j in 12:
    if game.s.items.slots[j]!=null:
     showing(j)
     return true
   ui.say("暂无可锻造的装备")
 else:return forge_command(id)
 return true
