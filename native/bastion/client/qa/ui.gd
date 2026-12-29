# Walks every screen of the interface once and keeps a picture of each.
extends "res://qa/menus.gd"

func run(host,path:String)->void:
 game=host
 out=path+"/"
 if "geometry" in OS.get_cmdline_user_args():
  await geometry()
  return
 var ui=game.hud
 var only:PackedStringArray=[]
 for a in OS.get_cmdline_user_args():
  if a.begins_with("only="):only=a.trim_prefix("only=").split(",")
 await frames(6)
 await home_menu()
 if only.is_empty() or "menu" in only:
  await launcher()
 await home_menu()
 if only.is_empty() or "play" in only:await play_pages()
 await home_menu()
 if only.is_empty() or "city" in only:
  await city(ui)
 if only.is_empty() or "hud" in only:await console()
 await home_menu()
 if only.is_empty() or "hero" in only:await hero_tour()
 await home_menu()
 if only.is_empty() or "field" in only:await field()
 await home_menu()
 if only.is_empty() or "spoils" in only:await spoils()
 await home_menu()
 if only.is_empty() or "siege" in only:
  await siege()
 await home_menu()
 if only.is_empty() or "menus" in only:await menus()
 check(pictures>0,"this tour exists")
 print("UI QA failures=",failed)
 game.shutdown(0 if not failed else 1)

func launcher()->void:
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

func city(ui)->void:
 await construction_menu()
 var spot:Vector2=ui.sheet_maps[ui.region].starts.map(func(v):return Vector2(v[0],v[1])).back()
 click(ui.on_chart(spot)+ui.page_shift())
 check(ui.home==spot,"a click on the map picks the town under it")
 action("recommend")
 await frames()
 action("found")
 if not await funded():return
 var home:=Vector2(game.s.home[0],game.s.home[1])
 await stand(home+Vector2(0,1.3),25.)
 await sample_hud("idle")
 await pic("open",over("build"+str(Ids.site("barracks"))))
 action("all")
 await frames()
 await pic("squad",over("hold"))
 game.controls.action("home")
 await frames()
 game.controls.action("tab1")
 await pic("keep")
 await city_works(ui,home)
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

func city_works(ui,home:Vector2)->void:
 for key in ["barracks","tower"]:
  var site:=await raise_site(key,6.)
  if site.is_empty():return
  if key=="barracks":await pic("works")
  if not await complete_site(site):return
  if key=="barracks":
   game.order({"op":"pick","id":int(site.id)})
   await frames(3)
   await batch_train()
   await pic("barracks",over("train"+str(Ids.unit("guardsman"))))
  else:await pic("tower")

func siege()->void:
 action("siege")
 await frames()
 action("five")
 if not await entered():return
 action("all")
 await frames(4)
 await pic("army")
 await sample_hud("siege")
 action("boss1")
 await frames(4)
 await pic("lord")

func hero_tour()->void:
 var ui=game.hud
 action("choose")
 await frames()
 action("drill"+str(Ids.unit("ranger")))
 if not await entered():return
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
 await bag_checks(ui)
 await pic("gear",spot(0))
 await pic("gear-bag",spot(6))
 await pic("figures",Vector2(480,700)+Vector2((ui.wide-1600.)*.5,ui.tall-900.))
 await promote_equipment(ui)
 await pack_equipment(ui)
 await act("academy")
 await pic("tech",over("study:0_3_1"))
 await act("city-tab")
 await pic("tech-city")
 game.controls.cancel()
 await hero_roster()
 game.menu()
 await frames(4)

func promote_equipment(ui)->void:
 var three:=find_gear(func(g):return g.q==3 and g.set==null)
 await act("forge:gearUp")
 await pic("forge-up",spot(0))
 mouse(spot(0),MOUSE_BUTTON_LEFT,true)
 await wait_for(func():return game.s.items.levels[0]>1,"two upgrades while held")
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
 check(three>=0,"promotion candidate")
 if three>=0:await act("slot%d"%three)
 await pic("forge-promote")
 await act("route-1")
 await pic("forge-offer")
 await act("route0")
 await act("rise",10)
 check(ui.forge=="","promoted")
 await pic("promoted")

func pack_equipment(ui)->void:
 await act("forge:socket")
 var holed:=find_gear(func(g):return not g.holes.is_empty())
 if holed<0:
  check(false,"gear with a socket")
  return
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
 check(full>=0 and free>=0,"occupied slot and free bag slot")
 if full>=0 and free>=0:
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

func hero_roster()->void:
 # The same panel for the other three.
 for key in ["iron-guard","blademaster","frost-knight"]:
  game.menu()
  await frames(4)
  action("choose")
  await frames()
  action("drill"+str(Ids.unit(key)))
  if not await entered():return
  await act("hero")
  await pic("hero-"+key)

func batch_train()->void:
 var k:=Ids.unit("ranger-unit")
 var id:="train"+str(k)
 if not await wait_for(func():return over(id).x>0,"rangers available"):return
 var funds:=Vector2(game.s.gold,game.s.wood)
 click(over(id),MOUSE_BUTTON_LEFT,true)
 await wait_for(settled,"batch paid")
 await frames()
 var count:int=game.selected().queue.size()
 check(count==5,"Shift recruits five, found %d"%count)
 if count<1:return
 var d:Dictionary=game.catalog.units[k]
 await button("recede0")
 var spent:=funds-Vector2(game.s.gold,game.s.wood)
 check(spent==Vector2(d.gold,d.wood)*(count-1),"cancel refunds one, net spend "+str(spent))

func bag_checks(ui)->void:
 var i:=find_gear(func(_g):return true)
 if i<0:return
 click(spot(i),MOUSE_BUTTON_RIGHT)
 check(ui.held==i,"right click picks up")
 click(spot(i),MOUSE_BUTTON_RIGHT)
 check(ui.held<0,"right click puts back")
 click(spot(i),MOUSE_BUTTON_RIGHT)
 var reserve:=find_gear(func(g):return g!=null and g in game.s.items.slots.slice(6,12))
 if reserve>=6:check(ui.slot_tip(reserve).has("vs"),"bag compares equipped gear")
 check(not ui.on_field(Vector2(60,ui.tall-278)),"console rim blocks ground clicks")
 check(ui.hit(over("alert")+Vector2(13.5,0)*ui.bar_fit())!="","gap between minimap tools blocks field clicks")
 mouse(spot(i),MOUSE_BUTTON_LEFT,true)
 var spare:int=game.s.items.slots.find(null,6)
 if spare>=6:
  game.controls.move_item(i,spare)
  await frames(6)
  check(ui.grab<0,"changed item cancels press")
  check(ui.held<0,"changed item cancels right click")
  game.controls.move_item(spare,i)
  await frames(6)
 mouse(Vector2(-1,-1),MOUSE_BUTTON_LEFT,false)
 check(ui.held<0,"release elsewhere cancels")
 var item=game.s.items.slots[i]
 await pull(spot(i),Vector2(-1,400))
 await wait_for(settled,"outside release")
 check(game.s.items.slots[i]==item,"outside release cancels drag")
 game.Prefs.put("uiScale",1.5)
 await frames(4)
 var p:=over("slot"+str(i))
 motion(p)
 await frames(3)
 check(ui.slot_at(p)==i and not ui.tip.is_empty() and ui.tip[0].has_point(p),"scaled bag tip and slot agree")
 check(ui.drop_target(over("hold"))[0]=="sell","scaled sale area")
 game.Prefs.put("uiScale",1.)
 await frames(4)
 ui.news.clear()
 for s in ["first","second","third","first","fourth"]:ui.say(s)
 check(ui.news.size()==3 and ui.news[1].words=="first" and ui.news[1].n==2,"recent duplicate stays visible")
 ui.news.clear()
