# Spread first-use work across the loading screen and subsequent idle frames.
extends "res://world/view.gd"

const LOAD_US=1000000
const FRAME_US=1200
var assets:=preload("res://frame_assets.gd").new()
var tiles:={}
var banks:=[]
var match_start:Dictionary
var held:=-1
var primed:=0
var asset_us:=0
var loading_us:=0
# How much of the work behind the loading page is done, and when the page last had a frame.
var share:=0.
var rested:=0
const TURN_US=15500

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

func picture(key:String)->Texture2D:
 if assets.streaming:
  var paint:String=aliases.get(key,key)
  if assets.skins.has(paint):assets.promote(assets.skins[paint])
 return super.picture(key)

func ready_banks()->void:
 var start:=Time.get_ticks_usec()
 banks=[water,horde,forge]
 curses=Curses.new()
 add_child(curses)
 curses.prepare(self)
 await breathe(.6)
 assets.begin(self)
 while not banks.is_empty():
  var bank=banks.back()
  bank.rouse()
  if bank.ready_:banks.pop_back()
  await breathe()
 await assets.install(self)
 await prepare_shapes()
 await prepare_batches()
 for i in rules.war.forms.size():
  var form:Dictionary=rules.war.forms[i]
  var rig:Array=curses.make(form)
  curses.rigs[form.id]=rig
  assets.watch(rig[0],Ids.lord_kind(i))
  await breathe()
 primed=preload("res://frame_draw.gd").new().prime(self)
 assets.plan(self)
 var until:=start+LOAD_US-scape.read_us
 while Time.get_ticks_usec()<until and not assets.running.is_empty():
  while assets.step(self):pass
  await get_tree().process_frame
 loading_us=Time.get_ticks_usec()-start+scape.read_us
 set_process(true)

func prepare_shapes()->void:
 var forms=works.forms
 for row in assets.structures:
  if not forms.shapes.has(row.mesh):
   file_reads+=1
   forms.shape(row)
   await breathe()
 assets.structures.clear()
 forms.emptied("catapultArm")
 for b in rules.buildings:
  if b.model.begins_with("spire-") or b.model.begins_with("mech-"):
   forms.whole(b.model)
   await breathe()

func prepare_batches()->void:
 for k in roster.size():
  if k in Ids.lords or k in Ids.woken:continue
  var levels:Array=roster[k]
  for level in levels:
   for id in level:reserve(k,id)
  for i in levels[0].size():
   if levels[1][i]!=levels[0][i]:reserve(k,levels[1][i]+"|shade")
  await breathe()

func reserve(k:int,id:String)->void:
 if prepared.has(id) or not meshes[id.get_slice("|",1)].poses:return
 var warm:=squads.has(id)
 ensure_part(self,k,id)
 var node:MultiMeshInstance3D=squads[id]
 node.multimesh.instance_count=1
 if warm:return
 if id.ends_with("|shade"):node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
 prepared[id]=node
 squads.erase(id)
 for level in roster[k]:
  if id==level[0]:
   assets.watch(node,k)
   break

func _process(_delta:float)->void:
 asset_us=0
 var start:=Time.get_ticks_usec()
 var opening:Dictionary=get_parent().opening
 if not is_same(opening,match_start) and not current.is_empty() and get_parent().mode=="battle":
  match_start=opening
  assets.reorder(self,-1 if current.trip==null else int(current.trip.key),current.company.wave)
 var selected:int=-1 if signs.held.is_empty() else signs.held[0]
 if selected!=held:
  held=selected
  if held>=0:
   var model:String=rules.buildings[held].model
   if assets.sites.has(model):assets.request(assets.sites[model])
 if assets.idle():return
 while assets.step(self):
  if Time.get_ticks_usec()-start>=FRAME_US:break
 asset_us=Time.get_ticks_usec()-start

func _exit_tree()->void:
 assets.finish()
