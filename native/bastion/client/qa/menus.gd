# Exercise the launcher and menu sheets.
extends "res://qa/expedition.gd"

func frames(n:=3)->void:await preload("res://qa/campaign.gd").wait_frames(self,n)

var timing:=preload("res://ui/page_times.gd").new()
func _ready()->void:timing.watch(get_parent())
func pic(id:String,p:=Vector2(-9,-9))->void:
 timing.probe=id
 await super(id,p)

func menus()->void:
 var ui=game.hud
 var P=game.Prefs
 fresh_prefs(P)
 P.apply_all()
 for n in 7:if FileAccess.file_exists(game.slot_path(n)):game.drop_slot(n)
 game.scan_slots()
 check(ui.adopt_records({}),"empty private archive")
 await settings_pages(ui,P)
 await remap_keys(ui,P)
 await library(ui,P)
 await button("new")
 await frames()
 check(ui.page_open=="","launcher page closed")
 if timing.host:await timing.towns(self)
 await button("found")
 if not await entered():return
 check(game.s.gold==150 and game.catalog.waves==5,"rules reach the battle %s %s"%[game.s.gold,game.catalog.waves])
 if timing.host:await timing.panels(self)
 await save_slots(ui)
 await scaling(ui,P)
 var at:int=game.s.step
 await button("ask:restart")
 await button("sure:restart")
 await frames(4)
 if not await entered():return
 check(game.s.step<at and game.s.gold==150 and game.catalog.waves==5,"restart opens the same battle")
 await button("menu")
 await button("ask:quit")
 await button("safe:quit")
 await wait_for(func():return game.mode=="menu","save, then leave")
 check(game.slots[0]!=null,"quick save before leaving")
 await button("page_rules")
 await button("rules_reset")
 check(ui.custom_rules()==0,"rules reset")
 await button("open_saves")
 await pic("saves-launcher")
 await button("slot:load:2")
 if not await entered():return
 check(game.catalog.waves==5 and game.s.step==at,"a save brings its own rules")
 game.menu()
 await button("new")
 await button("arena")
 if not await entered():return
 check(game.catalog.waves==9 and game.s.gold==300,"plain rules again")
 game.menu()
 await frames(4)
 if timing.host:
  await timing.companies(self)
  await timing.recording(self)

func fresh_prefs(P)->void:
 # Resetting a page also resets the language, which only takes hold when the title page loads again.
 var lang:String=P.of("lang")
 P.now=P.DEFAULTS.merged({"lang":lang},true)
 P.keys={}
 P.rules={"preset":"core:standard","options":{}}
 game.level=1
 P.store()

func settings_pages(ui,P)->void:
 await button("open_settings")
 for t in ["gfx","ui","sound","control","keys","game","help","rules"]:
  await button("page:"+t)
  await pic("set-"+t)
 await button("page:gfx")
 await frames()
 await pic("set-tip",over("tip:gfx"))
 var view:=get_viewport()
 await button("set:gfx:4")
 check(is_equal_approx(view.scaling_3d_scale,.6) and view.msaa_3d==Viewport.MSAA_DISABLED,"low picture")
 await button("set:gfx:1")
 check(view.scaling_3d_scale==1. and view.msaa_3d==Viewport.MSAA_4X,"best picture")
 await button("set:palette:1")
 await button("set:weather:0")
 await pic("set-changed",over("page_reset"))
 await button("page_reset")
 await pic("set-confirm")
 await button("page_reset")
 check(P.of("palette")=="off" and P.of("weather")==1.,"page reset")
 await button("page:sound")
 await frames()
 var track:=Rect2()
 for b in ui.buttons:if b[1]=="slide:volFx":track=b[0]
 click(Vector2(track.position.x+track.size.x*.25,track.get_center().y))
 var bus:=AudioServer.get_bus_index("Effects")
 check(absf(P.of("volFx")-.25)<.03 and absf(AudioServer.get_bus_volume_linear(bus)-P.of("volFx"))<.01,
  "volume slider "+str(P.of("volFx")))

func remap_keys(ui,P)->void:
 await button("page:keys")
 await button("rebind:move")
 await pic("keys-wait")
 hotkey(KEY_A)
 check(P.label("move")=="A" and P.label("assault")=="M","keys trade places")
 await button("rebind:stop")
 hotkey(KEY_1)
 check(P.label("stop")=="S","digits stay fixed")
 await pic("keys-swapped",over("keyback:move"))
 P.now={}
 P.open(game,P.file)
 check(P.label("move")=="A" and absf(P.of("volFx")-.25)<.03,"kept between runs")
 await button("keyback:move")
 check(P.keys.is_empty(),"key restored")
 P.put("volFx",1.)
 hotkey(KEY_ESCAPE)
 check(ui.sheet=="","escape closes")

func library(ui,P)->void:
 await button("open_saves")
 await pic("saves-empty")
 await button("sheet_back")
 await button("page_rules")
 await pic("rules")
 await button("rule:horde:3")
 check(JSON.parse_string(P.wire(P.rules.options)).horde=="full","colony option sent")
 await pic("rules-horde",over("rule:horde:3"))
 await button("rule:horde:0")
 check(not P.rules.options.has("horde"),"default horde restored")
 await button("preset:core:hardcore")
 await button("rule:waves:0")
 await pic("rules-own",over("rule:lootRate:2"))
 var d:Dictionary=game.catalog.stores
 check(ui.adopt_records({"codex":["leg:"+d.legends[0].key,"leg:"+d.legends[7].key,"set:%s:1"%d.sets[1].key,"blade"],
  "ach":["firstWin","slayer"]}),"filled private archive")
 await button("page_archive")
 await pic("archive")
 for part in ["siege","machines","power","dead","mutations","lords"]:
  await button("book:"+part)
  await pic("archive-"+part)
 for id in ["book:gear","page_legacy","page_reels","page_guide"]:await button(id)
 await pic("guide")

func save_slots(ui)->void:
 await button("all")
 await play_steps(200)
 await button("menu")
 await pic("pause",over("open_saves"))
 for id in ["restart","quit","exit"]:
  await button("ask:"+id)
  await pic("ask-"+id)
  hotkey(KEY_ESCAPE)
 check(game.dialog and ui.sheet=="","escape goes back one step")
 await button("open_saves")
 await button("slot:save:0")
 await wait_for(func():return game.slots[0]!=null and not game.writing,"quick save")
 await button("slot:save:2")
 await wait_for(func():return game.slots[2]!=null and not game.writing,"slot 2")
 await button("slot:save:2")
 await pic("saves",over("slot:load:0"))
 await button("dismiss_ask")
 await button("slot:drop:0")
 await button("do:drop:0")
 check(game.slots[0]==null and game.slots[2]!=null,"slot deleted")
 await button("sheet_back")
 if headless():print("SKIP headless screenshot button")
 else:
  ui.toast=""
  await button("shot")
  await wait_for(func():return ui.toast==tr("截图已保存"),"screenshot saved")
  var files:=Array(DirAccess.get_files_at(out))
  check(files.any(func(f):return f.begins_with("bastion3d-") and f.ends_with(".png")),"screenshot file")
 await export_replay("replay",".b3r")

func scaling(ui,P)->void:
 var lang:String=P.of("lang")
 await button("open_settings")
 await button("page:ui")
 for i in [2,3,0]:
  await button("set:uiScale:%d"%i)
  await pic("scale-%d"%i)
  if i==3:
   game.dialog=false
   await pic("scale-hud")
   game.dialog=true
   ui.queue_redraw()
 await button("set:uiScale:1")
 await button("set:hpBars:1")
 P.put("palette","redgreen")
 await button("sheet_back")
 await button("resume")
 game.set_pause(true)
 await stand(Vector2(game.s.home[0],game.s.home[1]),22.)
 await pic("bars-always")
 await button("menu")
 await button("open_settings")
 await button("page:ui")
 await button("page_reset")
 await button("page_reset")
 check(P.of("hpBars")=="hurt","interface reset")
 P.put("lang",lang)
 P.put("palette","off")
 await button("sheet_back")

class Layout extends "res://words/pages.gd":
 func begin_page(key:String)->void:
  super(key)
  avoid_plate=Rect2()
  if game.mode=="battle" and not key.begins_with("tips/"):bottom()

 func note(id:String,box:Rect2,help:=[])->void:
  super(id,box,help)
  if not help.is_empty():notes.back()[0]=buttons.back()[0]

 func rich(id:String,box:Rect2,make:Callable)->void:
  var was:=notes.size()
  super(id,box,make)
  if notes.size()>was:notes.back()[0]=buttons.back()[0]

 var anchor:=Rect2()
 func rich_tip(box:Rect2,d:Dictionary)->void:
  anchor=window_box(box)
  var shift:=at
  var scale_before:=fitted
  seat(0,0)
  super(anchor,d)
  zoomed(scale_before)
  place(shift.x,shift.y)

 func tooltip(box:Rect2,help:Array)->void:
  anchor=box
  super(box,help)

 func bordered_panel(box:Rect2,reach:float,top:Color,low:Color,edge:Color)->void:
  super(box,reach,top,low,edge)
  if not screen.begins_with("tips/"):return
  if window_box(box).intersects(anchor):errors[screen+" covers target"]=true
  if not Rect2(Vector2.ZERO,span).encloses(window_box(box)):errors[screen+" off screen"]=true

 func battle()->void:
  game.mode="battle"
  Prefs.scale()
  super()

 func tx(s:String,x:float,y:float,n:=16,col:=INK,font:Font=body,mid:=false)->void:
  if not Words.english and s!="":
   var w:=width_of(s,n,font)
   var label:=Rect2(x-w*.5 if mid else x,y-n*.37,w,n*.74)
   check_box(s,label,mid)
   for prior in lines_on_page:
    if prior[1]==layer_id and prior[2]!=s and label.intersection(prior[0]).size.x>1.5:
     errors[screen+" overlap: "+prior[2]+" / "+s]=true
   lines_on_page.append([label,layer_id,s])
  super(s,x,y,n,col,font,mid)

 func kit_column()->void:
  slot_boxes.clear()
  super()
  preload("res://qa/rewards.gd").check_slots(self)

 func more()->void:
  super()
  start("probe")
  preload("res://qa/rewards.gd").check_card(self)

func geometry()->void:
 game.set_process(false)
 var pane:=get_window()
 for lang in game.Prefs.CHOICES.lang:
  var ui:=Layout.new()
  if not preload("res://qa/rewards.gd").language(game,lang,ui):
   check(false,"load "+lang)
   break
  await layouts(ui,pane)
 game.shutdown(int(failed>0))

func layouts(ui:Layout,pane:Window)->void:
 var errors:={}
 var runs:=0
 for size in [Vector2i(1920,1080),Vector2i(2560,1440),Vector2i(3840,2160),Vector2i(3440,1440)]:
  pane.size=size
  for zoom in game.Prefs.CHOICES.uiScale:
   game.mode="menu"
   game.Prefs.now.uiScale=zoom
   game.Prefs.scale()
   ui.records.codex.clear()
   ui.dump.clear()
   ui.errors.clear()
   ui.page_open=""
   ui.leave_bag()
   ui.academy=false
   ui.queue_redraw()
   await frames(2)
   print("LAYOUT ",game.Prefs.now.lang,size," x",zoom," ",ui.span," pages=",ui.dump.size()," errors=",ui.errors.size())
   for issue in ui.errors:
    if not errors.has(issue):print("GEOMETRY ",issue)
    errors[issue]=true
   if ui.dump.has("extra/hero/"+str(Ids.heroes.back())) and pane.size==size:runs+=1
 check(runs==16 and errors.is_empty(),"layouts=%d boxes=%d errors=%d"%[runs,ui.checks,errors.size()])
