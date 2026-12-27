# Age and seed are sufficient to redraw a cast after a rewind. Local weather never advances on wall time.
extends "res://hero/pool.gd"
var leader:=Vector3.ZERO
var live_hero:=false
var dormant:=true

func rubble(p:Vector3,r:float,t:float,n:int,seed:int,heat:=0.)->void:
 if t>1.46:return
 for i in n:
  var v:=randoms[(seed+i)%randoms.size()]
  var a:=Vector3(v.x,0,v.y)
  var span:=.31+v.z*.63
  var f:=clampf(t/span,0.,1.)
  var size:float=(.085+pow(v.w,4.)*.46)*smoothstep(0.,.44,1.46-t)*minf(1.5,.51+r*.085)
  if size<.015:continue
  var pos:=p+a*r*(.12+.8*v.w)*(.3+.76*pow(f,.75))
  pos.y=floor_at(pos)+4.*f*(1.-f)*span*span*1.33+size*.16
  var axis:=Basis(Vector3.UP,v.w*TAU)*Basis(Vector3.RIGHT,roundf(1.+v.z*2.)*PI*f)
  emit("basalt" if v.w>.8 else "schist",pos,axis.scaled_local(Vector3(size,size*.85,size)),Color(heat*(1.-f),0,0,0))

func ice(p:Vector3,r:float,t:float,life:float,seed:int,amp:=1.)->void:
 stamp(p,r,0,t,life+1.66)
 veil(p,r,1.1,3,t,1.16,seed,true)
 veil(p,r,3.,4,t,life+1.08,seed)
 if t>life+.37:return
 lamp(p,LIGHT_ICE,r*1.4,3.6*exp(-3.9*t))
 var n:=clampi(roundi(r*6.8),8,45)
 for j in n:
  var v:=randoms[(seed+j)%randoms.size()]
  var d:=sqrt(v.w)*.84
  var f:float=smoothstep(.13*d,.21+.17*d,t)*(1.-smoothstep(life*.33+v.w*.38,life+.37,t))
  if f<.005:continue
  var h:float=(.28+pow(v.z,3.)*2.09)*minf(1.58,.55+r*.18)*amp
  var a:=Vector3(v.x,0,v.y)
  var pos:=p+a*r*d
  pos.y=floor_at(pos)+h*(.64*f-.31)
  var axis:=Basis(Vector3.UP,atan2(v.x,v.y))*Basis(Vector3.RIGHT,(.11+v.z*.55)*d)
  var scale:=Vector3(.23+h*.35,h,.21+h*.38)*(.58+.42*f)
  emit("iceSpire",pos,axis.scaled_local(scale),Color(1.-t/life,amp,0,0))

func wall(e:Dictionary,p:Vector3,t:float,life:float)->void:
 if not live_hero or t>=life:return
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
  var pos:Vector3=leader+a*(plate.out+rule.fling*out)
  pos.y=floor_at(pos)+tall*.45+rule.drop*(1.-f)-out*out*tall
  var b:=Basis(Vector3.UP,angle)*Basis(Vector3.RIGHT,out*.72)
  emit("plate",pos,b.scaled_local(Vector3(tall,tall,tall)),Color(warm,1,0,0))
 if t>=defs.shield.land:
  var age:float=t-defs.shield.land
  stamp(p,plate.out*1.51,2,age,1.12)
  rubble(p,plate.out*1.32,age,26,int(e.id),.32)
  lamp(leader,LIGHT_SUN,plate.out*2.,3.2*warm)

func charge(e:Dictionary,p:Vector3,q:Vector3,t:float,life:float)->void:
 var key:int=e.radius
 var id:int=e.id
 var ratio:=clampf(t/life,0.,1.)
 var tint:=LIGHT_ICE if key>=10 else LIGHT_SUN
 var at:=q if key in [1,15] else p
 var radius:=1.
 if key in [1,4,5,9,14,15,19]:
  var spell:Dictionary=defs.spells[key]
  var idx:=maxi(0,int(world.current.leader.learned[key%5])-1)
  radius=spell.ranks[idx].r
  stamp(at,radius,4,t,life*1.62,ratio*.9)
  veil(at,radius,1.,3 if key>=15 else 5,t,life*1.55,id)
 lamp(p,tint,3.1,ratio*3.)
 if key==1:
  var from:=q+Vector3(-.78,1.,-.47)*(1.-ratio)*8.
  stream(from+Vector3(-.78,1.,-.47)*3.,from,.57,1,t,life*1.3)
 else:veil(p,1.35,2.7,4 if key>=10 else 6,t,life*1.58,id,true)

func cyclone(t:float,life:float,r:float,id:int)->void:
 if not live_hero or t>=life:return
 for j in 7:
  var f:=fposmod(t*1.6+.622*j,1.)
  var h:=.23+1.41*f
  var phase:=t*10.+j*2.4
  arc(leader+Vector3.UP*h,r*(.52+.49*f),5 if j%3 else 3,t,life+1.55,phase)
 veil(leader,r,2.1,7,t,life,id,true)
 lamp(leader,LIGHT_FIRE,r,1.92+.75*sin(t*18.))

func present(state:Dictionary,back:float)->void:
 if state.cues.is_empty() and state.dragon.until<=state.step and dormant:return
 begin()
 dormant=state.cues.is_empty() and state.dragon.until<=state.step
 if dormant:
  finish()
  return
 live_hero=state.leader!=null and state.leader.id>0
 if live_hero:
  leader=ground([state.leader.x,state.leader.z]).lerp(ground(state.leader.prev),back)
 dragon_view(state,back)
 for e in state.cues:
  var t:float=maxf(.0,state.step-e.start-back)*.05
  var life:float=e.life*.05
  var q:=ground(e.q)
  var p:=ground(e.p)
  var r:float=e.radius
  var id:int=e.id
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
   "chain":
    var prev:=p+Vector3.UP*.94
    for j in 8:
     var v:=randoms[(j+id*7)%randoms.size()]
     var next:Vector3=p.lerp(q,float(j+1)*.125)+Vector3.UP*.94
     if j<7:next+=Vector3(v.x,.84-v.z*1.52,v.y)*.21
     stream(prev,next,.18,0,t,life)
     if j==2 or j==5:stream(prev,next+Vector3(v.x,-v.z,v.y)*.48,.072,0,t,life)
     prev=next
    lamp(q,LIGHT_ICE,2.1,3.5*exp(-11.*t))
   "fault":
    stamp(p,r,2,t,life)
    rubble(p,r,t,21,id,.25)
   "rime":
    stamp(p,r,0,t,life)
    veil(p,r,1.2,4,t,life,id)
   "mirror":
    for j in 2:arc(q+Vector3.UP*(.4+.5*j),r,3,t,life,j*PI+id)
   "burst":
    veil(p,r,1.44,5,t,life,id,true)
    stamp(p,r*.8,4,t,life)
   "bloodFront","snowFront","ironFront":
    var k:int={"bloodFront":2,"snowFront":3,"ironFront":1}[e.key]
    var a:Dictionary=world.rules.stores.awakening[k]
    var sweep:float=minf(r+t*a.speed,a.r)
    if k==2:
     arc(p+Vector3.UP*.38,sweep,5,t,life,p.direction_to(q).signed_angle_to(Vector3.BACK,Vector3.UP)-1.-t*5.5)
    else:
     for j in 3:arc(p,sweep,3 if k==3 else 4,t,life,j*2.094-(12. if k==3 else 5.5)*t)
   "forgeHit":
    veil(p,.71,1.5,4 if r==3 else 6,t,life,id)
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
   "focus":charge(e,p,q,t,life)
   "flare":
    var dur:=life+1.85
    stamp(q,r,1,t,dur)
    veil(q,r,1.92,0,t,life+.33,id,true)
    veil(q,r,3.72,1,t,dur,id+11)
    veil(q,r,2.,2,t,life,id+3,true)
    lamp(q,LIGHT_FIRE,r*1.48,(3.49+sin(t*22.)*.48)*(1.-smoothstep(life-.68,life,t)))
   "pierce","dash":
    var arrow:bool=e.key=="pierce"
    var lift:=Vector3.UP*(1.18 if arrow else .88)
    stream(p+lift,q+lift,r*.49,1 if arrow else 2,t,life)
    if not arrow:
     stamp(q,r*1.4,4,t,life+.54)
     veil(q,r,1.1,5,t,.65,id)
     arc(q+lift,r*1.35,5,t,life,float(id))
     veil(q,r,1.25,2,t,life,id,true)
    lamp((p+q)*.5,LIGHT_SUN if arrow else LIGHT_ICE,3.7,4.*(1.-t/life))
   "frostnova","frostwyrm","ghoulBurst","breath":
    ice(q,r,t,life,id,1.13 if e.key=="frostwyrm" else .93)
    if e.key=="breath" and dragon.visible and t<=.78:
     stream(jaw,q+Vector3.UP*.42,1.15,0,t,.78)
     stream(jaw,q+Vector3.UP*.4,.48,0,t,.78)
   "frostTip","frostmourne","claw":
    stamp(q,r,0,t,life)
    veil(q,r,1.85,4,t,life,id)
   "summon","dismiss","raiseghoul":
    stamp(q,r,4,t,life+.63)
    veil(q,r,1.85,4,t,life,id)
    if e.key=="summon":rubble(q,r,t,9,id)
   "stomp","echo","meteor","thorns":
    stamp(q,r,2,t,life+1.26)
    veil(q,r,2.43,5,t,life,id,true)
    veil(q,r,2.22,2,t,life,id+1,true)
    lamp(q,LIGHT_FIRE,r*1.32,5.7*exp(-3.8*t))
    rubble(q,r,t,49,id,.51)
   "bulwark","unbowed":wall(e,p,t,life)
   "bladestorm":cyclone(t,life,r,id)
   "stormEnd":
    for j in 5:arc(q+Vector3.UP*(.25+j*.16),r*(.47+1.51*t),5,t,.65,j*2.28)
    rubble(q,r*1.46,t,33,id)
    veil(q,r*1.38,2.1,2,t,life,id,true)
   "slash","windNova","cleave","bladeWave","windwalk":
    if e.key=="slash":
     stamp(q,r,5,t,life+.61,.84)
     veil(q,r,1.26,2,t,life+.22,id,true)
    else:stamp(q,r,4,t,life+.56,.74)
    veil(q,r,1.44,5,t,life+.47,id)
    if e.key!="slash":arc(q+Vector3.UP*.61,r,4 if e.key=="cleave" else 3,t,life,float(id))
   "dawn","pierceBoom","level","rise","soul":
    stamp(q,r,3,t,life)
    veil(q,r,4.8,8,t,life,id,e.key=="dawn")
    veil(q,r,3.31,6 if e.key!="soul" else 4,t,life,id,true)
    lamp(q,LIGHT_SUN,r*1.22,4.19*exp(-2.67*t))
 finish()
