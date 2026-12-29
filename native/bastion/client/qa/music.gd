# Exercise the streamed score with the headless audio driver and no campaign or display.
extends SceneTree
const Music=preload("res://world/music.gd")
const Scape=preload("res://world/soundscape.gd")
var failed:=0
var checks:=0

class Session extends Node:
 const Prefs=preload("res://ui/prefs.gd")
 var mode:="menu"
 var s:={"war":{"actors":[]},"chapter":{},"status":0,"night":false,"step":200,"leader":null,"foes":0,"wave":0}
 var world:={"muted":false,"scape":Scape.new()}

func check(ok:bool,label:String)->void:
 checks+=1
 if ok:return
 failed+=1
 push_error(label)

func _initialize()->void:
 run.call_deferred()

func run()->void:
 var game:=Session.new()
 root.add_child(game)
 game.Prefs.ensure_bus("Music")
 Music.install(game)
 Music.install(game)
 var music=game.get_node("Music")
 check(game.get_child_count()==1,"one session score")
 var scape=game.world.scape
 game.add_child(scape)
 scape.add_child(scape.mouth)
 scape.add_child(scape.selection)
 scape.book=JSON.parse_string(FileAccess.get_file_as_string("res://data/soundscape.json"))
 var limit:=Time.get_ticks_msec()+5000
 while not music.opening.is_empty() and Time.get_ticks_msec()<limit:await process_frame
 music.set_process(false)
 for list in music.lists.values():
  for track in list:
   var stream=music.streams.get(track)
   check(stream is AudioStreamOggVorbis and stream.get_length()>0.,"opened "+track)
 check(music.mood=="menu" and music.parts.menu.player.playing,"menu before battle")
 choices(game,music)
 await transitions(music)
 print("MUSIC QA checks=",checks," failures=",failed)
 game.queue_free()
 # The audio thread releases stopped Vorbis playbacks after its next mixes.
 await create_timer(.25).timeout
 quit(1 if failed else 0)

func choices(game,music)->void:
 var scape=game.world.scape
 var state:Dictionary=game.s
 check(scape.judge(state,0.,0.)=="calm","day")
 state.night=true
 check(scape.judge(state,0.,0.)=="dark","night")
 check(scape.judge(state,10.,0.)=="tense","threat")
 scape.mood="tense"
 check(Music.field(state,scape)=="tense","approach")
 scape.clash=state.step*.05
 check(Music.field(state,scape)=="battle" and scape.mood=="tense","combat under threat")
 check(scape.judge(state,0.,0.)=="tense","hold")
 state.step+=500
 check(scape.judge(state,0.,0.)=="dark","release")
 state.war.actors=[{"hp":1}]
 check(scape.judge(state,0.,0.)=="battle","unchanged battle rule")
 game.mode="battle"
 scape.step=state.step
 scape.mood="battle"
 music._process(3.)
 check(music.mood=="calamity","living actor")
 state.war.actors[0].hp=0
 check(Music.field(state,scape)=="battle","fallen actor")
 state.war.actors=[]
 state.chapter.active=1
 check(Music.field(state,scape)=="calamity","awake in fog")
 for status in [1,2]:
  state.status=status
  check(scape.judge(state,0.,0.)=="none","verdict stops combat")
  var key:="victory" if status==1 else "defeat"
  music._process(3.)
  var player:AudioStreamPlayer=music.parts[key].player
  check(music.mood==key and player.playing,key)
  player.stop()
  player.finished.emit()
  music._process(3.)
  check(not player.playing,"one shot "+key)
 game.mode="menu"
 music._process(3.)
 check(music.mood=="menu","back to menu")

func transitions(music)->void:
 var calm=music.parts.calm
 var tense=music.parts.tense
 music.mix("calm",3.,1000,false,false)
 check(calm.player.bus=="Music" and calm.weight==1.,"music bus")
 calm.player.seek(30.)
 await create_timer(.12).timeout
 music.mix("tense",1.5,2000,true,false)
 check(calm.weight==.5 and tense.weight==.5,"half fade")
 check(is_equal_approx(tense.player.volume_linear,Music.MIX.speech*.5),"speech")
 music.mix("tense",1.5,3500,false,false)
 check(not calm.player.playing and calm.position>=29.,"bookmark")
 check(calm.resume(62000)==calm.position and calm.resume(62001)==0.,"minute boundary")
 music.mix("calm",3.,45000,false,false)
 await create_timer(.12).timeout
 check(calm.player.get_playback_position()>=29.,"resume playback")
 music.mix("calm",.1,45100,false,true)
 check(calm.player.volume_linear==0.,"mute")
 music.lists.calm=["calm","menu"]
 calm.player.seek(calm.player.stream.get_length()-.1)
 var deadline:=Time.get_ticks_msec()+2000
 while calm.index==0 and Time.get_ticks_msec()<deadline:await process_frame
 check(not calm.player.playing,"Vorbis end signal")
 check(calm.gap>=5. and calm.gap<=20. and calm.index==1,"quiet interval")
 music.mix("calm",21.,66100,false,false)
 check(calm.player.stream==music.streams.menu,"next piece")
 calm.player.stop()
 calm.player.finished.emit()
 check(calm.index==0,"playlist wrap")
 for key in Music.CONTINUOUS:
  music.mix(key,3.,70000,false,false)
  var player:AudioStreamPlayer=music.parts[key].player
  player.stop()
  player.finished.emit()
  music.mix(key,0.,70000,false,false)
  check(player.playing and music.parts[key].gap==0.,"no gap "+key)
