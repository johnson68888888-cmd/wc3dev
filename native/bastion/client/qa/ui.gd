# Walks every screen of the interface once and keeps a picture of each.
extends "res://thread_qa.gd"
var pictures:=0
func pic(id:String,p:=Vector2(-9,-9))->void:
 var ui=game.hud
 ui.pointer=p
 ui.expire=0
 ui.queue_redraw()
 await frames(5)
 check(get_viewport().get_texture().get_image().save_jpg(out+id+".jpg",.95)==OK,id)
 pictures+=1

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

func play(seconds:float)->void:
 game.set_speed(4)
 game.set_pause(false)
 await get_tree().create_timer(seconds).timeout
 game.set_pause(true)
 await frames(6)

func raise_site(key:String,from:float)->Dictionary:
 var home:=Vector2(game.s.home[0],game.s.home[1])
 var k:int=Ids.site(key)
 var size:Vector2=game.hud.dims(game.world.rules.buildings[k],false)*.5
 for j in 90:
  var q:Vector2=(home+Vector2.from_angle(j*.7)*(from+j*.12)-size).round()+size
  if game.sim.check_site(k,q.x,q.y,false)!="":continue
  game.order({"op":"build","k":k,"p":[q.x,q.y]})
  await frames(8)
  for b in game.s.sites:
   if b.own and b.k==k:return b
 check(false,"no room for "+key)
 return {}

# The battle console: every state of the panel, the card, the strips and the small map.
func console()->void:
 var ui=game.hud
 action("new")
 await frames()
 action("recommend")
 await frames()
 action("found")
 await entered()
 var home:=Vector2(game.s.home[0],game.s.home[1])
 await stand(home+Vector2(0,1.3),25.)
 await pic("hud-idle")
 for i in 5:
  action("sort%d"%i)
  await frames(3)
  if i in [1,2]:await pic("hud-tab%d"%i,over(["","build"+str(Ids.site("barracks")),"build"+str(Ids.site("tower"))][i]))
 action("sort5")
 await pic("hud-tip-gold",over("seek_gold"))
 await pic("hud-tip-wave",Vector2(ui.wide*.5,60))
 action("deputy")
 await pic("hud-deputy")
 action("aide2")
 await frames(6)
 check(game.s.aide.level==2,"L2 sets the duties")
 action("aide0")
 await frames(6)
 check(game.s.aide.level==0,"off clears the duties")
 game.controls.cancel()
 tap(KEY_1)
 await frames(5)
 check(ui.placing==int(ui.build_list()[0]),"a digit takes the building of its cell")
 await pic("hud-placing")
 game.controls.cancel()
 var n:int=ui.build_list().size()
 var e:=InputEventMouseButton.new()
 e.button_index=MOUSE_BUTTON_RIGHT
 e.pressed=true
 e.position=over("build"+str(Ids.site("house")))
 game.controls.process(e)
 await frames()
 check(ui.build_list().size()==n-1,"a right click takes a building off the favourites")
 ui.toggle_favorite(Ids.site("house"))
 check(ui.build_list().size()==n,"and puts it back")
 action("all")
 await frames(6)
 await pic("hud-group",over("squad1"))
 var parties:Array=game.s.console.parties
 check(ui.roster().size()==int(game.s.count)*4,"one cell per fighter")
 var before:int=game.s.count
 var first:=int(ui.roster()[0])
 game.order({"op":"pick","id":first,"add":true})
 await frames(6)
 check(game.s.count==before-1,"shift takes one fighter out %d of %d"%[game.s.count,before])
 game.order({"op":"squad","number":1,"store":true,"add":false})
 await frames(8)
 await pic("hud-squad",over("squad1"))
 game.order({"op":"pick","id":int(ui.roster()[0]),"add":false})
 await frames(6)
 check(game.s.count==1,"one fighter left")
 await pic("hud-soldier",Vector2(ui.wide*.5+60,662))
 print("PARTIES ",parties.map(func(p):return [p.k,p.n]))
 game.controls.action("home")
 await frames(6)
 await pic("hud-keep")
 var tower:=await raise_site("tower",6.)
 await pic("hud-work")
 await play(3.4)
 game.order({"op":"pick","id":int(tower.id)})
 await frames(6)
 await pic("hud-tower",Vector2(ui.wide*.5+60,662))
 action("all")
 await frames(4)
 var pt:Vector2=Vector2(tower.x,tower.z)
 game.order({"op":"move","p":[pt.x,pt.y],"kind":"move","queued":false})
 await play(2.)
 game.order({"op":"pick","id":int(tower.id)})
 await frames(6)
 await pic("hud-crew")
 var barracks:=await raise_site("barracks",7.)
 await play(3.6)
 game.order({"op":"pick","id":int(barracks.id)})
 await frames(6)
 for i in 3:game.order({"op":"train","k":Ids.unit("ranger-unit")})
 await frames(8)
 await pic("hud-barracks",over("train"+str(Ids.unit("guardsman"))))
 action("recede1")
 await frames(6)
 check(game.selected().queue.size()==2,"a click takes one fighter out of the queue")
 action("messages")
 await pic("hud-log")
 action("messages")
 # A full lot may cost another income tick after recruiting. Wait before calling the wave.
 game.controls.action("home")
 game.set_pause(false)
 await wait_for(func():return over("barter1").x>0,"the keep can afford a lot",12.)
 game.set_pause(true)
 await frames(6)
 action("skip")
 game.order({"op":"select","lo":[pt.x+40,pt.y+40],"hi":[pt.x+40,pt.y+40],"add":false})
 # Stop at first contact. Advancing by a wall-clock delay can run past the defeat screen.
 game.set_speed(4)
 game.set_pause(false)
 var contact:=func():
  var d:=home.distance_to(ui.threat())
  return game.s.status!=0 or game.s.wave>0 and d>0. and d<=24.
 await wait_for(contact,"first wave in sight",42.)
 game.set_pause(true)
 await frames(6)
 check(game.s.status==0 and game.s.foes>0,"inspect during the first wave")
 action("seek_foe")
 await frames(6)
 await pic("hud-wave")
 var dots:PackedFloat32Array=game.sim.batch(-3)
 print("FOES ",dots.size()/3.," ",game.s.foes)
 var spot:Vector2=ui.threat()
 await stand(spot,18.)
 var victim:=0
 for x in range(200,int(ui.wide)-200,12):
  for y in range(90,560,12):
   if victim==0:victim=game.controls.actor_at(Vector2(x,y),true)
 if victim!=0:
  game.order({"op":"pick","id":absi(victim)})
  await frames(6)
  await pic("hud-enemy")
 else:check(false,"an enemy to look at")
 await stand(home+Vector2(0,1.3),25.)
 game.controls.action("home")
 await frames(6)
 var had:Array=[game.s.gold,game.s.wood]
 action("barter1")
 await frames(6)
 check(game.s.wood>had[1] and game.s.gold<had[0],"the keep trades gold for wood")
 ui.proclaim("夜幕降临","第 5 波尸潮将至",[game.world.rules.units[Ids.unit("champion")].name,game.world.rules.units[Ids.unit("spitter")].name],"混在尸群中")
 await pic("hud-night")
 ui.herald.clear()
 ui.say("第 2 波从北面来袭（120 只）","warn")
 ui.say("木材不足","bad")
 ui.say("木材不足","bad")
 ui.say("守夜人升到了 6 级","good")
 ui.pointer=Vector2(-9,-9)
 ui.queue_redraw()
 await frames(5)
 get_viewport().get_texture().get_image().save_jpg(out+"hud-news.jpg",.95)
 game.menu()
 await frames(4)

# Every tour starts from the menu, whatever the one before it left open.
func home_menu()->void:
 if game.mode=="menu":return
 game.dialog=false
 game.menu()
 await frames(6)

# Waits until the chart shows the land the options ask for.
func charted()->bool:
 for i in 240:
  await frames(1)
  if game.hud.settled():return true
 check(false,"land laid out")
 return false

# The campaign page with every kind of choice, a battle on a new land, its loading page and its result.
func play_pages()->void:
 var ui=game.hud
 action("new")
 await frames(16)
 await pic("play-map",over("plot4"))
 action("start_2")
 await pic("play-start",over("found"))
 action("weather1")
 await pic("play-rain",over("trees_2"))
 action("size_1")
 check(await charted(),"another size of a drawn map")
 await pic("play-resized")
 action("own_map")
 for id in ["size_1","relief_0","water_0","spawn_3"]:
  action(id)
  await frames(2)
 check(await charted(),"own land")
 await pic("play-own",over("level4"))
 action("roll")
 await frames(2)
 check(await charted(),"rolled land")
 action("unroll")
 await frames(2)
 check(ui.own_land.seed==2026,"previous seed")
 action("seed")
 for c in "77":
  var e:=InputEventKey.new()
  e.pressed=true
  e.keycode=KEY_BACKSPACE
  game._input(e)
  e=InputEventKey.new()
  e.pressed=true
  e.keycode=KEY_7
  e.unicode=c.unicode_at(0)
  game._input(e)
 check(ui.own_land.seed==2027,"typed seed "+str(ui.own_land.seed))
 game.saved=true
 await pic("play-typing",over("load"))
 game.saved=false
 action("copy")
 check(await charted(),"typed land")
 ui.own_land.seed=2026
 ui.land_changed()
 for id in ["biome_1","relief_2","spawn_0","size_2","weather2","level4","preset3","fog_1","ally1"]:
  action(id)
  await frames(2)
 check(await charted(),"snow land")
 check(ui.participants().size()==2 and ui.active_format()==1,"one ally")
 await pic("play-snow")
 action("format3")
 await pic("play-lords")
 action("side0")
 await pic("play-war")
 action("format0")
 await charted()
 action("found")
 await frames(1)
 check(game.mode=="loading","loading opens")
 game.get_viewport().get_texture().get_image().save_jpg(out+"play-loading.jpg",.95)
 await entered()
 check(game.s.trip!=null and int(game.s.trip.key)==9 and game.world.span==256,"battle on the new land")
 var home:=Vector2(game.s.home[0],game.s.home[1])
 await stand(home,34.)
 await pic("play-land")
 await stand(home+Vector2(0.,20.),110.)
 await pic("play-land-wide")
 var land:String=JSON.stringify(game.adopted.options.land)
 game.save_game(1,func():game.menu())
 await wait_for(func():return game.mode=="menu","new land saved")
 action("new")
 await frames(4)
 action("standard_map")
 await press("open_saves")
 await press("slot:load:1")
 await entered()
 check(int(game.s.trip.key)==9 and game.world.span==256 and Vector2(game.s.home[0],game.s.home[1])==home,"a save lays its own land out again")
 check(ui.Prefs.wire(game.adopted.options)==ui.Prefs.wire({"land":JSON.parse_string(land)}.merged(game.adopted.options)),"same land text")
 await press("menu")
 await press("ask:restart")
 await press("sure:restart")
 await frames(4)
 await entered()
 check(int(game.s.trip.key)==9 and Vector2(game.s.home[0],game.s.home[1])==home,"the same land again")
 game.set_speed(4)
 game.set_pause(false)
 await get_tree().create_timer(4.).timeout
 game.set_pause(true)
 await frames(6)
 # The page itself, over a battle still running: only the figures of the end are filled in.
 var run:={"kills":[812,96,1240,388,205,0],"dealt":48210.,"taken":3120.,"gold":[5230,4980],"wood":[2110,1980],"built":31,"lost":4,"items":[12,6,3,1],"leaks":[0,0,0,1,0,2],"crowd":62}
 for win in [1,-1]:
  game.s=game.s.duplicate(true)
  game.s.status=win
  game.s.wave=12 if win==1 else 7
  game.s.step=24360
  game.s.kills=2741
  game.s.company.run=run
  game.dialog=true
  ui.judged=""
  await pic("play-won" if win==1 else "play-lost",over("record"))
 action("record")
 for i in 90:
  await frames(1)
  if game.hud.toast.begins_with("回放"):break
 check(game.hud.toast.begins_with("回放已保存") and Array(DirAccess.get_files_at(out)).any(func(f):return f.ends_with(".replay")),"replay written")
 game.dialog=false
 game.menu()
 await frames(4)
 action("siege")
 await pic("play-siege")
 action("choose")
 await pic("play-choose")
 action("drill"+str(Ids.unit("blademaster")))
 await frames(2)
 game.get_viewport().get_texture().get_image().save_jpg(out+"play-loading-drill.jpg",.95)
 await entered()
 game.menu()
 await frames(4)

func run(host,path:String)->void:
 game=host
 out=path+"/"
 var ui=game.hud
 var only:PackedStringArray=[]
 for a in OS.get_cmdline_user_args():
  if a.begins_with("only="):only=a.trim_prefix("only=").split(",")
 await frames(6)
 await home_menu()
 if only.is_empty() or "menu" in only:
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
 await home_menu()
 if only.is_empty() or "play" in only:await play_pages()
 await home_menu()
 if only.is_empty() or "city" in only:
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
  game.controls.action("home")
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
    game.order({"op":"pick","id":int(game.s.sites.filter(func(b):return b.k==k).back().id)})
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
 if only.is_empty() or "hud" in only:await console()
 await home_menu()
 if only.is_empty() or "hero" in only:await hero_tour()
 await home_menu()
 if only.is_empty() or "field" in only:await field()
 await home_menu()
 if only.is_empty() or "spoils" in only:await spoils()
 await home_menu()
 if only.is_empty() or "siege" in only:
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
 await home_menu()
 if only.is_empty() or "menus" in only:await menus()
 check(pictures>0,"this tour exists")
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

func motion(p:Vector2)->void:
 var e:=InputEventMouseMotion.new()
 e.position=p
 game._input(e)

func button_at(p:Vector2,down:bool,shift:=false)->void:
 var e:=InputEventMouseButton.new()
 e.position=p
 e.button_index=MOUSE_BUTTON_LEFT
 e.pressed=down
 e.shift_pressed=shift
 game._input(e)

func strike_key(code:Key,shift:=false,ctrl:=false)->void:
 var e:=InputEventKey.new()
 e.keycode=code
 e.pressed=true
 e.shift_pressed=shift
 e.ctrl_pressed=ctrl
 game._input(e)

func body(k:String,i:=0)->Vector2:
 var rows:PackedFloat32Array=game.sim.batch(Ids.unit(k))
 return Vector2(rows[i*16+3],rows[i*16+11])

func found()->void:
 var ui=game.hud
 action("new")
 await frames()
 var spot:Vector2=ui.sheet_maps[ui.region].starts.map(func(v):return Vector2(v[0],v[1])).back()
 click(ui.on_chart(spot)+ui.page_shift())
 action("recommend")
 await frames()
 action("found")
 await entered()

func clear_view(q:Vector2)->bool:
 var p:Vector2=game.world.pixel(q)
 return p.x>200. and p.x<1500. and p.y>240. and p.y<500.

# A place near home where this may stand.
func free_place(k:int,home:Vector2,from:float)->Vector2:
 var size:Vector2=game.hud.dims(game.world.rules.buildings[k],false)*.5
 for j in 90:
  var q:Vector2=(home+Vector2.from_angle(j*.7)*(from+j*.12)-size).round()+size
  if game.sim.check_site(k,q.x,q.y,false)=="" and clear_view(q):return q
 return home

# What the hand draws on the field, and that every press is answered in the same picture.
func field()->void:
 await found()
 var ui=game.hud
 var w=game.world
 var home:=Vector2(game.s.home[0],game.s.home[1])
 game.set_pause(true)
 w.stand(home+Vector2(0,3),30.,.55)
 game.controls.aim()
 await frames(8)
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
 await get_tree().create_timer(.12).timeout
 ui.pointer=Vector2(-9,-9)
 check(get_viewport().get_texture().get_image().save_jpg(out+"move.jpg",.95)==OK,"move")
 game.set_pause(true)
 strike_key(KEY_A)
 check(ui.intent=="assault","A aims")
 await pic("aim",Vector2(700,330))
 check(game.controls.cursor=="target","cursor while aiming")
 strike_key(KEY_ESCAPE)
 check(ui.intent=="" and game.sim.chosen()[0]>0,"Esc drops the aim and keeps the selection")
 strike_key(KEY_ESCAPE)
 check(game.sim.chosen()[0]==0,"Esc clears the selection")
 button_at(Vector2(420,180),true)
 motion(Vector2(1010,560))
 ui.pointer=Vector2(1010,560)
 await frames(4)
 check(get_viewport().get_texture().get_image().save_jpg(out+"box.jpg",.95)==OK,"box")
 button_at(Vector2(1010,560),false)
 check(game.sim.chosen()[0]>=2,"box takes the soldiers")
 strike_key(KEY_1,false,true)
 await frames(4)
 strike_key(KEY_ESCAPE)
 strike_key(KEY_1)
 check(game.sim.chosen()[0]>=2,"a digit recalls the squad")
 strike_key(KEY_SPACE)
 strike_key(KEY_F)
 strike_key(KEY_F)
 check(ui.trailing,"F twice follows")
 await pic("follow")
 strike_key(KEY_ESCAPE)
 ui.trailing=false
 w.stand(home+Vector2(0,3),30.,.55)
 game.controls.aim()
 click(w.pixel(home,1.5))
 await frames(4)
 await pic("keep",w.pixel(home,1.5))
 var tower:=Ids.site("tower")
 var spot:=free_place(tower,home,6.)
 game.order({"op":"build","k":tower,"p":[spot.x,spot.y]})
 await frames(8)
 click(w.pixel(spot,.4))
 await pic("works")
 game.set_speed(4)
 game.set_pause(false)
 await get_tree().create_timer(4.).timeout
 game.set_pause(true)
 await frames(6)
 await pic("tower")
 var barracks:=Ids.site("barracks")
 var hall:=free_place(barracks,home,8.)
 game.controls.action("build%d"%barracks)
 motion(w.pixel(hall))
 await frames(30)
 await pic("ghost",w.pixel(hall))
 check(game.controls.cursor=="default","cursor over a free place")
 motion(w.pixel(home))
 await pic("refused",w.pixel(home))
 check(game.controls.cursor=="invalid","cursor over a taken place")
 motion(w.pixel(hall))
 button_at(w.pixel(hall),true)
 button_at(w.pixel(hall),false)
 check(ui.placing<0,"placement ends with the building")
 await frames(8)
 check(game.s.sites.any(func(b):return int(b.k)==barracks),"barracks laid")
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
 strike_key(KEY_ESCAPE)
 await frames(8)
 check(game.s.sites.filter(func(s):return int(s.k)==wall).size()>1,"a drag lays a row")
 action("all")
 await frames(4)
 for q in [Vector2(6,-9),Vector2(14,-2),Vector2(12,9)]:
  var e:=InputEventMouseButton.new()
  e.position=w.pixel(home+q)
  e.button_index=MOUSE_BUTTON_RIGHT
  e.pressed=true
  e.shift_pressed=true
  game._input(e)
 game.set_pause(true)
 await frames(8)
 await pic("queue")
 game.set_speed(4)
 game.set_pause(false)
 await get_tree().create_timer(5.).timeout
 game.set_pause(true)
 for s in game.s.sites:
  if int(s.k)==barracks:click(w.pixel(Vector2(s.x,s.z),.8))
 click(w.pixel(home+Vector2(1,7)),MOUSE_BUTTON_RIGHT)
 game.set_pause(true)
 await frames(10)
 print("FIELD rally ",ui.toast," ",game.controls.chosen()," ",game.controls.alike().map(func(b):return b.rally))
 await pic("rally")
 game.controls.cancel()
 game.menu()
 await frames(4)
 action("siege")
 await frames()
 action("invasion")
 await entered()
 w.stand(Vector2(0.,24.),42.,0.)
 game.controls.aim()
 action("all")
 await frames(8)
 await pic("army-near")
 game.set_speed(2)
 game.set_pause(false)
 await get_tree().create_timer(6.).timeout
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
 game.set_pause(true)
 game.controls.cancel()
 game.menu()
 await frames(4)

# Names over what lies on the ground, and the numbers of a fight.
func spoils()->void:
 var ui=game.hud
 action("choose")
 await frames()
 action("drill"+str(Ids.unit("ranger")))
 await entered()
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
 game.set_speed(2)
 game.set_pause(false)
 for i in 6:
  await get_tree().create_timer(1.2).timeout
  await pic("blows%d"%i)
 game.set_pause(true)
 var foe:=PackedFloat32Array()
 for k in w.rules.units.size():
  if w.rules.units[k].uid.contains("walker"):foe=game.sim.batch(k)
  if not foe.is_empty():break
 if not foe.is_empty():
  var q:=Vector2(foe[3],foe[11])
  w.stand(q,24.,.55)
  game.controls.aim()
  await frames(4)
  motion(w.pixel(q,.9))
  await frames(12)
  await pic("foe-hover",w.pixel(q,.9))
  check(game.controls.cursor=="attack","cursor over a foe")
  click(w.pixel(q,.9))
  await frames(6)
  await pic("foe-picked")
  check(game.s.orders.inspect!=null,"a foe can be looked at")
 game.controls.cancel()
 game.menu()
 await frames(4)

# ---- Settings, saves, the pause menu and the launcher pages. Every setting is read back from the engine it should change.
func tap(code:int)->void:
 var e:=InputEventKey.new()
 e.keycode=code
 e.pressed=true
 game._input(e)

# A press on what the next picture shows.
func press(id:String)->void:
 await frames(3)
 action(id)
 await frames(1)

func menus()->void:
 var ui=game.hud
 var P=game.Prefs
 P.now=P.DEFAULTS.duplicate()
 P.keys={}
 P.rules={"preset":"core:standard","options":{}}
 game.level=1
 P.store()
 P.apply_all()
 for n in 7:if FileAccess.file_exists(game.slot_path(n)):game.drop_slot(n)
 game.scan_slots()
 check(ui.adopt_records({}),"empty private archive")
 await press("open_settings")
 for t in ["gfx","ui","sound","control","keys","game","help","rules"]:
  await press("page:"+t)
  await pic("set-"+t)
 await press("page:gfx")
 await frames()
 await pic("set-tip",over("tip:gfx"))
 var view:=get_viewport()
 await press("set:gfx:4")
 check(is_equal_approx(view.scaling_3d_scale,.6) and view.msaa_3d==Viewport.MSAA_DISABLED,"low picture")
 await press("set:gfx:1")
 check(view.scaling_3d_scale==1. and view.msaa_3d==Viewport.MSAA_4X,"best picture")
 await press("set:palette:1")
 await press("set:weather:0")
 await pic("set-changed",over("page_reset"))
 await press("page_reset")
 await pic("set-confirm")
 await press("page_reset")
 check(P.of("palette")=="off" and P.of("weather")==1.,"page reset")
 await press("page:sound")
 await frames()
 var track:=Rect2()
 for b in ui.buttons:if b[1]=="slide:volFx":track=b[0]
 click(Vector2(track.position.x+track.size.x*.25,track.get_center().y))
 var bus:=AudioServer.get_bus_index("Effects")
 check(absf(P.of("volFx")-.25)<.03 and absf(AudioServer.get_bus_volume_linear(bus)-P.of("volFx"))<.01,"volume slider "+str(P.of("volFx")))
 await press("page:keys")
 await press("rebind:move")
 await pic("keys-wait")
 tap(KEY_A)
 check(P.label("move")=="A" and P.label("assault")=="M","keys trade places")
 await press("rebind:stop")
 tap(KEY_1)
 check(P.label("stop")=="S","digits stay fixed")
 await pic("keys-swapped",over("keyback:move"))
 P.now={}
 P.open(game,P.file)
 check(P.label("move")=="A" and absf(P.of("volFx")-.25)<.03,"kept between runs")
 await press("keyback:move")
 check(P.keys.is_empty(),"key restored")
 P.put("volFx",1.)
 tap(KEY_ESCAPE)
 check(ui.sheet=="","escape closes")
 await press("open_saves")
 await pic("saves-empty")
 await press("sheet_back")
 await press("page_rules")
 await pic("rules")
 await press("rule:horde:3")
 check(JSON.parse_string(P.wire(P.rules.options)).horde=="full","colony option sent")
 await pic("rules-horde",over("rule:horde:3"))
 await press("rule:horde:0")
 check(not P.rules.options.has("horde"),"default horde restored")
 await press("preset:core:hardcore")
 await press("rule:waves:0")
 await pic("rules-own",over("rule:lootRate:2"))
 var d:Dictionary=game.catalog.stores
 check(ui.adopt_records({"codex":["leg:"+d.legends[0].key,"leg:"+d.legends[7].key,"set:%s:1"%d.sets[1].key,"blade"],"ach":["firstWin","slayer"]}),"filled private archive")
 await press("page_archive")
 await pic("archive")
 await press("book:siege")
 await pic("archive-siege")
 for part in ["machines","power","dead"]:
  await press("book:"+part)
  await pic("archive-"+part)
 await press("book:lords")
 await pic("archive-lords")
 await press("book:gear")
 await press("page_guide")
 await pic("guide")
 await press("new")
 await frames()
 check(ui.page_open=="","launcher page closed")
 await press("found")
 await entered()
 check(game.s.gold==150 and game.catalog.waves==5,"rules reach the battle %s %s"%[game.s.gold,game.catalog.waves])
 await press("all")
 game.set_speed(4)
 game.set_pause(false)
 await get_tree().create_timer(2.).timeout
 game.set_pause(true)
 await press("menu")
 await pic("pause",over("open_saves"))
 for id in ["restart","quit","exit"]:
  await press("ask:"+id)
  await pic("ask-"+id)
  tap(KEY_ESCAPE)
 check(game.dialog and ui.sheet=="","escape goes back one step")
 await press("open_saves")
 await press("slot:save:0")
 await wait_for(func():return game.slots[0]!=null and not game.writing,"quick save")
 await press("slot:save:2")
 await wait_for(func():return game.slots[2]!=null and not game.writing,"slot 2")
 await press("slot:save:2")
 await pic("saves",over("slot:load:0"))
 await press("dismiss_ask")
 await press("slot:drop:0")
 await press("do:drop:0")
 check(game.slots[0]==null and game.slots[2]!=null,"slot deleted")
 await press("sheet_back")
 await press("shot")
 await get_tree().create_timer(3.).timeout
 await press("replay")
 await wait_for(settled,"replay written")
 await frames(10)
 var kept:=DirAccess.get_files_at(out)
 check(Array(kept).any(func(f):return f.ends_with(".b3r")),"replay file")
 check(Array(kept).any(func(f):return f.begins_with("bastion3d-") and f.ends_with(".png")),"screenshot file")
 await press("open_settings")
 await press("page:ui")
 for i in [2,3,0]:
  await press("set:uiScale:%d"%i)
  await pic("scale-%d"%i)
  if i==3:
   game.dialog=false
   await pic("scale-hud")
   game.dialog=true
   ui.queue_redraw()
 await press("set:uiScale:1")
 await press("set:hpBars:1")
 P.put("palette","redgreen")
 await press("sheet_back")
 await press("resume")
 game.set_pause(true)
 await stand(Vector2(game.s.home[0],game.s.home[1]),22.)
 await pic("bars-always")
 await press("menu")
 await press("open_settings")
 await press("page:ui")
 await press("page_reset")
 await press("page_reset")
 check(P.of("hpBars")=="hurt","interface reset")
 P.put("palette","off")
 await press("sheet_back")
 var at:int=game.s.step
 await press("ask:restart")
 await press("sure:restart")
 await frames(4)
 await entered()
 check(game.s.step<at and game.s.gold==150 and game.catalog.waves==5,"restart opens the same battle")
 await press("menu")
 await press("ask:quit")
 await press("safe:quit")
 await wait_for(func():return game.mode=="menu","save, then leave")
 check(game.slots[0]!=null,"quick save before leaving")
 await press("page_rules")
 await press("rules_reset")
 check(ui.custom_rules()==0,"rules reset")
 await press("open_saves")
 await pic("saves-launcher")
 await press("slot:load:2")
 await entered()
 check(game.catalog.waves==5 and game.s.step==at,"a save brings its own rules")
 game.menu()
 await press("new")
 await press("arena")
 await entered()
 check(game.catalog.waves==9 and game.s.gold==300,"plain rules again")
 game.menu()
 await frames(4)
