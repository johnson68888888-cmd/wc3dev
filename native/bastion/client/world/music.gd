# Stream the session score across menu, battle and results on the real-time audio clock.
extends Node

const MIX={"fade":3.,"resume_ms":60000,"gap_min":5.,"gap_max":20.,"band":.27,"speech":.17,"duck":.25}
const CONTINUOUS=["tense","battle","calamity"]
const ENDINGS=["victory","defeat"]
const PLAYER="Music"
var lists:Dictionary
var streams:={}
var opening:={}
var parts:={}
var mood:="none"
var gain:float=MIX.band

class Part:
 var player:=AudioStreamPlayer.new()
 var index:=0
 var weight:=0.
 var position:=0.
 var left:=0
 var gap:=0.
 var done:=false

 func resume(now:int)->float:
  return position if now-left<=MIX.resume_ms else 0.

 func advance(key:String,count:int)->void:
  position=0.
  index=(index+1)%count
  done=key in ENDINGS
  if not done and key not in CONTINUOUS:gap=randf_range(MIX.gap_min,MIX.gap_max)

static func install(game:Node)->void:
 if game.has_node(PLAYER):return
 var music:=preload("res://world/music.gd").new()
 music.name=PLAYER
 game.add_child(music)

func _ready()->void:
 var folder:=ProjectSettings.globalize_path("res://data/music/")
 lists=JSON.parse_string(FileAccess.get_file_as_string(folder+"playlist.json"))
 for key in lists:
  if lists[key].is_empty():continue
  var part:=Part.new()
  parts[key]=part
  part.player.bus=PLAYER
  part.player.finished.connect(ended.bind(key))
  add_child(part.player)
  for track in lists[key]:
   if not opening.has(track):open_track(track,folder+track+".ogg")

# Vorbis keeps the compressed packets. Only the mixer decodes samples as they play.
func open_track(track:String,path:String)->void:
 var box:=[null]
 var job:=WorkerThreadPool.add_task(func():box[0]=AudioStreamOggVorbis.load_from_file(path))
 opening[track]={"job":job,"box":box}

func collect()->void:
 for track in opening.keys():
  var pending:Dictionary=opening[track]
  if not WorkerThreadPool.is_task_completed(pending.job):continue
  WorkerThreadPool.wait_for_task_completion(pending.job)
  if pending.box[0]:streams[track]=pending.box[0]
  else:push_error("Cannot open music track "+track)
  opening.erase(track)

func _exit_tree()->void:
 for pending in opening.values():WorkerThreadPool.wait_for_task_completion(pending.job)

static func field(state:Dictionary,scape)->String:
 if state.status!=0:return "victory" if state.status==1 else "defeat"
 # Fog hides actors from the camera, but the chapter counts every living calamity.
 if state.chapter.get("active",0)>0:return "calamity"
 for actor in state.war.actors:
  if actor.hp>0:return "calamity"
 # The old battle trigger only sees calamities. Keep the threat verdict while fighting is audible.
 if scape.mood=="tense" and state.step*.05-scape.clash<scape.book.mix.clash:return "battle"
 return scape.mood

func _process(delta:float)->void:
 var game=get_parent()
 var speech:=false
 var next:="none"
 var muted:bool=not game.Prefs.of("sound")
 if game.mode=="menu":next="menu"
 elif game.mode=="battle":
  var scape=game.world.scape
  muted=muted or game.world.muted
  speech=scape.mouth.playing
  if scape.step>=0:next=field(game.s,scape)
 mix(next,delta,Time.get_ticks_msec(),speech,muted)

func mix(next:String,delta:float,now:int,speech:bool,muted:bool)->void:
 if not opening.is_empty():collect()
 if next!=mood:
  if parts.has(mood):parts[mood].left=now
  mood=next
  if mood in ENDINGS and parts.has(mood):parts[mood].done=false
 gain=move_toward(gain,MIX.speech if speech else MIX.band,delta/MIX.duck*(MIX.band-MIX.speech))
 for key in parts:
  var part:Part=parts[key]
  if key==mood:
   part.gap=maxf(0.,part.gap-delta)
   if not part.player.playing and not part.done and part.gap==0. and not muted:begin(key,part,now)
  elif not part.player.playing:continue
  var goal:=1. if key==mood and part.player.playing else 0.
  part.weight=move_toward(part.weight,goal,delta/MIX.fade)
  part.player.volume_linear=0. if muted else gain*part.weight
  if goal==0. and part.weight==0. and part.player.playing:
   if key not in ENDINGS:part.position=part.player.get_playback_position()
   part.player.stop()

func begin(key:String,part:Part,now:int)->void:
 var track:String=lists[key][part.index]
 if not streams.has(track):return
 part.player.stream=streams[track]
 part.player.volume_linear=gain*part.weight
 part.player.play(part.resume(now))

func ended(key:String)->void:
 var part:Part=parts[key]
 part.advance(key,lists[key].size())
 if key!=mood or key not in CONTINUOUS:part.weight=0.
