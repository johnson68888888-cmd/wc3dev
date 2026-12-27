# Session, independent native save slot and atomic restore of the camera and official game state.
extends Node3D
const World=preload("res://battlefield.gd")
const Hud=preload("res://hud.gd")
const Commands=preload("res://input.gd")
var folder:=ProjectSettings.globalize_path("res://data/")
var mode:="menu"
var level:=1
var catalog:Dictionary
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
var slot:="user://campaign.v6"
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
 return {"camera":[world.focus.x,world.focus.y,world.zoom],"orbit":[world.bearing,world.tilt],"speed":speed,"level":level}

func save_game(leave:=false)->bool:
 if s.status!=0 or writing:return false
 if threaded:
  var id:int=sim.store_game(ProjectSettings.globalize_path(slot),JSON.stringify(local_state()))
  if not id:return false
  pending_orders[id]={"op":"saved","leave":leave}
  writing=true
  return true
 var file:=FileAccess.open(slot+".tmp",FileAccess.WRITE)
 if not file:
  hud.say("无法创建存档")
  return false
 var data:=local_state()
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
 var orbit=data.get("orbit",[0.,0.])
 if not orbit is Array or orbit.size()!=2 or not orbit.all(func(n):return n is float and is_finite(n)):return false
 if not data.get("speed") is float or not data.get("level") is float:return false
 if not sim.restore(file.get_buffer(file.get_length()-file.get_position()).get_string_from_utf8()):return false
 return set_local(data)

func set_local(data:Dictionary)->bool:
 var orbit:Array=data.orbit
 world.focus=Vector2(data.camera[0],data.camera[1])
 world.zoom=clampf(data.camera[2],10.,156.)
 world.bearing=wrapf(orbit[0],-PI,PI)
 world.tilt=clampf(orbit[1],-.29,.32)
 speed=clampi(data.speed,0,4)
 level=clampi(data.level,0,2)
 return true
