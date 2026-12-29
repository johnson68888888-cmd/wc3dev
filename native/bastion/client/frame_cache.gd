# Spread first-use work across the loading screen and subsequent idle frames.
extends "res://world/view.gd"

const LOAD_US=1000000
const FRAME_US=1200
var assets:=preload("res://frame_assets.gd").new()
var tiles:={}
var banks:=[]
var shapes:=[]
var primed:=0
var loading_us:=0
# How much of the work behind the loading page is done, and when the page last had a frame.
var share:=0.
var rested:=0
const TURN_US=12000

# Called between the steps of loading. The page keeps moving whenever they have used up a frame's worth of time.
# Where no loading page is open, as in the laboratory, everything is done in one go.
func breathe(done:=-1.)->void:
 if done>=0.:share=done
 var game:=get_parent()
 if game.lab or game.mode!="loading" or Time.get_ticks_usec()-rested<TURN_US:return
 await get_tree().process_frame
 rested=Time.get_ticks_usec()

func tex(key:String)->Texture2D:
 if not tiles.has(key):tiles[key]=super.tex(key)
 return tiles[key]

func ready_banks()->void:
 var start:=Time.get_ticks_usec()
 banks=[water,horde,forge]
 curses=Curses.new()
 add_child(curses)
 curses.prepare(self)
 for key in works.forms.table:
  for row in works.forms.table[key]:shapes.append(row)
 await breathe(.6)
 var until:=start+LOAD_US-scape.read_us
 while not banks.is_empty() and Time.get_ticks_usec()<until:
  build_layer()
  await breathe()
 assets.plan(self)
 while Time.get_ticks_usec()<until:
  await breathe()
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
