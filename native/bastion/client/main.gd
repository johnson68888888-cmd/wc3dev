# One 20 Hz authoritative clock. Rendering may interpolate, but never advances a separate world.
extends "res://tactics/battle.gd"

# A fixed simulation clock keeps 4K image writes from skipping the next pose during lab tests.
var fixed_lab:=false

func _ready()->void:
 var args:=OS.get_cmdline_user_args()
 qa=args.size()>=2 and args[0]=="qa"
 fixed_lab=qa and args.has("lab") and args.has("fixed")
 live_qa=args.has("thread") or args.has("campaign") or args.has("lineup") \
  or args.has("company") or args.has("ui") or args.has("lab")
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
 preload("res://world/music.gd").install(self)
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
 if qa:start_checks(args)
 # Any script this thread asks for from here on waits for the other one.
 if not lab:read_scripts()
 if not lab and (not qa or args.has("boot")):prepare_behind.call_deferred()

# The menu is drawn and answers first. Then the battlefield is made in short turns between its pictures.
func prepare_behind()->void:
 while hud.is_processing():await get_tree().process_frame
 await scripts_read()
 # A change of language may have taken this scene away.
 if world or coming or mode!="menu" or not is_inside_tree():return
 behind=true
 raise_world()

func start_checks(args:PackedStringArray)->void:
 # Headless runs have no display refresh to wake the QA driver.
 if DisplayServer.get_name()=="headless":get_tree().process_frame.connect(RenderingServer.force_draw.bind(false))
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
 if args.has("boot"):script_path="res://qa/boot.gd"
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
 if args.has("lab"):script_path=preload("res://lab/checks.gd").of(args)
 # Whoever sits at the desk keeps typing in their own window.
 # A test never covers the screen or takes the keyboard. It is drawn beside the desktop at full size.
 var pane:=get_window()
 pane.unfocusable=true
 if pane.borderless:
  var edge:=0
  for i in DisplayServer.get_screen_count():
   edge=maxi(edge,DisplayServer.screen_get_position(i).x+DisplayServer.screen_get_size(i).x)
  pane.position=Vector2i(edge+200,0)
  pane.size=Vector2i(4096 if args.has("wide") else 3840,2160)
  if args.has("skills") and args.has("1080p"):pane.size=Vector2i(1920,1080)
 if args.has("lineup"):script_path="res://qa/lobby.gd"
 if args.has("company"):script_path="res://qa/company.gd"
 var test=load(script_path).new()
 add_child(test)
 test.call_deferred("run",self,args[1])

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
 await threads_ended()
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
 if not await ready_world():return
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
 if not initial_view(id,start):return
 if id!="review":
  var orders:String=hud.begin_legacy()
  if id in ["found","arena"] and orders!="" and not await launch_selection(orders):
   menu()
   return
 await enter()

# The model laboratory replaces the menu and the battle panels. It starts with `-- lab`.
func open_lab()->void:
 lab=load("res://lab/lab.gd").new()
 hud.get_parent().add_child(lab)
 lab.setup(self)
 hud.hide()
 mode="loading"
 await get_tree().process_frame
 world=load(FIELD).new()
 add_child(world)
 await world.prepare(folder,sim,catalog)
 adopt({"preset":"core:standard","options":{}})
 var showcase:=OS.get_cmdline_user_args().has("skills")
 lab.night=showcase
 if showcase:
  lab.priming=false
  var tab:=preload("res://skills/book.gd").opening(lab.book[-1].groups,OS.get_cmdline_user_args())
  lab.choose(lab.book.size()-1,tab)
 else:lab.prime()

func _process(delta:float)->void:
 steps=0
 cpu_usec=0
 if hud.expire!=0 and Time.get_ticks_msec()>=hud.expire:
  hud.expire=0
  hud.queue_redraw()
 if not qa and hud.sliding!="" and not Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):hud.sliding=""
 if mode!="battle":return
 Prefs.watch(delta)
 var held:bool=Prefs.of("lockMouse") and not dialog and not qa and get_window().has_focus()
 if (Input.mouse_mode==Input.MOUSE_MODE_CONFINED)!=held:
  Input.mouse_mode=Input.MOUSE_MODE_CONFINED if held else Input.MOUSE_MODE_VISIBLE
 if not (lab and lab.skills and lab.skills.visible):
  world.voices.sync(s,paused or dialog or (viewing() and s.replay.goal!=null),rate())
 var now:=Time.get_ticks_usec()
 var dt:float=delta if fixed_lab else pace((now-stamp)/1000000.)
 stamp=now
 if not lab:steer(delta)
 elif not dialog and world.glide(delta):controls.aim()
 if threaded:tick(dt)
 elif not dialog:
  if not paused:tick(dt)
  else:world.animate(0.)
 if mode=="battle" and not lab and not viewing():controls.watch()

const EDGE=6.7
var inside:=true
var unfocused:=false

func rim(p:Vector2,size:Vector2)->Vector2:
 return Vector2(int(p.x>=size.x-EDGE)-int(p.x<=EDGE),int(p.y>=size.y-EDGE)-int(p.y<=EDGE))

# A held key at focus loss needs a release or a fresh down event before it can move the view.
var blocked_keys:Array[int]=[]

func held_axis(positive:String,negative:String)->int:
 return int(camera_key(positive))-int(camera_key(negative))

func camera_key(id:String)->bool:
 return Prefs.held(id) and (blocked_keys.is_empty() or not blocked_keys.has(Prefs.key(id)))

func steer(delta:float)->void:
 if not qa:controls.recover_buttons()
 if unfocused or hud.academy or (not qa and not get_window().has_focus()):
  world.halt()
  return
 if dialog:return
 var by:=Vector2(held_axis("camRight","camLeft"),held_axis("camDown","camUp"))
 if not qa and inside and not controls.pan and not controls.mini_drag and not hud.drag and hud.grab<0:
  by+=rim(get_viewport().get_mouse_position(),get_viewport().get_visible_rect().size)
 var spin:=held_axis("turnLeft","turnRight")
 if controls.mini_drag:by=Vector2.ZERO
 if by!=Vector2.ZERO:controls.end_follow()
 var moving:bool=world.slide_view(by,delta)
 if not moving and hud.trailing:
  var p=controls.middle()
  if p==null:
   hud.trailing=false
   hud.queue_redraw()
  elif world.focus.distance_squared_to(p)>.0001:
   world.focus=world.focus.lerp(p,1.-exp(-delta*4.))
   moving=true
 if world.glide(delta,spin*1.6) or moving:controls.aim()

func _notification(what:int)->void:
 match what:
  NOTIFICATION_WM_MOUSE_ENTER:inside=true
  NOTIFICATION_WM_MOUSE_EXIT:
   inside=false
   if is_node_ready() and not lab:controls.interrupt()
  NOTIFICATION_APPLICATION_FOCUS_OUT,NOTIFICATION_WM_WINDOW_FOCUS_OUT:
   unfocused=true
   if not is_node_ready() or lab:return
   blocked_keys.clear()
   for id in ["camRight","camLeft","camDown","camUp","turnLeft","turnRight"]:
    if Prefs.held(id):blocked_keys.append(Prefs.key(id))
   controls.interrupt()
   if mode=="battle" and Prefs.of("pauseOnBlur") and not (qa or paused or dialog) and s.status==0:
    blurred=true
    set_pause(true)
  NOTIFICATION_APPLICATION_FOCUS_IN,NOTIFICATION_WM_WINDOW_FOCUS_IN:
   unfocused=false
   if blurred and mode=="battle" and paused:hud.say("已暂停")
   blurred=false

func _input(event:InputEvent)->void:
 if not blocked_keys.is_empty() and event is InputEventKey and not event.echo:
  blocked_keys.erase(Prefs.code_of(event))
 if lab:
  if mode=="battle":lab.handle(event)
 elif viewing():hud.review_input(event)
 elif mode!="loading" and is_node_ready():controls.process(event)
