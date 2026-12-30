# Age and seed are sufficient to redraw a cast after a rewind. Local weather never advances on wall time.
extends "res://wild/effects.gd"
var leader:=Vector3.ZERO
var live_hero:=false
var dormant:=true
var revision:=-1
var last_step:=-1
const STEP=preload("res://hero/socket.gd").STEP
const Rites=preload("res://hero/rites.gd")
const Hurts=preload("res://hero/hurts.gd")
var rites:=Rites.new()
var quiver:=preload("res://hero/watcher/quiver.gd").new()
# Whether an effect began at the side of the player's own hero, and so goes with that hero.
var mine:={}
const Lent=preload("res://deeds/lent.gd")
# Casts of the library that units of this game use. Made ready with the battle, so that none of them comes late.
const CASTS=["glacier","briar","tempest","firestorm","gravity"]
var aura:=preload("res://hero/aura/aura.gd").new()

func prepare(host)->void:
 await super.prepare(host)
 add_child(rites)
 await rites.prepare(host)
 rites.cold.gate.fit(host,dragon)
 for key in CASTS:
  await host.breathe()
  await rites.equip(key)
 add_child(aura)
 await host.breathe(.4)
 await aura.prepare(host,rites.fibre,rites.height_field)
 aura.form.spin=rites.spin
 await host.breathe(.45)

func present(state:Dictionary,back:float)->void:
 var playback:=int(state.replay.revision) if state.has("replay") else -1
 if revision!=playback or state.step<last_step:
  mine.clear()
  rites.spin.wind.clear()
  rites.spin.seen=-1
  rites.guard.reset()
  rites.fracture.centres.clear()
  rites.piercing.anchors.clear()
 revision=playback
 last_step=int(state.step)
 rites.spin.turn(world,back)
 aura.present(state,back)
 var shooting:=quiver.look(world,state)
 var lent:PackedFloat32Array=world.sim.lent(back)
 var quiet:bool=lent.is_empty() and not shooting and state.effects.is_empty() and state.ancients.is_empty()
 quiet=quiet and state.dragon.until<=state.step and not rites.spin.wind.active and not rites.blessing.count
 if quiet and dormant:return
 begin()
 rites.begin()
 dormant=quiet
 if dormant:
  mine.clear()
  finish()
  rites.finish()
  return
 live_hero=state.leader!=null and state.leader.id>0
 if live_hero:
  leader=ground([state.leader.x,state.leader.z]).lerp(ground(state.leader.prev),back)
 rites.blessing.draw(rites,(state.step-back)*STEP)
 rites.spin.wind.draw(rites,state.step-back)
 if shooting:quiver.draw(rites,back)
 dragon_view(state,back)
 rites.cold.gate.lead(self,state.dragon,(state.step-back-state.dragon.born)*.05)
 wild_aura(state,back)
 field_effects(state,back)
 Lent.draw(rites,lent)
 finish()
 rites.finish()

func field_effects(state:Dictionary,back:float)->void:
 for e in state.effects:
  var t:float=(state.step-e.start-back)*STEP
  # A mark replaces focus one simulation step before the interpolated weapon reaches its contact pose.
  if t<0.:
   match e.key:
    "stomp","bulwark","unbowed","pierce":pass
    "echo","pierceBoom":continue
    _:t=0.
  var life:float=e.life*STEP
  var q:=ground(e.q)
  var p:=ground(e.p)
  var r:float=e.radius
  var id:int=e.id
  if e.key in NAMES:
   wild_effect(e,p,q,t)
   continue
  if not mine.has(id):mine[id]=live_hero and p.distance_squared_to(leader)<6.
  if rites.draw(e,p,q,t,life,leader if mine[id] else p):continue
  match e.key:
   "taken","overrun":
    veil(p,1.6,4.,2 if e.key=="taken" else 1,t,life,id)
    lamp(p,LIGHT_SUN if e.key=="taken" else LIGHT_FIRE,5.,1.35*exp(-3.*t))
   "treasure":
    veil(p,1.36,2.5,2,t,life,id,true)
    lamp(p,LIGHT_SUN,4.4,2.45*exp(-5.*t))
   "siteBolt":
    stream(p+Vector3.UP*4.,q+Vector3.UP, .085,1,t,life)
   "sentry":
    sentry_bolt(p,q,r,t,life)
   "rockfall":
    falling_rocks(p,r,t,life,id)
   "fault":Hurts.broken(rites,p,r,t,1.)
   "rime":Hurts.rime(rites,p,r,t)
   "recall","passage":
    for j in 2:
     var m:=p if not j else q
     veil(m,r*(1.-.61*t if not j else .62+.4*t),5.*(life-t)+.8,4,t,life,id+j)
     lamp(m,LIGHT_ICE,r*1.7,2.44*exp(-4.*t))
   "drink","haste":
    var flame:bool=e.key=="haste"
    veil(q,r*(.65+t if flame else 1.-.84*t),1.95 if flame else 1.03,6 if flame else 8,t,life,id,true)
    lamp(q,Color("#ff4e27") if flame else Color("#c74158"),2.,1.7*exp(-3.*t))
   "acid":Hurts.acid(rites,q,r,t)
   "promotion":
    for i in 3:veil(q,r*.46,1.35+i*.38,6,t,life,id+i)
   "lordStrike":Hurts.struck(rites,q,1.45 if r<3 else 2.,t,int(r) in [2,3,4])
   "bulwark","unbowed":rites.iron.wall(rites,e,p,t,life)

func sentry_bolt(p:Vector3,q:Vector3,r:float,t:float,life:float)->void:
 var src:=p+Vector3.UP*r*.73
 var dst:=q+Vector3.UP
 var k:=clampf(t/life,0.,1.)
 var point:=src.lerp(dst,k)+Vector3.UP*sin(k*PI)
 stream(point.lerp(src,minf(1.,.13/maxf(.01,k))),point,.14,0,t,life)
 lamp(point,LIGHT_ICE,2.,.72)

func falling_rocks(p:Vector3,r:float,t:float,life:float,id:int)->void:
 for j in 14:
  var v:=randoms[(id+j)%randoms.size()]
  var f:=minf(t/(.28+.22*v.w),1.)
  var stone:=p+Vector3(v.x,0.,v.y)*r*(.18+.71*v.z)
  var size:=(.52+v.w*.61)*smoothstep(0.,.55,life-t)
  stone.y=floor_at(stone)+8.*(1.-f*f)+size*.23
  emit("basalt",stone,Basis(Vector3.RIGHT,v.x*TAU+f*4.).scaled(Vector3.ONE*size),Color(0.,0.,0.,0.))
 Hurts.broken(rites,p,r,t-.3,.8)
