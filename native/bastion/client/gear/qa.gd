# Exercise the same mouse and keyboard paths available in an ordinary drill.
extends "res://city/qa.gd"
func run(host,path:String)->void:
 game=host
 out=path+"/"
 await frames(4)
 action("choose")
 await frames()
 action("drill"+str(Ids.unit("ranger")))
 for i in 120:
  await frames(1)
  if game.mode=="battle":break
 await frames(6)
 if game.mode!="battle":
  check(false,"open hero drill")
  game.shutdown(1)
  return
 var w=game.world
 check(game.s.shop and game.s.sites.size()==2,"practice shop in reach")
 var shop:Dictionary=game.s.sites[1]
 click(w.pixel(Vector2(shop.x,shop.z)))
 await frames()
 check(game.hud.tab==4,"shop counter")
 await shot("native-store")
 var gold:float=game.s.gold
 for i in [0,0,1,2]:
  action("buy"+str(i))
  gold-=w.rules.stores.items[i].gold
  await frames()
 check(game.s.belt[0]!=null and game.s.belt[0].count==2 and game.s.gold==gold,"purchases")
 hotkey(KEY_V)
 await frames()
 check(game.hud.inventory,"inventory")
 await shot("native-belt")
 action("sell0")
 await frames()
 check(game.s.belt[0].count==1 and game.s.gold==gold+20,"sell one")
 click(Vector2(1181,410),MOUSE_BUTTON_RIGHT)
 await frames()
 action("stack1")
 await frames()
 check(game.s.belt[0].item==1 and game.s.belt[1].item==0,"swap belt")
 action("stack1")
 await frames()
 check(game.s.belt[1]!=null and game.s.item_cd[0]==0,"full health")
 hotkey(KEY_ESCAPE)
 hotkey(KEY_KP_7)
 await frames()
 check(game.s.haste>game.s.step and game.s.belt[0]==null,"bloodlust")
 check(game.save_game(),"save items")
 var save:String=game.sim.snapshot()
 hotkey(KEY_KP_9)
 await play(4)
 check(game.s.belt[2]==null and game.s.leader.z<9.,"recall")
 await shot("native-return")
 check(game.restore_game() and save==game.sim.snapshot(),"restore belt")
 game.enter()
 await frames()
 await smithing()
 print("INVENTORY QA failures=",failed)
 game.shutdown(0 if not failed else 1)
func press(id:String)->void:
 action(id)
 await frames(2)

func right(id:String)->void:
 for a in game.hud.buttons:
  if a[1]==id:
   click(a[0].get_center(),MOUSE_BUTTON_RIGHT)
   await frames()
   return
 check(false,"no right target "+id)

func smithing()->void:
 await press("inventory")
 await press("sample")
 check(game.s.items.ground.size()==6 and game.s.items.offers.size()==1,"practice loot")
 hotkey(KEY_F10)
 await shot("native-trophies")
 hotkey(KEY_F10)
 await shot("native-ground")
 hotkey(KEY_I)
 await frames()
 print("EQUIPPED ",game.s.items.sets," remaining ",game.s.items.ground.size())
 check(game.s.items.ground.is_empty() and game.s.items.sets[0]==3,"equip hunter")
 await press("legends")
 await shot("native-legends")
 var option:Dictionary=game.s.items.offers.front()
 await press("claim"+str(int(option.keys[0])))
 hotkey(KEY_I)
 await frames()
 print("OFFER ",game.s.items.offers.size()," ground ",game.s.items.ground.size()," visible ",game.hud.inventory)
 check(game.s.items.offers.is_empty() and game.s.items.ground.is_empty(),"claim legend")
 hotkey(KEY_V)
 await frames()
 await shot("native-cargo")
 if game.s.items.slots[5].q!=2:
  var moved:=false
  for i in range(6,12):
   var g=game.s.items.slots[i]
   if g!=null and g.slot==5 and g.q==2:
    await press("wear"+str(i))
    moved=true
  check(moved,"blue trinket worn")
 await right("wear5")
 check(game.hud.smith==5,"inspect")
 if game.hud.smith!=5:return
 await press("craft1")
 await press("etch1")
 check(game.s.items.slots[5].ink!=null,"inscribe")
 await shot("native-ink")
 await press("rerolled2")
 await press("craft3")
 await press("refine")
 check(game.s.items.slots[5].q==3,"purple")
 await shot("native-purple")
 if game.s.items.slots[5].choices.is_empty():
  check(false,"no legend choices")
  return
 var k:int=game.s.items.slots[5].choices[0]
 await press("infuse"+str(k))
 await press("infuse"+str(k))
 check(game.s.items.slots[5].q==4,"orange")
 await press("craft2")
 await press("gem5")
 check(game.s.items.slots[5].holes[0]==5,"gem")
 await shot("native-gems")
 await press("craft0")
 for n in 10:await press("enhance")
 check(game.s.items.levels[5]==10,"buff 10")
 await press("lockGear")
 check(game.s.items.slots[5].keep,"locked")
 await shot("native-smith")
 check(game.save_game(),"gear save")
 var save:String=game.sim.snapshot()
 await press("lockGear")
 await press("melt")
 await press("melt")
 check(game.s.items.slots[5]==null,"melt")
 check(game.restore_game() and game.sim.snapshot()==save,"replay armor")
 game.enter()
 await frames()
