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

func press(code:int)->void:
 var e:=InputEventKey.new()
 e.keycode=code as Key
 e.pressed=true
 game.controls.key(e)
 await frames(5)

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
 check(ui.deputy_level(game.s.deputy)==2,"L2 sets the duties")
 action("aide0")
 await frames(6)
 check(ui.deputy_level(game.s.deputy)==0,"off clears the duties")
 game.controls.cancel()
 await press(KEY_1)
 check(ui.placing==Ids.site(ui.build_list()[0]),"a digit takes the building of its cell")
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
 action("skip")
 game.order({"op":"select","lo":[pt.x+40,pt.y+40],"hi":[pt.x+40,pt.y+40],"add":false})
 await play(9.)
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

func run(host,path:String)->void:
 game=host
 out=path+"/"
 var ui=game.hud
 var only:=""
 for a in OS.get_cmdline_user_args():
  if a.begins_with("only="):only=a.trim_prefix("only=")
 await frames(6)
 if only=="" or only.contains("menu"):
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
 if only=="" or only.contains("city"):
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
  action("topic2")
  await pic("tech-city")
  game.controls.cancel()
  game.controls.action("menu")
  await pic("pause")
  game.dialog=false
  game.menu()
  await frames(4)
 if only=="" or only.contains("hero"):
  action("choose")
  await frames()
  action("drill"+str(Ids.unit("ranger")))
  await entered()
  var shop:Dictionary=game.s.sites[1]
  click(game.world.pixel(Vector2(shop.x,shop.z)))
  await frames(4)
  await pic("shop",over("buy1"))
  game.controls.action("hero")
  await frames()
  await pic("hero",over("skill0"))
  action("learn0")
  await frames()
  action("talents")
  await pic("talents")
  game.controls.cancel()
  action("inventory")
  await frames()
  if ui.buttons.any(func(b):return b[1]=="sample"):action("sample")
  await frames(4)
  game.controls.cancel()
  game.controls.action("sweep")
  game.set_pause(false)
  await get_tree().create_timer(3.).timeout
  await pic("hero-drops")
  action("inventory")
  await frames()
  await pic("bag",over("wear0"))
  action("smith")
  await pic("smith")
  action("bagPage1")
  await pic("legends")
  game.controls.cancel()
  game.menu()
  await frames(4)
 if only=="" or only.contains("siege"):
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
 if only=="" or only.contains("hud"):await console()
 print("UI QA failures=",failed)
 game.shutdown(0 if not failed else 1)
