# Inspect the field and the settlement screens.
extends "res://qa/console.gd"

# What the hand draws on the field, and that every press is answered in the same picture.
func field()->void:
 await construction_menu()
 action("recommend")
 await frames()
 action("found")
 if not await funded():return
 var ui=game.hud
 var w=game.world
 var home:=Vector2(game.s.home[0],game.s.home[1])
 game.set_pause(true)
 w.stand(home+Vector2(0,3),30.,.55)
 game.controls.aim()
 await frames(8)
 await field_selection(ui,w)
 var barracks:=await field_buildings(ui,w,home)
 if barracks>=0:
  await field_walls(ui,w,home)
  await field_orders(ui,w,home,barracks)
 game.menu()
 await frames(4)
 await field_army(ui,w)
 game.set_pause(true)
 game.controls.cancel()
 game.menu()
 await frames(4)

func field_selection(ui,w)->void:
 var man:=body("ranger-unit")
 click(w.pixel(man,.9))
 check(game.sim.chosen()[0]==1,"a click selects before the next step")
 await pic("one")
 check(w.signs.rings.multimesh.instance_count==1,"one ring")
 action("all")
 await frames(6)
 await pic("group",w.pixel(body("ranger-unit",1),.9))
 check(game.controls.cursor=="select","cursor over an own soldier")
 click(Vector2(700,250),MOUSE_BUTTON_RIGHT)
 await wait_for(settled,"move order")
 await frames(2)
 ui.pointer=Vector2(-9,-9)
 save_picture("move",.95)
 game.set_pause(true)
 hotkey(KEY_A)
 check(ui.intent=="assault","A aims")
 await pic("aim",Vector2(700,330))
 check(game.controls.cursor=="target","cursor while aiming")
 hotkey(KEY_ESCAPE)
 check(ui.intent=="" and game.sim.chosen()[0]>0,"Esc drops the aim and keeps the selection")
 hotkey(KEY_ESCAPE)
 check(game.sim.chosen()[0]==0,"Esc clears the selection")
 button_at(Vector2(420,180),true)
 motion(Vector2(1010,560))
 ui.pointer=Vector2(1010,560)
 await frames(4)
 save_picture("box",.95)
 button_at(Vector2(1010,560),false)
 check(game.sim.chosen()[0]>=2,"box takes the soldiers")
 hotkey(KEY_1,true)
 await frames(4)
 hotkey(KEY_ESCAPE)
 hotkey(KEY_1)
 check(game.sim.chosen()[0]>=2,"a digit recalls the squad")
 hotkey(KEY_SPACE)
 hotkey(KEY_F)
 hotkey(KEY_F)
 check(ui.trailing,"F twice follows")
 await pic("follow")
 hotkey(KEY_ESCAPE)
 ui.trailing=false
 game.set_pause(true)
 await wait_for(settled,"pause after following")

func field_buildings(ui,w,home:Vector2)->int:
 w.stand(home+Vector2(0,3),30.,.55)
 game.controls.aim()
 click(w.pixel(home,1.5))
 await frames(4)
 await pic("keep",w.pixel(home,1.5))
 var tower:=Ids.site("tower")
 var spot:=free_place(tower,home,6.)
 if spot==home:
  check(false,"free tower site in view")
  return -1
 game.order({"op":"build","k":tower,"p":[spot.x,spot.y]})
 await wait_for(settled,"tower order")
 click(w.pixel(spot,.4))
 await pic("works")
 var built:Array=game.s.sites.filter(func(b):return b.own and b.k==tower)
 if built.is_empty():
  check(false,"tower at "+str(spot))
  return -1
 if not await complete_site(built[0]):return -1
 await frames(6)
 await pic("tower")
 var barracks:=Ids.site("barracks")
 var hall:=free_place(barracks,home,8.)
 if hall==home:
  check(false,"free barracks site in view")
  return -1
 game.controls.action("build%d"%barracks)
 motion(w.pixel(hall))
 await frames(2)
 await pic("ghost",w.pixel(hall))
 check(game.controls.cursor=="default","cursor over a free place")
 motion(w.pixel(home))
 await pic("refused",w.pixel(home))
 check(game.controls.cursor=="invalid","cursor over a taken place")
 motion(w.pixel(hall))
 button_at(w.pixel(hall),true)
 button_at(w.pixel(hall),false)
 check(ui.placing<0,"placement ends with the building")
 await wait_for(settled,"barracks placement")
 check(game.s.sites.any(func(b):return int(b.k)==barracks),"barracks laid")
 return barracks

func field_walls(ui,w,home:Vector2)->void:
 var wall:=Ids.site("wall")
 game.controls.action("build%d"%wall)
 var a:=home+Vector2(-9,6)
 var b:=home+Vector2(-3,8)
 motion(w.pixel(a))
 button_at(w.pixel(a),true)
 motion(w.pixel(b))
 await frames(20)
 await pic("wall",w.pixel(b))
 button_at(w.pixel(b),false)
 check(ui.placing==wall,"walls stay in hand")
 hotkey(KEY_ESCAPE)
 await wait_for(settled,"wall line placed")
 check(game.s.sites.filter(func(s):return int(s.k)==wall).size()>1,"a drag lays a row")

func field_orders(ui,w,home:Vector2,barracks:int)->void:
 action("all")
 await frames(4)
 for q in [Vector2(6,-9),Vector2(14,-2),Vector2(12,9)]:
  click(w.pixel(home+q),MOUSE_BUTTON_RIGHT,true)
 game.set_pause(true)
 await wait_for(settled,"queued route")
 await pic("queue")
 await play_steps(500)
 for s in game.s.sites:
  if int(s.k)==barracks:click(w.pixel(Vector2(s.x,s.z),.8))
 click(w.pixel(home+Vector2(1,7)),MOUSE_BUTTON_RIGHT)
 game.set_pause(true)
 await wait_for(settled,"rally order")
 var selected:Dictionary=game.selected()
 check(selected.get("k")==barracks and selected.rally!=null,"rally at the barracks, found "+ui.toast)
 await pic("rally")
 game.controls.cancel()

func field_army(ui,w)->void:
 action("siege")
 await frames()
 action("invasion")
 if not await entered():return
 w.stand(Vector2(0.,24.),42.,0.)
 game.controls.aim()
 action("all")
 await frames(8)
 await pic("army-near")
 await play_steps(240,2)
 await pic("fight")
 w.stand(Vector2(0.,8.),130.,0.)
 game.controls.aim()
 await frames(6)
 await pic("army-far")
 # A press while the battle is at its worst: how long until the ring data holds it, and what the search costs.
 var worst:=0
 var total:=0
 for i in 40:
  var start:=Time.get_ticks_usec()
  game.controls.hand()
  var took:=Time.get_ticks_usec()-start
  worst=maxi(worst,took)
  total+=took
  ui.pointer=Vector2(300+i*22,200+i*7)
 print("MEASURE pick mean us=",total/40," worst us=",worst)
 var start:=Time.get_ticks_usec()
 for i in 20:w.signs.lay()
 print("MEASURE rings us=",(Time.get_ticks_usec()-start)/20," chosen=",game.sim.chosen()[0])
 start=Time.get_ticks_usec()
 for i in 20:w.upload(w.signs.bars,game.sim.bars(0))
 print("MEASURE bars us=",(Time.get_ticks_usec()-start)/20," shown=",w.signs.bars.multimesh.instance_count)
 start=Time.get_ticks_usec()
 game.order({"op":"clear"})
 print("MEASURE clear us=",Time.get_ticks_usec()-start," left=",game.sim.chosen()[0])
 check(game.sim.chosen()[0]==0,"cleared at once in battle")

# Names over what lies on the ground, and the numbers of a fight.
func spoils()->void:
 var ui=game.hud
 action("choose")
 await frames()
 action("drill"+str(Ids.unit("ranger")))
 if not await entered():return
 game.controls.action("sample")
 await frames(4)
 game.controls.cancel()
 var w=game.world
 var h=game.s.leader
 game.set_pause(true)
 w.stand(Vector2(h.x,h.z),24.,.55)
 game.controls.aim()
 game.controls.action("hero")
 await frames(6)
 await pic("hero-ring")
 for near in game.s.items.ground:
  var p:Vector2=w.pixel(Vector2(near.p[0],near.p[1]),.58)
  if ui.on_field(p) and game.controls.actor_at(p)==0:
   await pic("loot",p)
   break
 check(game.controls.cursor=="pickup","cursor over a drop")
 game.controls.action("sweep")
 await wait_for(settled,"collect practice loot")
 await inspect_foe(w)
 for i in 6:
  await play_steps(48,2)
  await pic("blows%d"%i)
 game.controls.cancel()
 game.menu()
 await frames(4)

func inspect_foe(w)->void:
 # Pick while the drill is still at step zero, before any walker dies or walks behind the hero.
 var p:=Vector2.INF
 for k in w.rules.units.size():
  if not w.rules.units[k].uid.contains("walker"):continue
  var foe:PackedFloat32Array=game.sim.batch(k)
  for i in range(0,foe.size(),16):
   var q:=Vector2(foe[i+3],foe[i+11])
   w.stand(q,24.,.55)
   game.controls.aim()
   var pixel:Vector2=w.pixel(q,.9)
   if game.hud.on_field(pixel) and game.controls.actor_at(pixel)<0:
    p=pixel
    break
  if p.is_finite():break
 if not p.is_finite():
  check(false,"visible live walker for inspection")
  return
 var id:int=-game.controls.actor_at(p)
 motion(p)
 await wait_for(func():return game.controls.cursor=="attack","attack cursor for foe %d"%id)
 await pic("foe-hover",p)
 click(p)
 await wait_for(settled,"inspect foe")
 await pic("foe-picked")
 var seen=game.s.orders.inspect
 check(seen!=null and seen.id==id,"inspected foe %d, found %s"%[id,seen.id if seen!=null else null])
