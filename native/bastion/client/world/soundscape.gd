# Mix terrain ambience, music and battle sounds from the current view.
extends "res://world/voices.gd"

func follow(state:Dictionary,paused:bool,_rate:float)->void:
 for s in heads:
  if s.stream_paused!=paused:s.stream_paused=paused
 if selected!=state.selected:
  selected=state.selected
  if not host.muted and selected!=0 and host.works.sites.has(selected):
   var key:="select-"+site(host.works.sites[selected].b)
   if book.clips.has(key):
    selection.volume_linear=book.cues.select.vol
    selection.stream=clip(key)
    selection.play()
 if asked!="" and state.count>0:
  reply(asked,state)
  asked=""
 var now:=Time.get_ticks_msec()
 if state.step!=step:
  step=state.step
  if not paused and not host.muted:bodies()
 if now-sampled>=250:
  sampled=now
  survey(state)
 fade()

func survey(state:Dictionary)->void:
 var mix:Dictionary=book.mix
 var p:Vector2=host.focus
 var homes:=PackedVector2Array()
 var town:=0.
 var fire:=0.
 var dock:=0.
 for b in state.sites:
  var at:=Vector2(b.x,b.z)
  var key:=site(b)
  var near:float=1.-at.distance_to(p)/mix.townReach
  if b.ally and b.progress>=1. and key!="wall" and key!="swall":homes.append(at)
  if near<=0.:continue
  if b.burning:fire+=near
  if b.progress<1.:continue
  if key in TERRITORY:town+=near
  elif key=="dock":dock=maxf(dock,near)
 var threat:Vector2=host.sim.threat(p,mix.hordeReach,homes,book.mood.radius)
 var place:=terrain(p,mix.shore)
 var alarm:bool=threat.x>=mix.alarm or state.step*.05-clash<mix.clash and clash_at.distance_to(p)<mix.townReach
 var night:bool=state.night
 var weather:=sky()
 var wind:float=mix.breeze+(1.-mix.breeze)*(.5+.5*sin(state.step*.011))
 var hushed:bool=weather==1 or weather==2 or snowy() or alarm
 var birds:float=0. if hushed else (mix.fog if weather==3 else 1.)
 town=minf(1.,town/mix.townSize)
 var peace:float=0. if alarm else town*(mix.stormTown if weather==1 or weather==2 else 1.)
 var on:=0. if host.muted else 1.
 var want:={"air-day":0. if night else mix.day*birds,"air-night":mix.night*birds if night else 0.,
  "air-rain":mix.rain if weather==1 else 0.,"air-snow":mix.blizzard if weather==2 else 0.,
  "air-wood":mix.forest*place.x*wind,"air-wind":mix.wind*wind if weather==3 or hushed and weather==0 else 0.,
  "air-town":0. if night else mix.town*peace,"air-watch":mix.watch*peace if night else 0.,
  "air-siege":mix.siege*town if alarm else 0.,"air-water":mix.water*maxf(place.y,dock),
  "air-fire":mix.fire*(1.-exp(-fire)),"air-horde":mix.horde*minf(1.,threat.x/mix.swarm)}
 for key in want:aim(beds,key,want[key]*on,"Nature")
 mood=judge(state,threat.y,minf(1.,threat.x/mix.swarm))
 # Speech stays on top of the band.
 var band:float=(.17 if mouth.playing else .27)*on
 for key in ["calm","dark","tense","battle"]:aim(score,"music:"+key,band if key==mood else 0.,"Music")

func judge(state:Dictionary,near:float,crowd:float)->String:
 if state.status!=0:return "none"
 if not state.war.actors.is_empty():return "battle"
 var rule:Dictionary=book.mood
 var now:float=state.step*.05
 since=minf(since,now)
 var hero:bool=state.leader!=null and state.leader.id!=0 and state.leader.hp<state.leader.stat.hp*rule.heroLow
 var level:float=near*rule.perZombie+crowd+(rule.wave if state.foes>0 and state.wave>0 else 0.)+(rule.hero if hero
  else 0.)
 if not tense and level>=rule.enter and now-since>=rule.holdCalm or tense and level<rule.exit \
  and now-since>=rule.holdTense:
  tense=not tense
  since=now
 return "tense" if tense else ("dark" if state.night else "calm")

func aim(group:Dictionary,key:String,level:float,bus:String)->void:
 if not group.has(key):
  if level<=0.:return
  var s:=AudioStreamPlayer.new()
  s.bus=bus
  s.stream=clip(key,0,true)
  s.volume_linear=0.
  add_child(s)
  group[key]=s
 group[key].set_meta("level",level)

func fade()->void:
 var part:=get_process_delta_time()/FADE
 for s in beds.values()+score.values():
  var goal:float=s.get_meta("level")
  if goal>0. and not s.playing:s.play()
  if s.volume_linear!=goal:s.volume_linear=move_toward(s.volume_linear,goal,part*.5)
  elif goal==0. and s.playing:s.stop()
