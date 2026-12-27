# Walks every screen of the interface once and keeps a picture of each.
extends "res://thread_qa.gd"
func pic(id:String,p:=Vector2(-9,-9))->void:
 var ui=game.hud
 ui.pointer=p
 ui.expire=0
 ui.queue_redraw()
 await frames(5)
 check(get_viewport().get_texture().get_image().save_jpg(out+id+".jpg",.95)==OK,id)

func over(id:String)->Vector2:
 for b in game.hud.buttons:
  if b[1]==id:return b[0].get_center()
 return Vector2(-9,-9)

func entered()->void:
 for i in 160:
  await frames(1)
  if game.mode=="battle":break
 check(game.mode=="battle","enter")
 await frames(8)

func stand(pos:Vector2,zoom:float)->void:
 game.world.focus=pos
 game.world.zoom=zoom
 game.controls.aim()
 await frames(6)

func run(host,path:String)->void:
 game=host
 out=path+"/"
 var ui=game.hud
 var only:=""
 for a in OS.get_cmdline_user_args():
  if a.begins_with("only="):only=a.trim_prefix("only=")
 await frames(6)
 if only in ["","menu"]:
  await pic("menu")
  action("siege")
  await pic("menu-siege")
  action("choose")
  await pic("menu-heroes")
  var stamp:=Time.get_ticks_msec()
  action("new")
  print("MEASURE sheet ms=",Time.get_ticks_msec()-stamp)
  await frames(16)
  await pic("sheet")
  action("format3")
  await pic("sheet-war")
  action("edit00")
  await pic("sheet-list")
  action("dismiss")
  await frames()
  action("format0")
 if only in ["","city"]:
  action("new")
  await frames()
  var spot:Vector2=ui.sheet_maps[ui.region].starts.map(func(v):return Vector2(v[0],v[1])).back()
  click(ui.on_chart(spot)+ui.page_shift())
  check(ui.home==spot,"a click on the map picks the town under it")
  action("recommend")
  await frames()
  action("found")
  await entered()
  var home:=Vector2(game.s.home[0],game.s.home[1])
  await stand(home+Vector2(0,1.3),25.)
  await pic("open",over("build"+str(Ids.site("barracks"))))
  action("all")
  await frames()
  await pic("squad",over("hold"))
  action("home")
  await frames()
  game.controls.action("tab1")
  await pic("keep")
  for key in ["barracks","tower"]:
   var k:int=Ids.site(key)
   var size:Vector2=ui.dims(game.world.rules.buildings[k],false)*.5
   for j in 60:
    var q:Vector2=(home+Vector2.from_angle(j*.7)*(6.+j*.12)-size).round()+size
    if game.sim.check_site(k,q.x,q.y,false)=="":
     game.order({"op":"build","k":k,"p":[q.x,q.y]})
     break
   await frames(20)
   if key=="barracks":await pic("works")
   game.set_speed(4)
   game.set_pause(false)
   await get_tree().create_timer(3.6).timeout
   game.set_pause(true)
   if key=="barracks":
    game.controls.action("tab1")
    await frames(4)
    action("train"+str(Ids.unit("ranger-unit")))
    await frames(10)
    await pic("barracks",over("train"+str(Ids.unit("guardsman"))))
   else:await pic("tower")
  var one:PackedFloat32Array=game.sim.batch(Ids.unit("ranger-unit"))
  if one.size()>12:
   click(game.world.pixel(Vector2(one[3],one[11]),.8))
   await frames(6)
   await pic("soldier")
  action("deputy")
  await pic("deputy")
  action("academy")
  await pic("tech")
  action("city-tab")
  await pic("tech-city")
  game.controls.cancel()
  game.controls.action("menu")
  await pic("pause")
  game.dialog=false
  game.menu()
  await frames(4)
 if only in ["","hero"]:await hero_tour()
 if only in ["","siege"]:
  action("siege")
  await frames()
  action("five")
  await entered()
  action("all")
  await frames(4)
  await pic("army")
  action("boss1")
  await frames(4)
  await pic("lord")
 print("UI QA failures=",failed)
 game.shutdown(0 if not failed else 1)

func act(id:String,n:=6)->void:
 game.controls.action(id)
 await frames(n)

# Slot of the first piece that passes, or -1.
func find_gear(ok:Callable)->int:
 for i in 12:
  var g=game.s.items.slots[i]
  if g!=null and ok.call(g):return i
 return -1

func spot(i:int)->Vector2:
 for row in game.hud.slot_boxes:
  if row[0]==i:return row[1].get_center()
 return Vector2(-9,-9)

func pull(from:Vector2,to:Vector2,shot:="")->void:
 mouse(from,MOUSE_BUTTON_LEFT,true)
 slide(from.lerp(to,.5))
 slide(to)
 await frames(3)
 if shot!="":await pic(shot,to)
 mouse(to,MOUSE_BUTTON_LEFT,false)
 await frames(5)

func mouse(p:Vector2,button:int,down:bool)->void:
 var e:=InputEventMouseButton.new()
 e.position=p
 e.button_index=button
 e.pressed=down
 game.controls.process(e)

func slide(p:Vector2)->void:
 var e:=InputEventMouseMotion.new()
 e.position=p
 e.button_mask=MOUSE_BUTTON_MASK_LEFT
 game.controls.process(e)

func hero_tour()->void:
 var ui=game.hud
 action("choose")
 await frames()
 action("drill"+str(Ids.unit("ranger")))
 await entered()
 var shop:Dictionary=game.s.sites[1]
 click(game.world.pixel(Vector2(shop.x,shop.z)))
 await frames(4)
 await pic("shop",over("buy1"))
 await act("buy0")
 await act("buy1")
 await act("hero")
 await pic("hero",over("skill0"))
 await pic("hero-learn",over("learn0"))
 await act("learn0")
 await act("talents")
 await act("pick0")
 await pic("talents")
 await act("pick0")
 check(game.s.leader.gifts[0]==0,"talent")
 await act("sample")
 await frames(6)
 check(game.s.items.ground.size()==6 and game.s.items.offers.size()==1,"practice loot")
 await pic("hero-drops")
 await pic("hero-plate",over("loot"+str(int(game.s.items.ground[0].id))))
 await act("claim"+str(int(game.s.items.offers[0].keys[0])))
 check(game.s.items.offers.is_empty(),"claim legend")
 await act("sweep")
 check(game.s.items.ground.is_empty(),"sweep")
 await pic("gear",spot(0))
 await pic("gear-bag",spot(6))
 await pic("figures",Vector2(480,700)+Vector2((ui.wide-1600.)*.5,ui.tall-900.))
 var three:=find_gear(func(g):return g.q==3 and g.set==null)
 await act("forge:gearUp")
 await pic("forge-up",spot(0))
 mouse(spot(0),MOUSE_BUTTON_LEFT,true)
 await get_tree().create_timer(1.2).timeout
 mouse(spot(0),MOUSE_BUTTON_LEFT,false)
 await frames(6)
 print("HELD UPGRADES ",game.s.items.levels[0])
 check(game.s.items.levels[0]>1,"hold to upgrade")
 await act("forge:reroll")
 await pic("forge-reroll")
 await act("inkroll")
 await act("inknew1")
 await pic("forge-ink")
 await act("inkapply")
 await act("forge:promote")
 if three>=0:await act("slot%d"%three)
 await pic("forge-promote")
 await act("route-1")
 await pic("forge-offer")
 await act("route0")
 await act("rise",10)
 check(ui.forge=="","promoted")
 await pic("promoted")
 await act("forge:socket")
 var holed:=find_gear(func(g):return not g.holes.is_empty())
 await act("slot%d"%holed)
 await act("gem4")
 check(game.s.items.slots[holed].holes[0]==4,"gem")
 await pic("forge-socket")
 await act("forge:autoGear")
 await act("auto:up")
 await act("menu:cap")
 await pic("forge-auto")
 check(game.s.items.routine.cap>0,"automation")
 await act("auto:up")
 for key in ["ready","materials","wish"]:
  await act("drawer:"+key)
  await pic("drawer-"+key)
 await act("drawer:")
 var full:=find_gear(func(_g):return true)
 var free:=-1
 for i in range(6,12):
  if game.s.items.slots[i]==null:free=i
 if free>=0:
  await pull(spot(full),spot(free),"drag-slot")
  check(game.s.items.slots[free]!=null and game.s.items.slots[full]==null,"drag to the bag")
  var centre:=Vector2(ui.wide*.6,ui.tall*.5)
  await pull(spot(free),centre,"drag-drop")
  check(game.s.items.ground.size()==1,"drag to the ground")
  await act("sweep")
  var again:=find_gear(func(_g):return true)
  var gold:float=game.s.gold
  await pull(spot(again),over("hold"),"drag-sell")
  check(game.s.gold>gold,"drag to the shop")
 await act("academy")
 await pic("tech",over("study:0_3_1"))
 await act("city-tab")
 await pic("tech-city")
 game.controls.cancel()
 # The same panel for the other three.
 for key in ["iron-guard","blademaster","frost-knight"]:
  game.menu()
  await frames(4)
  action("choose")
  await frames()
  action("drill"+str(Ids.unit(key)))
  await entered()
  await act("hero")
  await pic("hero-"+key)
 game.menu()
 await frames(4)
