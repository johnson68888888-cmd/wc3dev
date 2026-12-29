# One 20 Hz authoritative clock. Rendering may interpolate, but never advances a separate world.
extends "res://stream.gd"
const Prefs=preload("res://ui/prefs.gd")
func _ready()->void:
 var args:=OS.get_cmdline_user_args()
 qa=args.size()>=2 and args[0]=="qa"
 live_qa=args.has("thread") or args.has("campaign") or args.has("lineup") or args.has("company") or args.has("ui") or args.has("lab")
 if qa:slot=args[1].path_join("qa-save.v9")

 Prefs.open(self,args[1].path_join("qa-prefs.json") if qa else "user://prefs.json")
 if not load_catalog():return
 levels=catalog.levels
 hud.sheet_maps=catalog.maps.duplicate()
 for u in catalog.units:unit_names.append(u.name)
 if not qa:scan_slots()
 var layer:=CanvasLayer.new()
 add_child(layer)
 layer.add_child(hud)
 hud.setup(self,folder)
 hud.prepare_lobby()
 if sim.problems()!="":
  print(sim.problems())
  hud.say(sim.problems().get_slice("\n",0))
  hud.expire=Time.get_ticks_msec()+9000
 Prefs.apply_all()
 controls.game=self
 controls.ui=hud
 if args.has("lab"):open_lab()
 elif not qa:controls.action("new")
 get_tree().auto_accept_quit=false
 get_window().close_requested.connect(close)
 get_window().min_size=Vector2i(960,540)
 Engine.max_fps=60
 # Play opens on the whole screen at its own resolution. The menu still offers a window.
 if not qa:
  get_window().mode=Window.MODE_FULLSCREEN
 # "paced" measures with the screen's own rhythm, as in play.
 if not qa or args.has("paced"):DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED)
 if qa:
  var script_path:="res://city/qa.gd" if args.has("science") else "res://qa.gd"
  if args.has("five") or args.has("siegebench"):script_path="res://war/qa.gd"
  if args.has("market"):script_path="res://gear/qa.gd"
  if args.has("maps") or args.has("tour"):script_path="res://world/qa.gd"
  if args.has("wild"):script_path="res://wild/qa.gd"
  if args.has("orders"):script_path="res://tactics/qa.gd"
  if args.has("hires"):script_path="res://frontier/hire_qa.gd"
  if args.has("posts"):script_path="res://frontier/qa.gd"
  if args.has("modcheck"):script_path="res://mod_qa.gd"
  if args.has("perf"):script_path="res://profile.gd"
  if args.has("thread"):script_path="res://thread_qa.gd"
  if args.has("campaign"):script_path="res://qa/campaign.gd"
  if args.has("colony"):script_path="res://qa/colony.gd"
  if args.has("deputy"):script_path="res://qa/deputy.gd"
  if args.has("shops"):script_path="res://qa/buildings.gd"
  if args.has("cinema"):script_path="res://qa/cinema.gd"
  if args.has("brief"):script_path="res://qa/brief.gd"
  if args.has("rewards"):script_path="res://qa/rewards.gd"
  if args.has("vault"):script_path="res://qa/vault.gd"
  if args.has("chapter"):script_path="res://qa/chapter.gd"
  if args.has("look"):script_path="res://qa/look.gd"
  if args.has("ui"):script_path="res://qa/ui.gd"
  if args.has("duel"):script_path="res://qa/duel.gd"
  if args.has("lab"):script_path="res://lab/clicks.gd" if args.has("clicks") else "res://lab/steady.gd" if args.has("steady") else "res://lab/crawl.gd" if args.has("crawl") else "res://lab/tour_ui.gd" if args.has("clicked") else "res://lab/duels_qa.gd" if args.has("duels") else "res://lab/qa.gd"
  if args.has("lab") and args.has("blows"):script_path="res://qa/blows.gd"
  if args.has("lab") and args.has("skills"):
   script_path="res://lab/skill_measure.gd" if args.has("bench") else "res://lab/skills_qa.gd"
   if args.has("swarm"):
    script_path="res://lab/skill_siege.gd" if args.has("moving") else "res://lab/skill_crowd.gd"
  # Whoever sits at the desk keeps typing in their own window.
  # A test never covers the screen or takes the keyboard. It is drawn beside the desktop at full size.
  var pane:=get_window()
  pane.unfocusable=true
  if pane.borderless:
   var edge:=0
   for i in DisplayServer.get_screen_count():edge=maxi(edge,DisplayServer.screen_get_position(i).x+DisplayServer.screen_get_size(i).x)
   pane.position=Vector2i(edge+200,0)
   pane.size=Vector2i(4096 if args.has("wide") else 3840,2160)
  if args.has("lineup"):script_path="res://qa/lobby.gd"
  if args.has("company"):script_path="res://qa/company.gd"
  var test=load(script_path).new()
  add_child(test)
  test.call_deferred("run",self,args[1])

func load_catalog()->bool:
 sim=ClassDB.instantiate("BastionSim")
 var root:=ProjectSettings.globalize_path("res://")
 var mods:=root.path_join("../mods").simplify_path()
 var data:String=sim.catalog(folder,mods)
 if data.is_empty():
  var fatal:=Label.new()
  fatal.text="游戏数据加载失败\n"+sim.problems()
  fatal.position=Vector2(45,74)
  add_child(fatal)
  push_error(sim.problems())
  set_process(false)
  set_process_input(false)
  if qa:get_tree().quit(1)
  return false
 catalog=JSON.parse_string(data)
 Ids.load_rows(catalog)
 adopted={"preset":"core:standard","options":{}}
 sim.configure(PackedFloat32Array(),PackedFloat32Array(),folder)
 return true

func close()->void:
 if viewing():
  menu()
  return
 if lab:
  shutdown(0)
  return
 if mode=="battle" and not dialog and not qa:
  controls.action("menu")
  return
 if mode=="battle" and s.status==0 and not qa:
  hud.sheet="exit"
  hud.queue_redraw()
  return
 shutdown(0)

func shutdown(code:int)->void:
 mode="loading"
 if threaded and sim:sim.shutdown()
 if world:
  world.silence()
  await get_tree().create_timer(.18).timeout
 while threaded and sim and not sim.stopped():await get_tree().process_frame
 get_tree().quit(code)

func open_game(id:String)->void:
 if writing:return
 var from_dialog:=mode=="battle" and id=="load"
 var again:=id=="again"
 if again:id=opening.id if not opening.is_empty() else current_run()
 var start:Dictionary=opening.start if again and not opening.is_empty() else mission(id)
 # A campaign takes the player's world rules, a save brings its own, drills use the plain ones.
 var before:=adopted
 var rules:={"preset":"core:standard","options":{}}
 var head=slots[reading] if id=="load" else null
 if again:rules=adopted
 elif id=="review":rules=review_info.rules
 elif id=="found":rules=hud.world_rules()
 elif id=="arena":rules=Prefs.rules
 elif head!=null and head.get("rules") is Dictionary:rules=head.rules
 hud.sheet=""
 choosing=false
 apocalypse=false
 mode="loading"
 hud.queue_redraw()
 await get_tree().process_frame
 await get_tree().process_frame
 if not world:
  world=World.new()
  add_child(world)
  if not sim and not load_catalog():return
  world.prepare(folder,sim,catalog)
 if not adopt(rules):
  menu()
  return
 if not qa or live_qa or threaded or id=="review":
  if not await launch_world(start):
   if sim:adopt(before)
   if from_dialog and world:
    mode="battle"
    dialog=true
    hud.queue_redraw()
   else:menu()
   return
 if id=="load":opening=Prefs.whole(head.get("opening",{})) if head!=null else {}
 else:opening={"id":id,"start":start}
 if id!="load":
  # The web client's first view: a little from the side, so that walls and roofs show two faces.
  world.stand(Vector2.ZERO,42.,0.,0.)
 if id=="load":
  if not threaded and not restore_game():
   menu()
   hud.say("存档无法读取")
   return
 elif id=="review":
  var first:Dictionary=JSON.parse_string(sim.summary())
  world.zoom=149. if first.war.mode>0 else Prefs.of("camDefault")
  world.focus=Vector2(first.home[0],first.home[1])+Vector2(0.,1.4)
 elif id=="found":
  var problem:String="" if threaded else sim.council(JSON.stringify(start))
  if problem!="":
   menu()
   hud.say(problem)
   return
  world.zoom=Prefs.of("camDefault")
  world.focus=Vector2(start.p[0],start.p[1])+Vector2(0.,1.4)
 elif id in ["five","invasion"]:
  var packet:=PackedFloat32Array() if threaded else FileAccess.get_file_as_bytes(folder+"formation.bin").to_float32_array()
  if not threaded and not sim.five(packet,1 if id=="five" else 2,level):
   menu()
   hud.say("无法读取围城阵型")
   return
  world.focus=Vector2(0.,8.)
  world.zoom=149.
 elif id.begins_with("drill"):
  var drill:=start
  var opponent:int=drill.opponent
  hud.opponent=opponent
  if not threaded:
   if opponent:sim.encounter(drill.hero,opponent)
   else:sim.trial(drill.hero)
  world.zoom=37. if opponent else 29.
  if opponent:world.bearing=2.37
  world.focus=Vector2(1.2,15.35) if opponent else Vector2(0.,12.)
 else:
  var heavy:bool=id=="mass"
  if not threaded:sim.begin(3,levels[level].v,heavy)
  world.zoom=115. if heavy else Prefs.of("camDefault")
  world.focus=Vector2(.5,0. if heavy else 1.85)
 if id!="review":
  var orders:String=hud.begin_legacy()
  if id in ["found","arena"] and orders!="" and not await launch_selection(orders):
   menu()
   return
 enter()

# The model laboratory replaces the menu and the battle panels. It starts with `-- lab`.
var lab
func open_lab()->void:
 lab=preload("res://lab/lab.gd").new()
 hud.get_parent().add_child(lab)
 lab.setup(self)
 hud.hide()
 mode="loading"
 await get_tree().process_frame
 world=World.new()
 add_child(world)
 world.prepare(folder,sim,catalog)
 adopt({"preset":"core:standard","options":{}})
 var showcase:=OS.get_cmdline_user_args().has("skills")
 lab.night=showcase
 if showcase:
  lab.priming=false
  lab.choose(lab.book.size()-1)
 else:lab.prime()

func enter()->void:
 mode="battle"
 dialog=false
 world.show()
 world.load_land(JSON.parse_string(sim.summary()).trip)
 world.camera_update()
 hud.company_open=true
 hud.tab=0
 hud.reset_reports()
 hud.fresh_gear()
 hud.minimum=int(Prefs.of("lootMin"))
 hud.sheet=""
 Prefs.scale()
 Prefs.apply("sound")
 Prefs.marks()
 blurred=false
 hud.topic=0
 hud.clear_view=false
 world.hide_marks=false
 world.reach_for=-1.
 world.turning=false
 hud.follow=-1
 hud.trailing=false
 controls.bookmarks.clear()
 controls.cancel()
 debt=0.
 owed=0
 alert_until=0
 reset_window()
 s={}
 world.voices.stop()
 refresh(true)
 if viewing():
  hud.scrubbing=false
  Engine.max_fps=0
  stamp=Time.get_ticks_usec()
  hud.queue_redraw()
  return
 speed=int(s.clock.speed)
 paused=s.clock.paused
 # Synchronous fixtures withhold clock permits, then manually advance exact step counts.
 if qa and not live_qa:paused=true
 elif not lab and not paused and (qa or (s.step==0 and (s.trial or s.war.mode>0))):set_pause(true)
 selection_tab()
 Prefs.apply("salvage")
 Engine.max_fps=0
 stamp=Time.get_ticks_usec()
 hud.queue_redraw()

func current_run()->String:
 if s.war.mode>0:return "five" if s.war.mode==1 else "invasion"
 if s.trial:return "drill%d-%d"%[s.hero,s.matchup]
 return "mass" if s.heavy else ("arena" if s.trip==null else "found")

func siege_camera(index:int)->void:
 hud.follow=index
 hud.trailing=false
 world.reach_for=-1.
 world.zoom=149. if index<0 else [38.,29.,32.,38.,44.][index]
 if index<0:world.focus=Vector2(0.,8.)
 else:hud.follow_lord()
 controls.aim()

func menu()->void:
 if writing:return
 var watched:=viewing()
 if watched:review({"action":"stop"})
 controls.cancel()
 mode="menu"
 dialog=false
 paused=false
 if world:
  world.silence()
  world.hide()
 Engine.max_fps=60
 hud.sheet=""
 Prefs.scale()
 Input.mouse_mode=Input.MOUSE_MODE_VISIBLE
 if watched:controls.action("page_reels")
 elif not qa:controls.action("new")
 hud.queue_redraw()

func selected()->Dictionary:
 if s.selected!=0:
  for site in s.sites:
   if site.id==s.selected:return site
 return {}

func refresh(force:=false,packet:=false)->void:
 if force or packet or last_status<0 or steps>0:
  var latest:Dictionary=JSON.parse_string(sim.summary())
  var watching:=latest.has("replay")
  var shifted:=false
  if watching:
   var playback:Dictionary=latest.replay
   shifted=s.is_empty() or int(playback.revision)!=int(s.replay.revision)
   if shifted or speed!=int(playback.index) or paused!=playback.paused:
    paused=playback.paused
    speed=int(playback.index)
    debt=0.
    owed=0
    reset_window()
   if shifted:
    hud.reset_reports()
    # Crossing an input boundary backwards also undoes felled trees, construction and previous shots.
    if not s.is_empty():
     world.load_land(latest.trip)
     world.works.layout=0
     world.signs.ground_changed()
     world.watch.amount=-1.
    world.floats.clear()
    world.silence()
    world.signs.dirty=true
    if not s.is_empty() and playback.eye!=null and playback.eye!=s.replay.eye:
     world.focus=Vector2(latest.home[0],latest.home[1])+Vector2(0.,1.4)
     world.camera_update()
  var batch:String=sim.events()
  latest.effects=[]
  if not batch.is_empty():
   var delivery:Dictionary=JSON.parse_string(batch)
   latest.effects=delivery.active
   if not watching:hud.dispatches.append_array(delivery.news)
   if delivery.wave!=null:alert_until=int(latest.step)+115
   world.floats.strike(delivery.wounds)
   world.impacts.strike(delivery.strikes)
   for sample in delivery.sounds:
    world.play(sample[0])
    if sample[0]=="crash":world.jolt(world.focus,.35)
   for voice in delivery.voices:world.felt(voice)
   world.voices.pending.append_array(delivery.voices)
  if force or shifted or last_status<0 or (fresh_map if threaded else latest.step>=last_status+4):
   world.tiny_map()
   world.update_trees()
   last_status=int(latest.step)
  world.daylight(latest)
  if s.is_empty() or shifted or latest.cargo!=s.cargo:
   latest.items=JSON.parse_string(sim.cargo())
   if not watching:hud.collect(latest)
  else:latest.items=s.items
  if not watching and latest.company.watch and (s.is_empty() or not s.company.watch):
   controls.cancel()
   hud.company_open=true
  s=latest
  world.current=latest
  if not watching and s.status!=0:
   if not dialog or hud.sheet!="":hud.sheet=""
   dialog=true
   hud.honour(s)
  world.works.update(s.sites)
  world.dens.update(s.dens)
  if hud.placing>=0:controls.aim()
  hud.follow_lord()
  world.troops()
  hud.queue_redraw()

func selection_tab()->void:
 var b:=selected()
 if not b.is_empty() and b.k==Ids.site("shop"):
  hud.tab=4
  return
 if hud.picked_hero():
  hud.tab=3
  return
 hud.tab=1 if not b.is_empty() else (2 if s.count>0 or s.orders.inspect!=null else 0)

func reset_window()->void:
 stamp=Time.get_ticks_usec()
 done=0
 due=0
 window=0.

func _process(delta:float)->void:
 steps=0
 cpu_usec=0
 if hud.expire!=0 and Time.get_ticks_msec()>=hud.expire:
  hud.expire=0
  hud.queue_redraw()
 if mode!="battle":return
 Prefs.watch(delta)
 var held:bool=Prefs.of("lockMouse") and not dialog and not qa and get_window().has_focus()
 if (Input.mouse_mode==Input.MOUSE_MODE_CONFINED)!=held:Input.mouse_mode=Input.MOUSE_MODE_CONFINED if held else Input.MOUSE_MODE_VISIBLE
 if not (lab and lab.skills and lab.skills.visible):world.voices.sync(s,paused or dialog or (viewing() and s.replay.goal!=null),rate())
 var now:=Time.get_ticks_usec()
 var dt:float=pace((now-stamp)/1000000.)
 stamp=now
 if not dialog:
  if not lab:steer(delta)
  if world.glide(delta):controls.aim()
 if threaded:tick(dt)
 elif not dialog:
  if not paused:tick(dt)
  else:world.animate(0.)
 if mode=="battle" and not lab and not viewing():controls.watch()

# Held keys and the edges of the window move the camera. Whoever does so by hand ends a follow.
const EDGE=6.7
var inside:=true
var blurred:=false
func steer(delta:float)->void:
 var by:=Vector2(int(Prefs.held("camRight"))-int(Prefs.held("camLeft")),int(Prefs.held("camDown"))-int(Prefs.held("camUp")))
 if not qa and inside and get_window().has_focus() and not controls.pan and not hud.drag:
  var p:=get_viewport().get_mouse_position()
  var size:=get_viewport().get_visible_rect().size
  by+=Vector2(int(p.x>=size.x-EDGE)-int(p.x<=EDGE),int(p.y>=size.y-EDGE)-int(p.y<=EDGE))
 var spin:=int(Prefs.held("turnLeft"))-int(Prefs.held("turnRight"))
 if spin!=0:world.turn(spin*1.6*delta)
 if by!=Vector2.ZERO:
  hud.follow=-1
  hud.trailing=false
  world.focus+=by.limit_length().rotated(-world.bearing)*world.zoom*1.1*Prefs.of("camSpeed")*delta
  controls.aim()
 elif hud.trailing:
  var p=controls.middle()
  if p==null:hud.trailing=false
  elif world.focus.distance_squared_to(p)>.0001:
   world.focus=world.focus.lerp(p,1.-exp(-delta*4.))
   controls.aim()

func _notification(what:int)->void:
 match what:
  NOTIFICATION_WM_MOUSE_ENTER:inside=true
  NOTIFICATION_WM_MOUSE_EXIT:inside=false
  NOTIFICATION_APPLICATION_FOCUS_OUT:
   if mode=="battle" and Prefs.of("pauseOnBlur") and not (qa or paused or dialog) and s.status==0:
    blurred=true
    set_pause(true)
  NOTIFICATION_APPLICATION_FOCUS_IN:
   if blurred and mode=="battle" and paused:hud.say("已暂停")
   blurred=false

func _input(event:InputEvent)->void:
 if lab:
  if mode=="battle":lab.handle(event)
 elif viewing():hud.review_input(event)
 elif mode!="loading" and is_node_ready():controls.process(event)
