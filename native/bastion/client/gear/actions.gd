# Gear clicks. The simulation owns every price, target and lock; this only turns ids into its commands.
extends RefCounted
var game
var ui
var hold_token:=0
var hold_fired:=false

func submit(act:String,args:Dictionary={},done:=Callable())->bool:
 var cmd:=args.duplicate()
 cmd.act=act
 return game.order({"op":"gear","cmd":cmd},changed_gear.bind(act,done))

func changed_gear(act:String,done:Callable)->void:
 if act=="practice":ui.say(tr("演练装备已落在英雄周围，按 {0} 拾取").format([ui.key_text("sweep")]))
 if done.is_valid():done.call()
 ui.queue_redraw()

# One press of a slot, in forge mode or out of it.
func slot_click(i:int,shift:=false,ctrl:=false)->void:
 var items:Array=game.s.items.slots
 var filled:bool=items[i]!=null if i<12 else game.s.belt[i-12]!=null
 var from:int=ui.held
 ui.held=-1
 if ui.forge!="" and ui.forge!="autoGear":
  forge_click(i,filled and i<12,shift)
 elif from>=0:
  if from!=i and ui.unchanged(from,ui.held_item):move_item(from,i)
 elif not filled:return
 elif shift:sell_slot(i)
 elif ctrl:drop_slot(i)
 elif i>=12:drink(i-12)
 else:submit("equip",{"slot":i})

func move_item(from:int,to:int)->void:
 if from<12 and to<12:submit("transfer",{"slot":from,"to":to})
 elif from>=12 and to>=12:game.order({"op":"rearrange","slot":from-12,"to":to-12})
 else:ui.say(tr("放不进这一格"))

func sell_slot(i:int)->void:
 if i<12:submit("trade",{"slot":i})
 else:game.order({"op":"sell","slot":i-12})

func drop_slot(i:int)->void:
 if i<12:submit("discard",{"slot":i})
 else:ui.say(tr("商店物品只能出售"))

func drink(slot:int)->void:
 var item=game.s.belt[slot]
 if item==null:return
 game.order({"op":"use","slot":slot},recalled if item.item==2 else Callable())

func recalled()->void:
 game.world.focus=Vector2(game.s.leader.x,game.s.leader.z)
 game.controls.aim()

func forge_click(i:int,gear:bool,shift:bool)->void:
 if not gear:return
 var g:Dictionary=game.s.items.slots[i]
 match ui.forge:
  "salvage":submit("melt",{"slot":i})
  "gearUp":
   var times:=1
   if shift:
    var d:Dictionary=game.world.rules.stores.upgrade
    var n:int=game.s.items.levels[g.slot]
    var iron:float=game.s.items.mats[0]
    times=0
    while n<d.max and iron>=d.cost[n][0]:
     iron-=d.cost[n][0]
     n+=1
     times+=1
   for j in maxi(1,times):submit("hammer",{"slot":i})
  "reroll":
   if g.aff.size()<2:ui.say(tr("没有可以铭刻的词条"))
   else:ui.set_bench(i)
  _:ui.set_bench(i)

# Held in upgrade mode, the hammer falls again and again until the button is let go or it is refused.
func hold_start(i:int)->void:
 hold_token+=1
 hold_fired=false
 game.get_tree().create_timer(.35).timeout.connect(hold_tick.bind(i,hold_token))

func hold_tick(i:int,token:int)->void:
 if token!=hold_token or game.mode!="battle" or ui.forge!="gearUp" or ui.grab!=i:return
 if not ui.unchanged(i,ui.grab_item):return
 hold_fired=true
 submit("hammer",{"slot":i},func():
  if token==hold_token:game.get_tree().create_timer(.12).timeout.connect(hold_tick.bind(i,token)))

func wear_better()->void:
 var best:={}
 for i in range(6,12):
  var g=game.s.items.slots[i]
  if g!=null and g.gain>0 and (not best.has(g.slot) or g.gain>game.s.items.slots[best[g.slot]].gain):best[g.slot]=i
 if best.is_empty():ui.say(tr("背包里没有比身上更好的装备"))
 # Each swap puts the old piece into the same place of the bag, so the other places stay true.
 for i in best.values():submit("equip",{"slot":i})

func set_auto(patch:Dictionary,q=game.s.items.auto)->void:
 var o:Dictionary=game.s.items.routine.duplicate()
 o.merge(patch,true)
 o.cap=int(o.cap)
 o.reserve=int(o.reserve)
 o.priority=int(o.priority)
 submit("auto",{"q":q if q==null else int(q),"routine":o})

func auto_event(id:String)->void:
 var o:Dictionary=ui.routine()
 var on=game.s.items.auto
 if id=="auto:pick":set_auto({"radius":0. if o.radius>0 else ui.auto_mem.radius})
 elif id=="auto:melt":set_auto({},null if on!=null else ui.auto_mem.q)
 elif id=="auto:up":set_auto({"cap":0 if o.cap>0 else ui.auto_mem.cap})
 elif id.begins_with("menu:"):
  var key:=id.substr(5)
  ui.menu_open=key if ui.menu_open!=key else ""
 elif id.begins_with("choose:"):
  var part:=id.split(":")
  var v=ui.auto_choices(part[1])[int(part[2])][0]
  ui.menu_open=""
  if part[1]=="q":set_auto({},v)
  else:set_auto({part[1]:v})

func bench_event(id:String)->bool:
 var slot:int=ui.bench
 if id=="benchoff":ui.set_bench(-1)
 elif slot<0:return false
 elif id.begins_with("inkrow"):ui.ink_at=int(id.substr(6))
 elif id.begins_with("inknew"):ui.ink_pick=int(id.substr(6))
 elif id=="inkroll":submit("inscribe",{"slot":slot,"index":ui.ink_at},func():ui.ink_pick=0)
 elif id=="inkapply":submit("decide",{"slot":slot,"pick":ui.ink_pick},func():ui.ink_pick=0)
 elif id=="inkkeep":submit("decide",{"slot":slot},func():ui.ink_pick=0)
 elif id.begins_with("route"):
  ui.route=int(id.substr(5))
  ui.donor=-1
 elif id.begins_with("donor"):ui.donor=int(id.substr(5))
 elif id=="rise":
  var g:Dictionary=game.s.items.slots[slot]
  var leg=ui.chosen_legend(g)
  var args:={"slot":slot}
  if leg!=null:args.leg=int(leg)
  if g.q==3 and ui.route<0:args.merge({"sacrifice":ui.donor,"confirmed":true})
  submit("promote",args,func():ui.set_forge(""))
 elif id.begins_with("hole"):ui.hole=int(id.substr(4))
 elif id=="eject":submit("socket",{"slot":slot,"hole":ui.hole})
 elif id.begins_with("gem"):submit("socket",{"slot":slot,"hole":ui.hole,"jewel":int(id.substr(3))})
 else:return false
 return true

func gear_event(id:String)->bool:
 if id.begins_with("loot"):submit("pickup",{"id":int(id.substr(4))})
 elif id.begins_with("slot"):slot_click(int(id.substr(4)),Input.is_key_pressed(KEY_SHIFT),
  Input.is_key_pressed(KEY_CTRL))
 elif id=="sample":submit("practice")
 elif id=="craft":submit("craft")
 elif id=="sweep":submit("sweep",{"min":0})
 elif id.begins_with("forge:"):
  var mode:=id.substr(6)
  ui.set_forge("" if mode==ui.forge else mode)
 elif id.begins_with("drawer:"):
  var key:=id.substr(7)
  if key=="":ui.drawer=""
  else:ui.set_drawer(key)
  if key=="ready":ui.ready_seen=int(game.s.wave)
 elif id.begins_with("auto:") or id.begins_with("menu:") or id.begins_with("choose:"):auto_event(id)
 elif id=="offer_fold":
  var top:int=game.s.items.offers[0].id
  ui.folded=0 if ui.folded==top else top
 elif id.begins_with("claim"):
  if not game.s.items.offers.is_empty():submit("claim",{"id":int(game.s.items.offers[0].id),"leg":int(id.substr(5))})
 elif id.begins_with("wish"):
  var leg:=int(id.substr(4))
  var old=game.s.items.wish
  submit("wish",{"leg":null if old!=null and int(old)==leg else leg})
  ui.drawer=""
 elif id=="reclaim":
  var n:int=ui.reclaim_list().size()
  var paid:String=ui.reclaim_gain()
  submit("reclaim",{},func():ui.say(tr("回收了地上 {0} 件低级装备：{1}").format([int(n),paid])))
 elif id=="bagSort":submit("sort")
 elif id=="sortGain":submit("sort",{"gain":true})
 elif id=="wearBetter":wear_better()
 elif id=="clearBag":submit("clear",{"q":ui.salvage_q})
 elif id=="salvageQ":ui.salvage_q=(ui.salvage_q+1)%4
 elif id=="tidy":
  for i in ui.spares():submit("melt",{"slot":i})
 elif id=="advice":
  var i:int=ui.advice()
  if i>=0:submit("hammer",{"slot":i})
 else:return bench_event(id)
 return true
