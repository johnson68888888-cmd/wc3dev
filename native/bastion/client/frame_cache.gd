# Prepare visible layers behind the loading page and schedule the remaining work between draws.
extends "res://world/view.gd"

const FRAME_US=1200
const TURN_US=14000
# Behind the menu a turn leaves most of the picture's time to the menu.
const QUIET_US=3000
const QUIET_BYTES=preload("res://war/frame_upload.gd").LIMIT
const LOAD_BYTES=4*preload("res://war/frame_upload.gd").LIMIT
const LONG_US=50000
const Ahead=preload("res://world/ahead.gd")
var tapes:Dictionary
var book:Dictionary
var assets:=preload("res://war/frame_stream.gd").new()
var match_start:Dictionary
var held:=-1
var primed:=0
var asset_us:=0
var loading_us:=0
var share:=0.
var rested:=0
var submitted:=0
var stage_at:=0
var phases:={}
var first_play:=-1

# Once a picture. Whoever waits on it is forgotten along with this battlefield, as when the language changes.
signal turned
func _enter_tree()->void:get_tree().process_frame.connect(turn_over)
func turn_over()->void:turned.emit()

# Files that another thread reads (world/ahead.gd). The menu goes on meanwhile, a loading page waits for them.
func arrived(key:String)->void:
 while get_parent().behind and not Ahead.done(key):await turned

# The map that stays chosen in the menu is read too, so a start finds its pictures and models.
const CHOSEN_MS=700
func expect()->void:
 var game:=get_parent()
 var known:=-1
 var chosen:=-1
 var since:=0
 while game.behind:
  if game.hud.region!=chosen:
   chosen=game.hud.region
   since=Time.get_ticks_msec()
  if chosen!=known and chosen>=0 and chosen<rules.maps.size() and Time.get_ticks_msec()-since>=CHOSEN_MS:
   known=chosen
   images.request(self,rules.maps[known].id+"-paths")
   images.land(self,rules.maps[known].layer)
  await turned
  images.turn(self)

func mark_stage(key:String)->void:
 if not get_parent().qa:return
 var now:=Time.get_ticks_usec()
 if stage_at:
  phases[key]=now-stage_at
  print("LOAD ",key," us=",phases[key])
 stage_at=now

func breathe(done:=-1.)->void:
 if done>=0.:share=done
 var game:=get_parent()
 if game.lab or game.mode=="battle":return
 if done==.05:mark_stage("catalog")
 if done==.15:mark_stage("army")
 if done==.4:mark_stage("effects")
 if done==.5:mark_stage("aura")
 if done==.72:mark_stage("launch")
 if done==.76 and field.atlas!=null:
  images.land(self,rules.maps[field.atlas.key].layer)
  mark_stage("ground")
 if done==.8:mark_stage("brush")
 if done==.83:mark_stage("grid")
 if done==.85:
  await images.drain(self)
  mark_stage("forest")
 if done==.97:mark_stage("monuments")
 var quiet:bool=game.behind
 var full:bool=Time.get_ticks_usec()-rested>=(QUIET_US if quiet else TURN_US)
 if done!=.97 and not full and texture_bytes-submitted<(QUIET_BYTES if quiet else LOAD_BYTES):return
 submitted=texture_bytes
 await turned
 rested=Time.get_ticks_usec()
 if share>=.76:images.turn(self)

func picture(key:String)->Texture2D:
 if assets.streaming:
  var paint:String=aliases.get(key,key)
  if assets.skins.has(paint):assets.promote(assets.skins[paint])
 return super.picture(key)

func ready_banks()->void:
 var start:=Time.get_ticks_usec()
 mark_stage("layers")
 curses=Curses.new()
 add_child(curses)
 curses.prepare(self)
 await breathe(.6)
 mark_stage("calamities")
 assets.begin(self)
 mark_stage("plan")
 for bank in [forge,horde,water]:
  var label:="forge" if bank==forge else "horde" if bank==horde else "water"
  while not bank.ready_:
   var before:=Time.get_ticks_usec()
   bank.rouse()
   var elapsed:=Time.get_ticks_usec()-before
   if get_parent().qa and elapsed>=LONG_US:print("LOAD ",label," layers=",bank.layers.size()," us=",elapsed)
   await breathe()
  mark_stage(label)
 await assets.install(self)
 mark_stage("previews")
 await assets.shapes(self)
 mark_stage("meshes")
 await prepare_batches()
 assets.copies(self)
 mark_stage("crowd")
 for i in rules.war.forms.size():
  var form:Dictionary=rules.war.forms[i]
  var rig:Array=curses.make(form)
  curses.rigs[form.id]=rig
  assets.watch(rig[0],Ids.lord_kind(i))
  await breathe()
 mark_stage("bosses")
 primed=await preload("res://frame_draw.gd").new().prime(self)
 mark_stage("pipelines")
 assets.plan(self)
 mark_stage("queue")
 loading_us=Time.get_ticks_usec()-start
 visibility_changed.connect(scene_visibility)
 set_process(true)

func prepare_batches()->void:
 for k in roster.size():
  if k in Ids.lords or k in Ids.woken:continue
  for level in roster[k]:
   for id in level:reserve(k,id)
  await breathe()

func reserve(k:int,id:String)->void:
 if prepared.has(id) or not meshes[id.get_slice("|",1)].poses:return
 var warm:=squads.has(id)
 ensure_part(self,k,id)
 var node:MultiMeshInstance3D=squads[id]
 node.multimesh.instance_count=1
 if id.ends_with("|shade"):node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
 elif roster[k].size()==4 and id in roster[k][0]:node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 prepared[id]=node
 if not warm:squads.erase(id)
 for level in roster[k]:
  if id==level[0]:
   assets.watch(node,k)
   break

func scene_visibility()->void:
 set_process(is_visible_in_tree())

func demand()->void:
 var opening:Dictionary=get_parent().opening
 if not is_same(opening,match_start) and not current.is_empty():
  match_start=opening
  mark_stage("enter")
  stage_at=0
  first_play=Engine.get_process_frames()
  assets.reorder(self,-1 if current.trip==null else int(current.trip.key),current.company.wave)
 var selected:int=-1 if signs.held.is_empty() else signs.held[0]
 if selected!=held:
  held=selected
  if held>=0:
   var model:String=rules.buildings[held].model
   if assets.sites.has(model):assets.request(assets.sites[model])

func _process(_delta:float)->void:
 asset_us=0
 if get_parent().mode!="battle":return
 var start:=Time.get_ticks_usec()
 demand()
 if first_play==Engine.get_process_frames() or assets.idle() and assets.distant.is_empty():return
 while not assets.idle() and Time.get_ticks_usec()-start<FRAME_US:
  if not assets.step(self):break
 if Time.get_ticks_usec()-start<FRAME_US:assets.distance_mesh(self)
 asset_us=Time.get_ticks_usec()-start

func _exit_tree()->void:
 images.finish()
 assets.finish()
