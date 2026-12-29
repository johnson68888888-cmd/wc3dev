# Share immutable pose textures and spread first-use work across the loading screen and subsequent idle frames.
extends "res://world/view.gd"

const LOAD_US=1000000
const FRAME_US=1200
var assets:=preload("res://frame_assets.gd").new()
var poses:={}
var tiles:={}
var banks:=[]
var shapes:=[]
var primed:=0
var loading_us:=0

func tex(key:String)->Texture2D:
 if not tiles.has(key):tiles[key]=super.tex(key)
 return tiles[key]

# Gear, crowd shadows and a second faction can share the animation, but each has its own shader and tint.
func material_for(key:String,single:bool,tone:Vector3)->ShaderMaterial:
 if not poses.has(key):
  var original:=super.material_for(key,single,tone)
  poses[key]=original.get_shader_parameter("poses")
  return original
 var mat:=ShaderMaterial.new()
 mat.shader=ACTOR
 var base:=key.trim_suffix("-mid").trim_suffix("-shade")
 var paint:=base.trim_suffix("-mass").trim_suffix("-horizon").trim_suffix("-shadow")
 mat.set_shader_parameter("paint",picture(paint))
 mat.set_shader_parameter("poses",poses[key])
 mat.set_shader_parameter("width",int(meshes[key].width))
 mat.set_shader_parameter("rows",int(meshes[key].rows))
 mat.set_shader_parameter("single",single)
 mat.set_shader_parameter("tint",tone)
 return mat

func ready_banks()->void:
 var start:=Time.get_ticks_usec()
 banks=[water,horde,forge]
 curses=Curses.new()
 add_child(curses)
 curses.prepare(self)
 for key in works.forms.table:
  for row in works.forms.table[key]:shapes.append(row)
 var until:=start+LOAD_US-scape.read_us
 while not banks.is_empty() and Time.get_ticks_usec()<until:build_layer()
 assets.plan(self)
 while Time.get_ticks_usec()<until:
  if assets.assemble(self) or assets.step(self):continue
  if not next_shape():break
 primed=preload("res://frame_draw.gd").new().prime(self)
 loading_us=Time.get_ticks_usec()-start+scape.read_us
 set_process(true)

func build_layer()->void:
 var bank=banks.back()
 bank.rouse()
 if bank.ready_:banks.pop_back()

func _process(_delta:float)->void:
 var until:=Time.get_ticks_usec()+FRAME_US
 if not banks.is_empty():build_layer()
 if Time.get_ticks_usec()>=until:return
 if assets.assemble(self):return
 while assets.step(self):
  if Time.get_ticks_usec()>=until:return
 if next_shape():return
 if banks.is_empty() and assets.running.is_empty() and assets.titans.is_empty():set_process(false)

func next_shape()->bool:
 while not shapes.is_empty():
  var row:Dictionary=shapes.pop_back()
  if not works.forms.shapes.has(row.mesh):
   works.forms.shape(row)
   return true
 return false

func _exit_tree()->void:
 assets.finish()
