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
  action("topic2")
  await pic("tech-city")
  game.controls.cancel()
  game.controls.action("menu")
  await pic("pause")
  game.dialog=false
  game.menu()
  await frames(4)
 if only in ["","hero"]:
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
 if only in ["","menus"]:await menus()
 print("UI QA failures=",failed)
 game.shutdown(0 if not failed else 1)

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
 P.store()
 P.apply_all()
 for n in 7:if FileAccess.file_exists(game.slot_path(n)):game.drop_slot(n)
 game.scan_slots()
 ui.records={"codex":[],"ach":[]}
 ui.records_read=true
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
 await press("preset:core:hardcore")
 await press("rule:waves:0")
 await pic("rules-own",over("rule:lootRate:2"))
 var d:Dictionary=game.catalog.stores
 ui.records={"codex":["leg:"+d.legends[0].key,"leg:"+d.legends[7].key,"set:%s:1"%d.sets[1].key,"blade"],"ach":["first","slayer"]}
 await press("page_archive")
 await pic("archive")
 await press("book:siege")
 await pic("archive-siege")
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
