# Spatial releases and contacts. Sustained sounds follow the simulation clock and stop with the skill.
extends Node
const Vow=preload("res://hero/vow/vow.gd")
const Ids=preload("res://identity.gd")
const MAP={
 "ghoulBurst":"cast-ghoul-burst","windNova":"cast-wind-break","soul":"cue-soul",
 "stormEnd":"cast-wind-down","slash":"blade-pass","bladeWave":"cast-critstrike","pierceBoom":"cast-sun-impact", \
  "echo":"cast-aftershock",
 "meteor":"cast-ember-hit","frostTip":"atk-freeze","claw":"atk-ghoul","summon":"cast-summon",
 "burst":"cast-poison","dismiss":"cast-blink","chain":"atk-chain","acid":"atk-acid","rise":"cue-revive",
 "siteBolt":"atk-soft","rockfall":"atk-rock","ironFront":"wave-forge","bloodFront":"wave-moon","snowFront":"wave-rift"
}
const MIX={
 "focus":"lift","stomp":"accent","frostnova":"accent","dawn":"power","unbowed":"power",
 "bladestorm":"power","frostwyrm":"power","ghoulBurst":"heavy","windNova":"heavy","soul":"tick",
 "stormEnd":"heavy","slash":"turn","bladeWave":"room","echo":"heavy","meteor":"cinder","claw":"blow",
 "summon":"room","burst":"room","dismiss":"room","chain":"heavy","acid":"wound","rise":"work",
 "siteBolt":"wound","rockfall":"heavy","cleave":"blow","thorns":"room","frostmourne":"room","breath":"heavy",
 "ironFront":"shot","bloodFront":"shot","snowFront":"shot","forgeHit":"turn","vow":"lift",
 "wave-sun":"shot","edge-sun":"turn","atk-evade":"wound","atk-penetrate":"wound","atk-arrow":"wound",
 "atk-freeze":"splash","atk-oilhit":"splash","atk-blast":"splash","cast-blessing":"spell"
}
const HZ=32000
var atlas:Dictionary
var data:PackedByteArray
var casts:PackedByteArray
var calamity:PackedByteArray
var cache:={}
var heads:=[]
var cooldown:={}
var rotor:=AudioStreamPlayer3D.new()
var wind:=AudioStreamPlayer3D.new()
var fire:=AudioStreamPlayer3D.new()
var vows:={}
var learned:Array=[]
var seq:=0
var pending:Array=[]
var loop_id:=-1
var host
var tempo:=1.

func prepare(world)->void:
 host=world
 data=FileAccess.get_file_as_bytes(host.folder+"combat.pcm")
 atlas=host.rules.champion.audio.duplicate()
 atlas.merge(host.rules.war.atlas)
 atlas.merge(host.rules.wild.atlas)
 for i in 22:
  var s:=AudioStreamPlayer3D.new()
  s.unit_size=20.
  s.bus="Effects"
  s.max_distance=180.
  s.attenuation_filter_cutoff_hz=18500
  s.panning_strength=1.7
  s.doppler_tracking=AudioStreamPlayer3D.DOPPLER_TRACKING_DISABLED
  add_child(s)
  heads.append(s)
 for player in [rotor,wind,fire]:
  player.unit_size=19.
  player.bus="Effects"
  player.max_distance=135.
  add_child(player)
 rotor.stream=clip("cast-cyclone",0)
 wind.stream=clip("cast-slipstream",0)
 fire.stream=clip("cast-fire-trail",0)

func clip(key:String,n:int)->AudioStreamWAV:
 if key=="cast-rewind" or not atlas.has(key):return host.scape.clip(key,n)
 var entry:Array=atlas[key]
 var index:int=n%entry.size()
 var ref:String=key+str(index)
 if cache.has(ref):return cache[ref]
 var record:Array=entry[index]
 var start:=roundi(record[0]*HZ)
 var size:=roundi(record[1]*HZ)
 var stream:=AudioStreamWAV.new()
 stream.format=AudioStreamWAV.FORMAT_16_BITS
 stream.mix_rate=HZ
 if key.begins_with("lord:"):
  if casts.is_empty():casts=FileAccess.get_file_as_bytes(host.folder+"casts.pcm")
  stream.data=casts.slice(start*2,(start+size)*2)
 elif key.begins_with("calamity:"):
  if calamity.is_empty():calamity=FileAccess.get_file_as_bytes(host.folder+"calamity.pcm")
  stream.data=calamity.slice(start*2,(start+size)*2)
 else:stream.data=data.slice(start*2,(start+size)*2)
 if key in ["cast-cyclone","cast-slipstream","cast-fire-trail"]:
  stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
  stream.loop_begin=0
  stream.loop_end=size
 cache[ref]=stream
 return stream

func stop()->void:
 for s in heads:s.stop()
 rotor.stop()
 wind.stop()
 fire.stop()
 learned=[]
 vows.clear()
 loop_id=-1
 cooldown.clear()
 pending.clear()

func play_clip(key:String,p:Vector3,kind:String,n:int)->void:
 if host.muted:return
 # A single weapon can play at several strengths in the same move.
 var cue:Dictionary=host.scape.book.cues[kind]
 if kind=="blow":cue=host.scape.book.moves.get(key,cue)
 var loud:=float(key.get_slice("@",1)) if "@" in key else float(cue.vol)
 var jitter:=float(key.get_slice("@",2)) if key.count("@")==2 else float(cue.jitter)
 key=key.get_slice("@",0)
 if not atlas.has(key) and not host.scape.book.clips.has(key):return
 var now:=Time.get_ticks_msec()
 if cooldown.get(key,0)>now:return
 cooldown[key]=now+int(cue.gap)
 var s:AudioStreamPlayer3D=heads[seq%heads.size()]
 seq+=1
 s.position=p
 s.volume_linear=loud
 s.pitch_scale=tempo*randf_range(1.-jitter,1.+jitter)
 s.stream=clip(key,n)
 s.play()

func sync(state:Dictionary,paused:bool,rate:float)->void:
 var h=state.leader
 var active:=false
 var rain=null
 var near:=INF
 tempo=clampf(rate,.72,1.5)
 for s in heads:
  if s.stream_paused!=paused:s.stream_paused=paused
 if not paused:
  for e in pending:trigger(e)
  pending.clear()
 if h!=null and not paused:skills(h)
 var follow:Dictionary=host.scape.book.follow
 for e in state.effects:
  var key:String=e.key
  if key=="vow" and vows.has(e.id) and not paused and state.step-e.start>=roundi(Vow.BLOW*20.):
   play_clip(host.scape.book.weapons[int(e.radius)][1],position_of(e.p),"power",e.id)
   vows.erase(e.id)
  if key=="flare" and state.step<e.start+e.life:
   var d:float=host.focus.distance_squared_to(Vector2(e.q[0],e.q[1]))
   if d<near:
    near=d
    rain=e
  if key=="bladestorm" and h!=null and h.id!=0 and h.phase[3]>state.step and not host.muted:
   active=true
   rotor.volume_linear=follow.air
   rotor.position=Vector3(h.x,1.+host.elevation(Vector2(h.x,h.z)),h.z)
   rotor.pitch_scale=tempo
   if loop_id!=int(e.id):
    rotor.play(fmod((state.step-e.start)*.05,rotor.stream.get_length()))
    loop_id=int(e.id)
 sustain(fire,rain!=null,position_of(rain.q) if rain!=null else Vector3.ZERO,follow.fire,paused)
 var hidden:bool=h!=null and h.id!=0 and h.phase[2]>state.step
 sustain(wind,hidden,Vector3(h.x,1.+host.elevation(Vector2(h.x,h.z)),h.z) if hidden else Vector3.ZERO,follow.stride,
  paused)
 if not active and loop_id!=-1:
  rotor.stop()
  loop_id=-1
 rotor.stream_paused=paused
 host.scape.follow(state,paused,tempo)

func sustain(player:AudioStreamPlayer3D,active:bool,p:Vector3,level:float,paused:bool)->void:
 if not active or host.muted:
  player.stop()
  return
 player.position=p
 player.pitch_scale=tempo
 player.volume_linear=level
 if not player.playing and not paused:player.play()
 player.stream_paused=paused

func skills(h:Dictionary)->void:
 if learned==h.learned:return
 if learned.size()==h.learned.size():
  for i in learned.size():
   if h.learned[i]<=learned[i] or i==4:continue
   var spell:Dictionary=host.rules.champion.spells[Ids.hero_index(h.k)*5+i]
   var p:=position_of([h.x,h.z])
   play_clip("cue-learn",p,"room",0)
   if spell.passive:play_clip("cast-"+spell.key,p,"room",0)
 learned=h.learned

func position_of(at:Array)->Vector3:
 return Vector3(at[0],1.+host.elevation(Vector2(at[0],at[1])),at[1])

func trigger(e:Dictionary)->void:
 if host.muted:return
 var key:String=e.key.trim_prefix("cast:")
 var direct:bool=atlas.has(key) or host.scape.book.clips.has(key) or "@" in key
 var id:String=key if direct else MAP.get(key,"cast-"+key)
 var p:=position_of(e.p)
 if key.begins_with("impact:"):
  var k:=int(key.get_slice(":",1))
  var unit=host.scape.book.units[k]
  if unit!=null:play_clip(unit.impact,p,"wound",e.id)
  return
 if key=="focus":
  var spell:Dictionary=host.rules.champion.spells[int(e.radius)]
  host.scape.invoke(spell.key)
  id=spell.draw
 elif key=="vow":
  id=host.scape.book.weapons[int(e.radius)][0]
  vows[e.id]=true
  play_clip("cue-awake",p,"work",e.id)
 elif key=="forgeHit":id=host.scape.book.weapons[int(e.radius)][3]
 elif key=="dash":play_clip("cast-gale-hit",p,"heavy",e.id)
 play_clip(id,p,MIX.get(key,"blow" if direct else "spell"),e.id)
