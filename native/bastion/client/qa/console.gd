# Exercise the console and its campaign panels.
extends "res://qa/controls.gd"

# The battle console: every state of the panel, the card, the strips and the small map.
func console()->void:
 var ui=game.hud
 await construction_menu()
 action("recommend")
 await frames()
 action("found")
 if not await funded():return
 var home:=Vector2(game.s.home[0],game.s.home[1])
 await stand(home+Vector2(0,1.3),25.)
 await pic("hud-idle")
 await building_tabs(ui)
 await group_orders(ui)
 var pt:=await structures()
 if not pt.is_finite():return
 await incoming_wave(ui,pt,home)
 await stand(home+Vector2(0,1.3),25.)
 game.controls.action("home")
 await frames(6)
 var had:Array=[game.s.gold,game.s.wood]
 if not await wait_for(settled,"keep selected"):return
 await button("barter1")
 check(game.s.wood>had[1] and game.s.gold<had[0],"the keep trades gold for wood")
 ui.proclaim("夜幕降临","第 5 波尸潮将至",[game.world.rules.units[Ids.unit("champion")].name,
  game.world.rules.units[Ids.unit("spitter")].name],"混在尸群中")
 await pic("hud-night")
 ui.herald.clear()
 ui.say("第 2 波从北面来袭（120 只）","warn")
 ui.say("木材不足","bad")
 ui.say("木材不足","bad")
 ui.say("守夜人升到了 6 级","good")
 ui.pointer=Vector2(-9,-9)
 ui.queue_redraw()
 await frames(5)
 save_picture("hud-news",.95)
 game.menu()
 await frames(4)

func building_tabs(ui)->void:
 for i in 5:
  action("sort%d"%i)
  await frames(3)
  if i in [1,2]:await pic("hud-tab%d"%i,over(["","build"+str(Ids.site("barracks")),"build"+str(Ids.site("tower"))][i]))
 action("sort5")
 await pic("hud-tip-gold",over("seek_gold"))
 await pic("hud-tip-wave",Vector2(ui.wide*.5,60))
 action("deputy")
 await pic("hud-deputy")
 await button("aide2")
 check(game.s.aide.level==2,"L2 sets the duties")
 await button("aide0")
 check(game.s.aide.level==0,"off clears the duties")
 game.controls.cancel()
 hotkey(KEY_1)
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

func group_orders(ui)->void:
 await button("all")
 await pic("hud-group",over("squad1"))
 var parties:Array=game.s.console.parties
 var before:int=game.s.count
 var roster=ui.roster()
 check(before>1 and roster.size()==before*4,"one cell per fighter, found %d for %d"%[roster.size(),before])
 if before<=1 or roster.is_empty():return
 var first:=int(roster[0])
 game.order({"op":"pick","id":first,"add":true})
 await wait_for(settled,"remove fighter")
 check(game.s.count==before-1,"shift takes one fighter out %d of %d"%[game.s.count,before])
 game.order({"op":"squad","number":1,"store":true,"add":false})
 await wait_for(settled,"store squad")
 if ui.roster().is_empty():
  check(false,"remaining members of squad 1")
  return
 await pic("hud-squad",over("squad1"))
 game.order({"op":"pick","id":int(ui.roster()[0]),"add":false})
 await wait_for(settled,"single pick")
 check(game.s.count==1,"one fighter left")
 await pic("hud-soldier",Vector2(ui.wide*.5+60,662))
 check(not parties.is_empty(),"selection has a subgroup")

func structures()->Vector2:
 var ui=game.hud
 game.controls.action("home")
 await frames(6)
 await pic("hud-keep")
 var tower:=await raise_site("tower",6.)
 await pic("hud-work")
 if not await complete_site(tower):return Vector2.INF
 game.order({"op":"pick","id":int(tower.id)})
 await wait_for(settled,"select tower")
 await pic("hud-tower",Vector2(ui.wide*.5+60,662))
 await button("all")
 var pt:Vector2=Vector2(tower.x,tower.z)
 game.order({"op":"move","p":[pt.x,pt.y],"kind":"move","queued":false})
 await play_steps(200)
 game.order({"op":"pick","id":int(tower.id)})
 await wait_for(settled,"select garrison")
 await pic("hud-crew")
 var barracks:=await raise_site("barracks",7.)
 if not await complete_site(barracks):return Vector2.INF
 game.order({"op":"pick","id":int(barracks.id)})
 if not await wait_for(settled,"select barracks"):return Vector2.INF
 for i in 3:game.order({"op":"train","k":Ids.unit("ranger-unit")})
 await wait_for(settled,"three ranger orders")
 var queued:Array=game.selected().get("queue",[])
 check(queued.size()==3,"three rangers queued, found %d"%queued.size())
 if queued.size()!=3:return Vector2.INF
 await pic("hud-barracks",over("train"+str(Ids.unit("guardsman"))))
 await button("recede1")
 var left:Array=game.selected().get("queue",[])
 check(left.size()==2,"two queued after cancellation, found %d"%left.size())
 action("messages")
 await pic("hud-log")
 action("messages")
 return pt

func incoming_wave(ui,pt:Vector2,home:Vector2)->void:
 game.controls.action("home")
 if not await wait_for(func():return settled() and over("barter1").x>0,"keep offers barter1"):return
 await button("skip")
 game.order({"op":"select","lo":[pt.x+40,pt.y+40],"hi":[pt.x+40,pt.y+40],"add":false})
 # Stop at first contact. Advancing by a wall-clock delay can run past the defeat screen.
 game.set_speed(4)
 game.set_pause(false)
 var contact:=func():
  var d:=home.distance_to(ui.threat())
  return game.s.status!=0 or game.s.wave>0 and d>0. and d<=24.
 var reached:=await wait_for(contact,"first wave in sight",42.)
 game.set_pause(true)
 await wait_for(settled,"first contact paused")
 if not reached:return
 check(game.s.status==0 and game.s.foes>0,"inspect during the first wave")
 if game.s.status!=0:return
 action("seek_foe")
 await frames(6)
 await pic("hud-wave")
 var spot:Vector2=ui.threat()
 await stand(spot,18.)
 var victim:=0
 for x in range(200,int(ui.wide)-200,12):
  for y in range(90,560,12):
   if victim==0:victim=game.controls.actor_at(Vector2(x,y),true)
 if victim!=0:
  game.order({"op":"pick","id":absi(victim)})
  await wait_for(settled,"enemy selection")
  check(game.s.orders.inspect!=null and game.s.orders.inspect.id==absi(victim),"inspect wave foe %d"%absi(victim))
  await pic("hud-enemy")
 else:check(false,"an enemy to look at")

# The campaign page with every kind of choice, a battle on a new land, its loading page and its result.
func play_pages()->void:
 var ui=game.hud
 await custom_map(ui)
 if not await resume_land(ui):return
 await outcomes()
 action("siege")
 await pic("play-siege")
 action("choose")
 await pic("play-choose")
 action("drill"+str(Ids.unit("blademaster")))
 await frames(2)
 save_picture("play-loading-drill",.95)
 if not await entered():return
 game.menu()
 await frames(4)

func custom_map(ui)->void:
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

func resume_land(ui)->bool:
 action("format3")
 await pic("play-lords")
 action("side0")
 await pic("play-war")
 action("format0")
 await charted()
 action("found")
 await frames(1)
 check(game.mode=="loading","loading opens")
 save_picture("play-loading",.95)
 if not await entered():return false
 check(game.s.trip!=null and int(game.s.trip.key)==9 and game.world.span==256,"battle on the new land")
 var home:=Vector2(game.s.home[0],game.s.home[1])
 await stand(home,34.)
 await pic("play-land")
 await stand(home+Vector2(0.,20.),110.)
 await pic("play-land-wide")
 var land:String=JSON.stringify(game.adopted.options.land)
 check(game.save_game(1,func():game.menu()),"queue new land save")
 await wait_for(func():return game.mode=="menu","new land saved")
 action("new")
 await frames(4)
 action("standard_map")
 await button("open_saves")
 await button("slot:load:1")
 if not await entered():return false
 check(int(game.s.trip.key)==9 and game.world.span==256 and Vector2(game.s.home[0],game.s.home[1])==home,
  "a save lays its own land out again")
 check(ui.Prefs.whole(game.adopted.options.land)==ui.Prefs.whole(JSON.parse_string(land)),"same land text")
 await button("menu")
 await button("ask:restart")
 await button("sure:restart")
 await frames(4)
 if not await entered():return false
 check(int(game.s.trip.key)==9 and Vector2(game.s.home[0],game.s.home[1])==home,"the same land again")
 await play_steps(400)
 check(game.s.status==0,"active battle before testing results")
 return game.s.status==0

func outcomes()->void:
 for win in [1,-1]:
  await result_page(win)
  await pic("play-won" if win==1 else "play-lost",over("record"))
 await export_replay("record",".replay")
 game.dialog=false
 game.menu()
 await frames(4)

var draws:=0
func counted()->void:draws+=1
func sample_hud(scene:String)->void:
 if not headless():return
 game.set_speed(1)
 game.set_pause(false)
 await frames(8)
 if scene=="siege":game.hud.proclaim("QA","QA",[])
 game.hud.draw.connect(counted)
 draws=0
 var stamp:=Time.get_ticks_msec()
 var step:int=game.s.step
 while Time.get_ticks_msec()-stamp<1500:await frames(1)
 var rate:=draws*1000./(Time.get_ticks_msec()-stamp)
 game.hud.draw.disconnect(counted)
 check(rate<=30. and game.s.step>step,"HUD %s redraw/s=%.2f steps=%d"%[scene,rate,game.s.step-step])
 game.set_pause(true)
 await wait_for(settled,"sample paused")
