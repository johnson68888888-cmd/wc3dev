# Session, independent native save slot and atomic restore of the camera and official game state.
extends Node3D
const Ids=preload("res://identity.gd")
const Hud=preload("res://hud.gd")
const Commands=preload("res://input.gd")
const Prefs=preload("res://ui/prefs.gd")
var folder:=ProjectSettings.globalize_path("res://data/")
var mode:="menu"
var level:=1
var catalog:Dictionary
var levels:Array
var unit_names:=[]
var saved:=false
# Quick save first, then the six kept by hand. Each holds the header of its file, or nothing.
var slots:=[null,null,null,null,null,null,null]
var reading:=0
# How this battle was opened, so it can be opened again.
var opening:={}
var adopted:={"preset":"core:standard","options":{}}
var dialog:=false:
 set(value):
  if value and not dialog and world:world.halt()
  dialog=value
var choosing:=false
var apocalypse:=false
var paused:=false
var speed:=1
# The battlefield while it is made ready behind the menu. It becomes `world` once it is whole.
var coming
# Whether it is made in short turns while the menu is on the screen.
var behind:=false
var world:
 set(value):
  world=value
  if world:
   world.tree_entered.connect(prepare_pictures.bind(world),CONNECT_ONE_SHOT)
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
var slot:="user://campaign.v9"
var review_file:=""
var review_info:={}

func viewing()->bool:
 return mode=="battle" and s.has("replay")

var qa:=false
var cpu_usec:=0
var steps:=0
var threaded:=false
var pending_orders:={}
var writing:=false
var fresh_map:=false
var live_qa:=false
var main_us:=0
var refresh_us:=0

func local_state()->Dictionary:
 return {"camera":[world.focus.x,world.focus.y,world.zoom],"orbit":[world.bearing,world.tilt] ,"level":level,
  "rules":adopted,"opening":opening,
  "meta":{"time":int(Time.get_unix_time_from_system()),"wave":int(s.wave),"map":place_name(true),
   "grade":grade_name(true),
   "hero":int(s.leader.level) if s.leader!=null else 0}}

func place_name(source:=false)->String:
 if s.trip==null:return "中央练习场" if source else tr("中央练习场")
 var row:Dictionary=catalog.maps[int(s.trip.key)]
 return row.get("source_name",row.name) if source else row.name

func grade_name(source:=false)->String:
 for row in levels:
  if is_equal_approx(row.v,s.difficulty):return row.get("source_name",row.name) if source else row.name
 return levels[level].get("source_name",levels[level].name) if source else levels[level].name

func slot_path(n:int)->String:
 return slot if n==0 else slot.get_basename()+"-%d.v9"%n

func scan_slots()->void:
 saved=false
 for n in slots.size():
  slots[n]=null
  if not FileAccess.file_exists(slot_path(n)):continue
  var file:=FileAccess.open(slot_path(n),FileAccess.READ)
  var head=JSON.parse_string(file.get_line()) if file else null
  slots[n]=head if head is Dictionary else {}
  saved=true

func newest()->int:
 var best:=-1
 var stamp_of:=-1
 for n in slots.size():
  if slots[n]==null:continue
  var t:int=int(slots[n].get("meta",{}).get("time",0))
  if t>stamp_of:
   best=n
   stamp_of=t
 return best

func drop_slot(n:int)->void:
 DirAccess.remove_absolute(ProjectSettings.globalize_path(slot_path(n)))
 scan_slots()

# Rebuilds the rule tables. The next battle or save opened must belong to them.
func adopt(rules:Dictionary)->bool:
 var line:String=Hud.Prefs.wire(rules.options)
 if rules.preset==adopted.preset and line==Hud.Prefs.wire(adopted.options):return true
 var mods:=ProjectSettings.globalize_path("res://").path_join("../mods").simplify_path()
 var data:String=sim.reshape(folder,mods,rules.preset,line)
 if data.is_empty():
  hud.say(sim.problems().get_slice("\n",0))
  return false
 catalog=JSON.parse_string(data)
 Ids.load_rows(catalog)
 if world:world.rules=catalog
 hud.new_tables()
 adopted=rules.duplicate(true)
 return true

# Writes one slot, then runs `then` once the file is safe.
func save_game(n:=0,then:=Callable())->bool:
 if viewing():return false
 if s.status!=0 or writing:return false
 var target:=slot_path(n)
 if threaded:
  var id:int=sim.store_game(ProjectSettings.globalize_path(target),JSON.stringify(local_state()))
  if not id:return false
  pending_orders[id]={"op":"saved","slot":n,"then":then}
  writing=true
  return true
 var file:=FileAccess.open(target+".tmp",FileAccess.WRITE)
 if not file:
  hud.say(tr("无法创建存档"))
  return false
 var data:=local_state()
 file.store_line(JSON.stringify(data))
 file.store_string(sim.snapshot())
 file.flush()
 var ok:=file.get_error()==OK
 file.close()
 if not ok or DirAccess.rename_absolute(ProjectSettings.globalize_path(target+".tmp"),
  ProjectSettings.globalize_path(target))!=OK:
  hud.say(tr("保存失败，原存档保留"))
  return false
 stored(n,then)
 return true

func stored(n:int,then:Callable)->void:
 scan_slots()
 hud.say(tr("已快速存档") if n==0 else tr("已存入存档位 {0}").format([int(n)]))
 if then.is_valid():then.call()

func restore_game()->bool:
 var file:=FileAccess.open(slot_path(reading),FileAccess.READ)
 if not file:return false
 var data=JSON.parse_string(file.get_line())
 if not data is Dictionary or not data.get("camera") is Array or data.camera.size()!=3:return false
 if not data.camera.all(func(n):return n is float and is_finite(n)):return false
 var orbit=data.get("orbit",[0.,0.])
 if not orbit is Array or orbit.size()!=2 or not orbit.all(func(n):return n is float and is_finite(n)):return false
 if not data.get("level") is float:return false
 if not sim.restore(file.get_buffer(file.get_length()-file.get_position()).get_string_from_utf8()):return false
 return set_local(data)

func set_local(data:Dictionary)->bool:
 var orbit:Array=data.orbit
 world.stand(Vector2(data.camera[0],data.camera[1]),data.camera[2],orbit[0],orbit[1])
 level=clampi(data.level,0,levels.size()-1)
 return true

func load_catalog()->bool:
 sim=ClassDB.instantiate("BastionSim")
 var root:=ProjectSettings.globalize_path("res://")
 var mods:=root.path_join("../mods").simplify_path()
 var data:String=sim.catalog(folder,mods)
 if data.is_empty():
  var fatal:=Label.new()
  fatal.text=tr("游戏数据加载失败\n")+Prefs.Words.message(sim.problems())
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

# The first hero and siege layers otherwise decode these large PNGs together inside prepare().
const FIRST_PAINT=["frost-wyrm","ravenWing","ravenWing-normal","iceSpire","schist","basalt","wild-pebble",
 "detail-relics-lootChest","detail-relics-lootChest-n","detail-relics-lootChest-orm",
 "graveSod","boneSlug","ramSpike","thornSpire","pine","oak"]

# The scripts of the battlefield take half a second to read. The menu needs none of them, so another thread does it.
# This thread must compile nothing meanwhile: two threads that compile scripts wait for each other forever. So the
# start scene is kept too, for a change of language.
const Pictures=preload("res://ui/pictures.gd")
const FIELD="res://battlefield.gd"
const AHEAD="res://world/ahead.gd"
static var scripts:=-1
# The engine forgets a script that nobody holds.
static var kept:=[]
func read_scripts()->void:
 if not kept.is_empty():return
 kept=[get_script()]
 # A scripted match or model test creates the host directly, without a packed scene.
 if not scene_file_path.is_empty():kept.append(load(scene_file_path))
 scripts=WorkerThreadPool.add_task(func():
  kept.append_array([load(FIELD),load(AHEAD)]))

static func reading_scripts()->bool:return scripts>=0 and not WorkerThreadPool.is_task_completed(scripts)

func scripts_read()->void:
 while reading_scripts():await get_tree().process_frame
 if scripts>=0:WorkerThreadPool.wait_for_task_completion(scripts)
 scripts=-1

# The program may only end when no thread is at work any more. They need this one now and then, so it must not block.
func threads_ended()->void:
 await scripts_read()
 var ahead:GDScript=load(AHEAD)
 ahead.resting=true
 while not ahead.ended():await get_tree().process_frame
 ahead.close()
 # The engine cannot let go of a script that is held by itself.
 kept.clear()

func raise_world()->void:
 coming=load(FIELD).new()
 coming.hide()
 add_child(coming)
 prepare_pictures(coming)
 await coming.prepare(folder,sim,catalog)
 world=coming
 coming=null
 Pictures.readers=Pictures.READERS
 world.expect()

# A start before the work behind the menu is done carries on from there. No load after it keeps the short turns.
func ready_world()->bool:
 behind=false
 if world:return true
 await scripts_read()
 load(AHEAD).rushing=true
 Pictures.readers=Pictures.MANY
 if not coming:
  if not sim and not load_catalog():return false
  raise_world()
 while not world:await get_tree().process_frame
 return true

func progress()->float:
 var view=world if world else coming
 return view.share if view else 0.

func prepare_pictures(view)->void:
 if mode!="loading" and view!=coming:return
 var reader:=Pictures.new()
 view.Field.prefetch_ground(reader,folder,view)
 var paint=load("res://frame_assets.gd").new()
 paint.folder=folder
 for key in FIRST_PAINT:
  if FileAccess.file_exists(folder+key+".png"):paint.queue(key,paint.PAINT)
 if hud.loading_as=="found" and hud.region>=0 and hud.region<hud.CUSTOM:
  paint.queue(hud.sheet_maps[hud.region].id+"-paths",paint.PAINT)
 paint.start(view)
 view.tree_exiting.connect(reader.finish,CONNECT_ONE_SHOT)
 view.tree_exiting.connect(paint.finish,CONNECT_ONE_SHOT)
 while not reader.active.is_empty() or not paint.running.is_empty():
  await view.turned
  # A change of language takes this battlefield away.
  if not view.is_inside_tree():return
  if not paint.step(view):reader.publish()
 view.tree_exiting.disconnect(reader.finish)
 view.tree_exiting.disconnect(paint.finish)
