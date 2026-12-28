# Short clips are bounded at sample boundaries. A separate looping voice follows the spinning hero.
extends Node
const MAP={
 "ghoulBurst":"cast-ghoul-burst","windNova":"cast-wind-break","soul":"cast-deathaura",
 "stormEnd":"cast-wind-down","slash":"blade-pass","bladeWave":"cast-critstrike","pierceBoom":"cast-sun-impact","echo":"cast-aftershock",
 "meteor":"cast-sun-impact","frostTip":"atk-freeze","claw":"atk-ghoul","summon":"atk-jaw"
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
 rotor.unit_size=19.
 rotor.bus="Effects"
 rotor.volume_db=-11.
 rotor.max_distance=135.
 rotor.stream=clip("cast-cyclone",0)
 add_child(rotor)

func clip(key:String,n:int)->AudioStreamWAV:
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
 if key=="cast-cyclone":
  stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
  stream.loop_begin=0
  stream.loop_end=size
 cache[ref]=stream
 return stream

func stop()->void:
 for s in heads:s.stop()
 rotor.stop()
 loop_id=-1
 cooldown.clear()
 pending.clear()

func play_clip(key:String,p:Vector3,level:float,n:int)->void:
 if host.muted:return
 # The horde writes the loudness behind the name.
 var loud:=float(key.get_slice("@",1)) if "@" in key else 1.
 key=key.get_slice("@",0)
 level+=linear_to_db(loud)
 if not atlas.has(key):
  # Voices and footsteps are kept with the soundscape.
  host.scape.cue(key,p,"blow",.38*loud)
  return
 var now:=Time.get_ticks_msec()
 if cooldown.get(key,0)>now:return
 cooldown[key]=now+65
 var s:AudioStreamPlayer3D=heads[seq%heads.size()]
 seq+=1
 s.position=p
 s.volume_db=level
 s.pitch_scale=tempo
 s.stream=clip(key,n)
 s.play()

func sync(state:Dictionary,paused:bool,rate:float)->void:
 var h=state.leader
 var active:=false
 tempo=clampf(rate,.72,1.5)
 for s in heads:
  if s.stream_paused!=paused:s.stream_paused=paused
 for e in state.effects:
  var key:String=e.key
  if key=="bladestorm" and h!=null and h.id!=0 and h.phase[3]>state.step and not host.muted:
   active=true
   rotor.position=Vector3(h.x,1.+host.elevation(Vector2(h.x,h.z)),h.z)
   rotor.pitch_scale=tempo
   if loop_id!=int(e.id):
    rotor.play(fmod((state.step-e.start)*.05,rotor.stream.get_length()))
    loop_id=int(e.id)
 if not paused:
  for e in pending:trigger(e)
  pending.clear()
 if not active and loop_id!=-1:
  rotor.stop()
  loop_id=-1
 rotor.stream_paused=paused
 host.scape.follow(state,paused,tempo)

func trigger(e:Dictionary)->void:
 if host.muted:return
 var key:String=e.key
 var id:String=key if atlas.has(key.get_slice("@",0)) or "@" in key else MAP.get(key,"cast-"+key)
 host.scape.invoke(key)
 if key=="focus":id=host.rules.champion.spells[int(e.radius)].draw
 if key=="vow":id="cast-awake-"+["sun","forge","moon","rift"][int(e.radius)]
 var q:=Vector2(e.p[0],e.p[1])
 var level:float=-14. if key in ["slash","claw","summon"] else -7.
 play_clip(id,Vector3(q.x,1.+host.elevation(q),q.y),level,e.id)
