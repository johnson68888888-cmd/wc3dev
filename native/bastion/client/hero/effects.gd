# Age and seed are sufficient to redraw a cast after a rewind. Local weather never advances on wall time.
extends "res://wild/effects.gd"
var leader:=Vector3.ZERO
var live_hero:=false
var dormant:=true
const Rites=preload("res://hero/rites.gd")
var rites:=Rites.new()
var quiver:=preload("res://hero/watcher/quiver.gd").new()
# Whether an effect began at the side of the player's own hero, and so goes with that hero.
var mine:={}

func prepare(host)->void:
 super.prepare(host)
 add_child(rites)
 rites.prepare(host)
 rites.cold.gate.fit(dragon)

func wall(e:Dictionary,p:Vector3,t:float,life:float)->void:
 if t>=life:return
 var rule=defs.wall
 var plate=rule[e.key]
 var fall:float=rule.fall
 var out:=smoothstep(life-rule.burst,life,t)
 var warm:=1.-smoothstep(.31,.91,t)
 var tall:float=plate.tall
 var n:int=plate.n
 for i in n:
  var angle:float=TAU*i/n+.15
  var a:=Vector3(sin(angle),0.,cos(angle))
  var f:=smoothstep(.0,fall,t)
  var pos:Vector3=p+a*(plate.out+rule.fling*out)
  pos.y=floor_at(pos)+tall*.45+rule.drop*(1.-f)-out*out*tall
  var b:=Basis(Vector3.UP,angle)*Basis(Vector3.RIGHT,out*.72)
  emit("plate",pos,b.scaled_local(Vector3(tall,tall,tall)),Color(warm,1,0,0))
 if t>=defs.shield.land:
  var age:float=t-defs.shield.land
  rites.slam(p,plate.out,age,e.key=="unbowed",int(e.id))

func present(state:Dictionary,back:float)->void:
 var shooting:=quiver.look(world,state)
 if not shooting and state.effects.is_empty() and state.ancients.is_empty() and state.dragon.until<=state.step and dormant:return
 begin()
 rites.begin()
 dormant=not shooting and state.effects.is_empty() and state.ancients.is_empty() and state.dragon.until<=state.step
 if dormant:
  mine.clear()
  finish()
  rites.finish()
  return
 live_hero=state.leader!=null and state.leader.id>0
 if live_hero:
  leader=ground([state.leader.x,state.leader.z]).lerp(ground(state.leader.prev),back)
 if shooting:quiver.draw(rites,back)
 dragon_view(state,back)
 rites.cold.gate.lead(self,state.dragon,(state.step-back-state.dragon.born)*.05)
 wild_aura(state,back)
 for e in state.effects:
  var t:float=maxf(.0,state.step-e.start-back)*.05
  var life:float=e.life*.05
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
    var src:=p+Vector3.UP*r*.73
    var dst:=q+Vector3.UP
    var k:=clampf(t/life,0.,1.)
    var point:=src.lerp(dst,k)+Vector3.UP*sin(k*PI)
    stream(point.lerp(src,minf(1.,.13/maxf(.01,k))),point,.14,0,t,life)
    lamp(point,LIGHT_ICE,2.,.72)
   "rockfall":
    stamp(p,r,2,t,life)
    veil(p,r*.96,2.,1,t,life,id,true)
    rubble(p,r,t,32,id)
    for j in 14:
     var v:=randoms[(id+j)%randoms.size()]
     var f:=minf(t/(.28+.22*v.w),1.)
     var stone:=p+Vector3(v.x,0.,v.y)*r*(.18+.71*v.z)
     var size:=(.52+v.w*.61)*smoothstep(0.,.55,life-t)
     stone.y=floor_at(stone)+8.*(1.-f*f)+size*.23
     emit("basalt",stone,Basis(Vector3.RIGHT,v.x*TAU+f*4.).scaled(Vector3.ONE*size),Color(0.,0.,0.,0.))
   "fault":
    stamp(p,r,2,t,life)
    rubble(p,r,t,21,id,.25)
   "rime":
    stamp(p,r,0,t,life)
    veil(p,r,1.2,4,t,life,id)
   "recall","passage":
    for j in 2:
     var m:=p if not j else q
     veil(m,r*(1.-.61*t if not j else .62+.4*t),5.*(life-t)+.8,4,t,life,id+j)
     lamp(m,LIGHT_ICE,r*1.7,2.44*exp(-4.*t))
   "drink","haste":
    var flame:bool=e.key=="haste"
    veil(q,r*(.65+t if flame else 1.-.84*t),1.95 if flame else 1.03,6 if flame else 8,t,life,id,true)
    lamp(q,Color("#ff4e27") if flame else Color("#c74158"),2.,1.7*exp(-3.*t))
   "acid":
    stamp(q,r,6,t,life)
    veil(q,r,.8,9,t,.47,id)
    lamp(q,Color("#aedd40"),r*1.75,1.22*exp(-8.*t))
   "promotion":
    for i in 3:veil(q,r*.46,1.35+i*.38,6,t,life,id+i)
   "lordStrike":
    var color:=LIGHT_FIRE if int(r) in [2,3,4] else LIGHT_ICE
    var size:=1.45 if r<3 else 2.
    rubble(q,size,t,15,id,.3)
    lamp(q,color,size*1.42,2.1*exp(-5.*t))
    veil(q,size,1.8,2 if r>1 else 4,t,life,id)
    stamp(q,size,2 if r>1 else 0,t,life)
   "bulwark","unbowed":wall(e,leader if mine[id] else p,t,life)
 finish()
 rites.finish()
