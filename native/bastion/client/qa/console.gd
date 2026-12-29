# Exercise the console and its campaign panels.
extends "res://qa/controls.gd"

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
 await building_tabs(ui)
 await group_orders(ui)
 var pt:=await structures(ui)
 await incoming_wave(ui,pt,home)
 await stand(home+Vector2(0,1.3),25.)
 game.controls.action("home")
 await frames(6)
 var had:Array=[game.s.gold,game.s.wood]
 action("barter1")
 await frames(6)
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
 get_viewport().get_texture().get_image().save_jpg(out+"hud-news.jpg",.95)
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

func group_orders(ui)->void:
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

func structures(ui)->Vector2:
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
 return pt

func incoming_wave(ui,pt:Vector2,home:Vector2)->void:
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

# The campaign page with every kind of choice, a battle on a new land, its loading page and its result.
func play_pages()->void:
 var ui=game.hud
 await custom_map(ui)
 await resume_land(ui)
 await outcomes(ui)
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

func resume_land(ui)->void:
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
 check(int(game.s.trip.key)==9 and game.world.span==256 and Vector2(game.s.home[0],game.s.home[1])==home,
  "a save lays its own land out again")
 check(ui.Prefs.wire(game.adopted.options)==ui.Prefs.wire({"land":JSON.parse_string(land)}.merged(
  game.adopted.options)),"same land text")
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

func outcomes(ui)->void:
 # The page itself, over a battle still running: only the figures of the end are filled in.
 var run:={"kills":[812,96,1240,388,205,0],"dealt":48210.,"taken":3120.,"gold":[5230,4980],"wood":[2110,1980],
  "built":31,"lost":4,"items":[12,6,3,1],"leaks":[0,0,0,1,0,2],"crowd":62}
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
 check(game.hud.toast.begins_with("回放已保存") and Array(DirAccess.get_files_at(out)).any(func(f):return f.ends_with( \
  ".replay")),"replay written")
 game.dialog=false
 game.menu()
 await frames(4)
