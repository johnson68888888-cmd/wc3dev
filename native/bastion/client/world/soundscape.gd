# What the place itself sounds like: fighters by their own bodies, replies, landscape beds and music.
# Everything is read from the picture and the panel. Nothing here reaches the rules.
extends Node
const ACTS=["step","attack","wound","die"]
const CUES=["step","shot","wound","room"]
const REACH=45.
const SLOTS=20
const FADE=1.25
const TERRITORY=["cc","house","saw","barracks"]
# Lines that name woods, high ground or a target nobody checked give way to the sound of their gear.
const SILENT=["star-archer","storm-adept","dwarf-mortar","net-hunter","time-weaver","ivory-priestess","woodland-pikeman",
 "dwarf-gunner","hammer-guard","frost-saint","abyss-empress"]
const ATTACKS={"ranger":"en-ranger-4","sniper":"en-sniper-4","mortar":"en-mortar-4","firebearer":"en-firebearer-3",
 "ivory-priestess":"en-ivory-priestess-4","pyre-magister":"en-pyre-magister-4","frost-saint":"en-frost-saint-4",
 "thunder-arbiter":"en-thunder-arbiter-3","hero":"en-hero-4","dwarf-gunner":"en-dwarf-gunner-4"}
const HOLDS={"ranger":"en-ranger-7","star-archer":"en-star-archer-6"}
var host
var book:Dictionary
var cache:={}
var heads:=[]
var turn:=0
var ready_at:={}
var mouth:=AudioStreamPlayer.new()
var selection:=AudioStreamPlayer.new()
var selected:=0
var speaker:=""
var asked:=""
var beds:={}
var score:={}
var mood:="none"
var tense:=false
var since:=0.
var step:=-1
var sampled:=-1000
var clash:=-1000.
var clash_at:=Vector2.ZERO
var ground:PackedByteArray
var ground_of:=-9
var played:=0

func prepare(world)->void:
 host=world
 book=host.read_json("soundscape")
 # Runtime handles start with the fixed roster, then follow catalog key order, not JSONL line order.
 var by_id:={}
 for u in book.units:by_id[u.uid]=u
 book.units=host.rules.units.map(func(u):return by_id.get(u.uid))
 for id in ["Units","Nature","Music"]:
  if AudioServer.get_bus_index(id)<0:
   AudioServer.add_bus()
   AudioServer.set_bus_name(AudioServer.bus_count-1,id)
 if AudioServer.get_bus_effect_count(0)==0:AudioServer.add_bus_effect(0,AudioEffectHardLimiter.new())
 for i in SLOTS:
  var s:=AudioStreamPlayer3D.new()
  s.bus="Units"
  s.unit_size=46.
  s.max_distance=220.
  s.attenuation_filter_cutoff_hz=18500
  s.panning_strength=1.7
  add_child(s)
  heads.append(s)
 mouth.bus="Units"
 add_child(mouth)
 selection.bus="Units"
 add_child(selection)

func clip(key:String,n:=0,looped:=false)->AudioStreamWAV:
 var entry:Dictionary=book.clips[key]
 var pick:int=n%entry.cuts.size()
 var ref:=key+"/"+str(pick)
 if cache.has(ref):return cache[ref]
 var frame:=int(entry.channels)*2
 var cut:Array=entry.cuts[pick]
 var size:=roundi(cut[1]*book.rate)
 var file:=FileAccess.open(host.folder+entry.file+".pcm",FileAccess.READ)
 file.seek(roundi(cut[0]*book.rate)*frame)
 var stream:=AudioStreamWAV.new()
 stream.format=AudioStreamWAV.FORMAT_16_BITS
 stream.stereo=entry.channels==2
 stream.mix_rate=int(book.rate)
 stream.data=file.get_buffer(size*frame)
 if looped:
  stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
  stream.loop_end=stream.data.size()/frame
 cache[ref]=stream
 return stream

func stop()->void:
 for s in heads:s.stop()
 mouth.stop()
 selection.stop()
 selected=0
 for s in beds.values()+score.values():
  s.stop()
  s.volume_linear=0.
 mood="none"
 tense=false
 since=0.
 step=-1
 clash=-1000.
 ready_at.clear()
 asked=""

# Bodies and buildings carry their own sounds.
func covers(key:String)->bool:
 return key in ["slash","splat","crack","twang"]

func site(b:Dictionary)->String:
 return host.rules.buildings[b.k].uid.trim_prefix("core:")

func cue(key:String,p:Vector3,kind:String,scale:=1.)->void:
 if host.muted or not book.clips.has(key):return
 var now:=Time.get_ticks_msec()
 if ready_at.get(key,0)>now:return
 var mix:Dictionary=book.cues[kind]
 ready_at[key]=now+int(mix.gap)
 var s:AudioStreamPlayer3D=heads[turn%SLOTS]
 # A footfall never cuts off a blow that is still ringing.
 if kind=="step" and s.playing:
  for other in heads:
   if not other.playing:
    s=other
    break
  if s.playing:return
 turn+=1
 played+=1
 s.position=p
 s.volume_linear=mix.vol*scale
 s.pitch_scale=host.voices.tempo*randf_range(1.-mix.jitter,1.+mix.jitter)
 s.stream=clip(key,turn)
 s.play()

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

func bodies()->void:
 var rows:PackedFloat32Array=host.sim.heard(book.units.size(),host.focus,REACH)
 for i in range(0,rows.size(),5):
  var act:=int(rows[i+1])
  var unit=book.units[int(rows[i])]
  if unit==null:continue
  var p:=Vector3(rows[i+2],rows[i+3]+1.,rows[i+4])
  var mix:String=CUES[act]
  if act==1:
   if unit.name in ["walker","runner","fat","bloat","spitter","ram","breaker","witch"]:mix="swarm"
   if unit.attack=="atk-rifle":cue("atk-reload",p,"tick")
  cue(unit[ACTS[act]],p,mix)
  if act==0:
   if not unit.step.begins_with("glide-"):cue("step:"+surface(p),p,"step",.45)
  else:
   clash=step*.05
   clash_at=Vector2(p.x,p.z)

func sky()->int:
 return host.field.atlas.sky if host.field and host.field.atlas!=null else 0

func snowy()->bool:
 return host.field and host.field.atlas!=null and host.field.atlas.cold

func tile(p:Vector2)->int:
 if ground_of!=host.active_land:
  ground_of=host.active_land
  ground=host.sim.landscape() if host.field.atlas!=null else PackedByteArray()
 var c:=Vector2i((p+Vector2.ONE*host.span*.5).floor())
 var i:int=(c.y*host.span+c.x)*4
 return ground[i] if c.x>=0 and c.y>=0 and c.x<host.span and i+3<ground.size() else 0

func surface(p:Vector3)->String:
 if snowy():return "snow"
 if sky()==1:return "wet"
 return "stone" if host.halls and near_hall(Vector2(p.x,p.z)) else "dirt"

func near_hall(p:Vector2)->bool:
 for b in host.current.get("sites",[]):
  if site(b)=="cc" and Vector2(b.x,b.z).distance_squared_to(p)<100.:return true
 return false

# Water carries as far as its nearest cell. Woods add up. Ground nobody has seen stays silent.
func terrain(p:Vector2,reach:float)->Vector2:
 var trees:=0.
 var water:=reach
 var fog:PackedByteArray=host.sim.fog()
 var n:=roundi(sqrt(fog.size()))
 for j in range(-int(reach),int(reach)+1,2):
  for i in range(-int(reach),int(reach)+1,2):
   var d:=Vector2(i,j).length()
   if d>=reach:continue
   var q:=p+Vector2(i,j)
   var kind:=tile(q)
   if kind!=1 and kind!=3:continue
   if n>1:
    var c:=Vector2i(((q/host.span+Vector2.ONE*.5)*n).floor()).clamp(Vector2i.ZERO,Vector2i.ONE*(n-1))
    if fog[c.y*n+c.x]<20:continue
   if kind==3:water=minf(water,d)
   else:trees+=4.*(1.-d*d/(reach*reach))
 return Vector2(minf(1.,trees/book.mix.trees),1.-water/reach)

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
 var level:float=near*rule.perZombie+crowd+(rule.wave if state.foes>0 and state.wave>0 else 0.)+(rule.hero if hero else 0.)
 if not tense and level>=rule.enter and now-since>=rule.holdCalm or tense and level<rule.exit and now-since>=rule.holdTense:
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

func ordered(data:Dictionary)->void:
 match data.op:
  "select","drag","squad","idle":
   if not data.get("store",false):asked="select"
  "move":say("attack" if data.get("kind")=="assault" else "order")
  "attack":say("attack")
  "stop","hold":say("hold")

func say(intent:String)->void:
 if host.current.get("count",0)>0:reply(intent,host.current)

func reply(intent:String,state:Dictionary)->void:
 if host.muted or state.unit==null or book.units[int(state.unit.k)]==null:return
 var key:String=book.units[int(state.unit.k)].name
 # One voice at a time. The same soldier finishes the sentence before starting another.
 if mouth.playing and speaker==key:return
 var line:=choose(key,intent,state.night)
 if not book.clips.has(line):return
 speaker=key
 turn+=1
 played+=1
 mouth.volume_linear=.62
 mouth.stream=clip(line,turn)
 mouth.play()

func choose(key:String,intent:String,night:bool)->String:
 var gear:="unit-%s-%s"%[key,"select" if intent=="select" else "order"]
 var line:="en:%s:%s"%[key,"select" if intent=="select" else "order"]
 var clear:=sky()==0 and not snowy()
 if intent=="hold":return HOLDS.get(key,gear)
 if intent=="attack" and ATTACKS.has(key):return ATTACKS[key]
 if intent!="select":return gear if key in SILENT or not book.clips.has(line) else line
 match key:
  "ranger":return "en-ranger-6"
  "star-archer":return line if clear and night else "en-star-archer-5"
  "thunder-arbiter":return "en-thunder-arbiter-2" if clear else line
  "frost-adept":return "en-frost-adept-1" if snowy() or sky()==2 else line
  "storm-adept":return "en-storm-adept-6" if sky()==1 else line
  "firebearer":return "en-firebearer-1" if clear and not night else line
  "dwarf-gunner":return "en-dwarf-gunner-2" if clear else line
 return line if book.clips.has(line) else gear

func invoke(key:String)->void:
 if host.muted or not book.calls.has(key):return
 var line:String=book.calls[key]
 if not book.clips.has(line):return
 speaker="hero"
 played+=1
 mouth.volume_linear=.95
 mouth.stream=clip(line)
 mouth.play()
