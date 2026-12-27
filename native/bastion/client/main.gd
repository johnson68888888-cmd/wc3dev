# One 20 Hz authoritative clock. Rendering may interpolate, but never advances a separate world.
extends Node3D
const World=preload("res://battlefield.gd")
const Hud=preload("res://hud.gd")
const Commands=preload("res://input.gd")
var folder:=ProjectSettings.globalize_path("res://data/")
var mode:="menu"
var level:=1
var levels:Array
var unit_names:=[]
var saved:=false
var dialog:=false
var choosing:=false
var apocalypse:=false
var paused:=false
var speed:=1
var world
var sim
var s:Dictionary
var hud:=Hud.new()
var controls:=Commands.new()
var stamp:=0
var debt:=0.
var due:=0
var done:=0
var window:=0.
var last_status:=-1
var alert_until:=0
var slot:="user://campaign.v2"
var qa:=false
var cpu_usec:=0
var steps:=0

func _ready()->void:
 var args:=OS.get_cmdline_user_args()
 qa=args.size()>=2 and args[0]=="qa"
 if qa:slot=args[1].path_join("qa-save.v2")
 var catalog:Dictionary=JSON.parse_string(FileAccess.get_file_as_string(folder+"rules.json"))
 levels=catalog.levels
 for u in catalog.units:unit_names.append(u.name)
 saved=FileAccess.file_exists(slot) and not qa
 var layer:=CanvasLayer.new()
 add_child(layer)
 layer.add_child(hud)
 hud.setup(self,folder)
 controls.game=self
 controls.ui=hud
 get_tree().auto_accept_quit=false
 get_window().close_requested.connect(close)
 get_window().min_size=Vector2i(960,540)
 Engine.max_fps=60
 if qa:
  var script_path:="res://city/qa.gd" if args.has("science") else "res://qa.gd"
  if args.has("five") or args.has("siegebench"):script_path="res://war/qa.gd"
  var test=load(script_path).new()
  add_child(test)
  test.call_deferred("run",self,args[1])

func close()->void:
 if mode=="battle" and not dialog and not qa:
  controls.action("menu")
  return
 if mode=="battle" and dialog and s.status==0 and not qa:
  hud.say("请先返回主菜单，再退出游戏")
  return
 shutdown(0)

func shutdown(code:int)->void:
 mode="loading"
 if world:
  world.silence()
  await get_tree().create_timer(.18).timeout
 get_tree().quit(code)

func open_game(id:String)->void:
 choosing=false
 apocalypse=false
 mode="loading"
 hud.queue_redraw()
 await get_tree().process_frame
 await get_tree().process_frame
 if not world:
  world=World.new()
  add_child(world)
  world.prepare(folder)
  sim=world.sim
 if id=="load":
  if not restore_game():
   menu()
   hud.say("存档无法读取")
   return
 elif id in ["five","invasion"]:
  var packet:=FileAccess.get_file_as_bytes(folder+"formation.bin").to_float32_array()
  if not sim.five(packet,1 if id=="five" else 2,level):
   menu()
   hud.say("无法读取围城阵型")
   return
  world.focus=Vector2(0.,8.)
  world.zoom=122.
  speed=1
 elif id.begins_with("drill"):
  sim.trial(int(id.right(1)))
  world.zoom=24.
  world.focus=Vector2(0.,12.)
  speed=1
 else:
  var heavy:bool=id=="mass"
  sim.begin(3,levels[level].v,heavy)
  world.zoom=115. if heavy else 23.
  world.focus=Vector2(.5,0. if heavy else 1.85)
  speed=1
 enter()

func enter()->void:
 mode="battle"
 paused=qa
 dialog=false
 world.show()
 world.camera_update()
 world.reset_trees()
 hud.tab=0
 hud.building_more=false
 hud.topic=0
 hud.clear_view=false
 world.hide_marks=false
 hud.follow=-1
 hud.ping_until=0
 controls.cancel()
 debt=0.
 alert_until=0
 reset_window()
 s={}
 refresh(true)
 world.voices.reset(s)
 if s.trial or s.war.mode>0:paused=true
 selection_tab()
 Engine.max_fps=0 if qa else 144
 stamp=Time.get_ticks_usec()
 hud.queue_redraw()

func current_run()->String:
 if s.war.mode>0:return "five" if s.war.mode==1 else "invasion"
 if s.trial:return "drill%d"%s.hero
 return "mass" if s.heavy else "new"

func siege_camera(index:int)->void:
 hud.follow=index
 world.zoom=122. if index<0 else [31.,24.,26.,31.,36.][index]
 if index<0:world.focus=Vector2(0.,8.)
 else:hud.follow_lord()
 controls.aim()

func menu()->void:
 controls.cancel()
 mode="menu"
 dialog=false
 paused=false
 if world:
  world.silence()
  world.hide()
 Engine.max_fps=60
 hud.queue_redraw()

func selected()->Dictionary:
 if s.selected!=0:
  for site in s.sites:
   if site.id==s.selected:return site
 return {}

func refresh(force:=false)->void:
 if force or last_status<0 or steps>0:
  var latest:Dictionary=JSON.parse_string(sim.summary())
  if not s.is_empty() and latest.wave>s.wave:alert_until=int(latest.step)+115
  if force or last_status<0 or latest.step>=last_status+4:
   world.tiny_map()
   world.update_trees()
   last_status=int(latest.step)
  s=latest
  world.current=latest
  if s.status!=0:dialog=true
  world.buildings(s.sites)
  hud.follow_lord()
  world.troops()
  world.play(sim.events())
  hud.queue_redraw()

func order(data:Dictionary)->bool:
 var reason:String=sim.command(JSON.stringify(data))
 if not reason.is_empty():
  hud.say(reason)
  world.play(1<<8)
  return false
 refresh(true)
 if data.op in ["select","home","hero","all","build","rampart","filter"]:
  selection_tab()
 return true

func selection_tab()->void:
 var b:=selected()
 if hud.picked_hero():
  hud.tab=3
  return
 hud.tab=1 if not b.is_empty() and b.k in [3.,10.] else (2 if s.count>0 else 0)

func reset_window()->void:
 stamp=Time.get_ticks_usec()
 done=0
 due=0
 window=0.

func tick(dt:float)->void:
 var elapsed:float=dt*Hud.SPEEDS[speed]*20.
 debt+=elapsed
 window+=elapsed
 var accrued:=floori(window)
 window-=accrued
 due+=accrued
 var request:=mini(5,floori(debt))
 if request>0:
  var start:=Time.get_ticks_usec()
  steps=sim.advance(request)
  cpu_usec=Time.get_ticks_usec()-start
  done+=steps
  debt-=steps
  refresh()
 if due>=100:
  if speed==4 and done*100<due*95:
   speed=3
   hud.say("战斗进度低于 95%，已降至 3 倍速")
  due=0
  done=0
 world.animate(clampf(1.-debt,0.,1.))

func _process(delta:float)->void:
 steps=0
 cpu_usec=0
 if hud.expire!=0 and Time.get_ticks_msec()>=hud.expire:
  hud.expire=0
  hud.queue_redraw()
 if mode!="battle":return
 world.voices.sync(s,paused or dialog,Hud.SPEEDS[speed])
 var now:=Time.get_ticks_usec()
 var dt:float=(now-stamp)/1000000.
 stamp=now
 if not dialog:
  var move:=Vector2(int(Input.is_key_pressed(KEY_RIGHT))-int(Input.is_key_pressed(KEY_LEFT)),
   int(Input.is_key_pressed(KEY_DOWN))-int(Input.is_key_pressed(KEY_UP)))
  if not hud.picked_hero() and not Input.is_key_pressed(KEY_CTRL):
   move+=Vector2(int(Input.is_key_pressed(KEY_D))-int(Input.is_key_pressed(KEY_A)),
    int(Input.is_key_pressed(KEY_S))-int(Input.is_key_pressed(KEY_W)))
  if move!=Vector2.ZERO:
   hud.follow=-1
   world.focus+=move.normalized()*world.zoom*.6*delta
   controls.aim()
  if not paused:tick(dt)
  else:world.animate(0.)
 if hud.ping_until>0:
  if Time.get_ticks_msec()>=hud.ping_until:hud.ping_until=0
  hud.queue_redraw()

func _input(event:InputEvent)->void:
 if mode!="loading" and is_node_ready():controls.process(event)

func save_game()->bool:
 if s.status!=0:return false
 var file:=FileAccess.open(slot+".tmp",FileAccess.WRITE)
 if not file:
  hud.say("无法创建存档")
  return false
 var data:={"camera":[world.focus.x,world.focus.y,world.zoom],"speed":speed,"level":level}
 file.store_line(JSON.stringify(data))
 file.store_string(sim.snapshot())
 file.flush()
 var ok:=file.get_error()==OK
 file.close()
 if not ok or DirAccess.rename_absolute(ProjectSettings.globalize_path(slot+".tmp"),ProjectSettings.globalize_path(slot))!=OK:
  hud.say("保存失败，原存档保留")
  return false
 saved=true
 hud.say("战役进度已保存")
 return true

func restore_game()->bool:
 var file:=FileAccess.open(slot,FileAccess.READ)
 if not file:return false
 var data=JSON.parse_string(file.get_line())
 if not data is Dictionary or not data.get("camera") is Array or data.camera.size()!=3:return false
 if not data.camera.all(func(n):return n is float and is_finite(n)):return false
 if not data.get("speed") is float or not data.get("level") is float:return false
 if not sim.restore(file.get_buffer(file.get_length()-file.get_position()).get_string_from_utf8()):return false
 world.focus=Vector2(data.camera[0],data.camera[1])
 world.zoom=clampf(data.camera[2],10.,156.)
 speed=clampi(data.speed,0,4)
 level=clampi(data.level,0,2)
 return true
