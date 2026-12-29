# 荆冠鹿王: blood, thorn and rot, never fire. His heart drinks the soil he stands on; it dies, bleeds and puts out thorns
# that wither once he has gone. Every blow of his is answered out of the ground.
extends RefCounted
const Kit=preload("res://wild/kit.gd")
const Hero=Kit.Hero
const Ground=Kit.Ground
const Cage=preload("res://wild/cage.gd")
const UP=Vector3.UP
const RED=Color("#ff2a30")
const ROT=Color(.1,.035,.036,.42)
const BREATH=Color(.16,.12,.12,.045)
const EARTH=Color(.12,.085,.06,.42)
## Beats of the heart in a second, and where in each it strikes.
const PULSE=.87
const BEAT=.26
## Seconds a bead hangs and is drawn, and between two breaths of the haze.
const HANGS=3.1
const DRIFT=2.5
const HAZE=Color(.1,.008,.011,.2)

static func beat(now:float)->float:
 var u:=fposmod(now*PULSE,1.)
 return .48+.4*exp(-pow((u-.26)/.061,2.))+.24*exp(-pow((u-.45)/.055,2.))

## One thorn. `up` 0..1 is how far it is out, `dry` 0..1 how far withered, `lean` radians towards `way`.
static func thorn(b,host,piece:String,at:Vector3,yaw:float,lean:float,size:Vector3,up:float,dry:float,wet:float,salt:int,now:float)->void:
 if up<.02 or dry>=1.:return
 var p:Vector3=b.on_ground(at)
 p.y+=size.y*(up-1.-.25*dry)*.98
 var axis:=Basis(UP,yaw)*Basis(Vector3.RIGHT,lean)
 host.emit("stag-thorn-"+piece,p,axis.scaled_local(size),Color(wet,dry,salt%97,fposmod(now,600.)))

## Out of the soil with a jolt, a little too far, then still.
static func drive(t:float,rise:float)->float:
 if t<=0.:return 0.
 var u:=minf(t/rise,1.)
 return 1.-pow(1.-u,3.)+.12*sin(u*PI)

## `points`: four tips of the antlers, the heart.
static func stand(b,host,a:Dictionary,points:PackedVector3Array,p:Vector3,axes:Basis,way:Vector3,now:float)->void:
 var id:int=a.id
 var k:=1. if a.active else .5
 var casting:=1. if a.slot>=0 else 0.
 var m:=Kit.walk(b,id,p,way,b.world.rules.wild.thirst.radius,1.7,now)
 thicket(b,m,k,now)
 var throb:=beat(now)
 if points.size()<5:return
 var heart:=points[4]
 thirst(b,m,p,heart,k,now)
 antlers(b,m,points,casting,k,now,id)
 Kit.put(b,"halo",heart,Vector3.ONE*.62,Color((throb+.6*casting)*k,0.,0.,0.),Color(1.5,.05,.02,1.))
 var ahead:=axes.x.normalized()
 if not b.distant:
  # A long breath every few seconds, fouled with rot, and vapour that slides off his flanks.
  var nose:Vector3=p+axes*Vector3(.35,.66,0.)

  var u:=fposmod(now*.31,1.)/.6
  if u<1.:
   for i in 5:
    var t:=u*1.95-.13*i
    if t>0.:Hero.blast(b,nose+ahead*(.15+1.25*sqrt(t))-UP*(.35*t+.05*i)+axes.z.normalized()*(.16*(i%3-1)*(1.+t)),.22+.62*sqrt(t),0.,t,1.9,id+i*7+floori(now*.31)*5,BREATH)
  Kit.fume(b,p+UP*2.9-ahead*1.1,1.1,-1.5,4.,2,now,id+9,Color(ROT,.2),way)
 host.lamp(heart-ahead*.1-UP*1.2,RED,5.,(.5+.9*throb+1.2*casting)*k)
 host.lamp((points[0]+points[1])*.5-UP*.6,RED,3.4,(.22+.25*throb+.35*casting)*k)

## Every beat drinks one round of beads. The next rounds hang in the air behind it already, over their own ground.
static func thirst(b,m:Dictionary,p:Vector3,heart:Vector3,k:float,now:float)->void:
 var rounds:Dictionary=m.get_or_add("rounds",{})
 var first:=maxi(0,floori(now*PULSE-BEAT))
 for n in rounds.keys():
  if n<first or n>first+5:rounds.erase(n)
 for n in range(first,first+5):
  var left:=(n+BEAT)/PULSE-now
  if left>HANGS:break
  var from:Vector3=rounds.get_or_add(n,p)
  var way:=heart-from
  Kit.put(b,"bead",from,Vector3.ONE,Color(left,n%997,fposmod(now,600.),k),Color(way.x,way.y,way.z,1.))
 # A low red haze over the soaked ground that creeps towards him.
 if b.distant:return
 var last:=floori(now/DRIFT)
 for n in [last-1,last]:
  for i in 9:
   var v:=Kit.dice(b,n*71+i*5)
   var w:=Kit.dice(b,n*53+i*3+17)
   var life:=DRIFT*(1.4+.6*v.w)
   var t:float=now-n*DRIFT
   var u:=t/life
   if u<=0. or u>=1.:continue
   var turn:=TAU*(i+v.z)/9.
   var at:=p+Vector3(sin(turn),0.,cos(turn))*5.6*sqrt(.06+.94*w.z)
   at=b.on_ground(at.lerp(Vector3(heart.x,at.y,heart.z),.3*u*u))
   var c:=HAZE
   c.a*=smoothstep(0.,.2,u)*k
   Hero.blast(b,at,1.1+.8*w.w+.5*u,0.,t+.05,life+.1,n*71+i,c,.55)

## Blood gathers on the tips, swells and falls in single long drops, faster while he casts; each tip steams rot.
static func antlers(b,m:Dictionary,points:PackedVector3Array,casting:float,k:float,now:float,id:int)->void:
 var drops:Array=m.get_or_add("drops",[])
 while not drops.is_empty() and (now-drops[0][0]>2.6 or now<drops[0][0]):drops.pop_front()
 var every:=.42 if casting>0. else 1.7
 for i in 4:
  var at:=now/every+i*.37
  var full:=fposmod(at,1.)
  var tip:=points[i]
  Kit.put(b,"gob",tip-UP*(.05+.05*full),Vector3.ONE,Color((.05+.07*full)*k,1.,0.,0.),Color(0.,0.,0.,0.))
  var key:=floori(at)*4+i
  if m.get("drip%d"%i,key)!=key:drops.append([now-full*every,tip])
  m["drip%d"%i]=key
  if not b.distant:
   var u:=fposmod(now*.35+i*.29,1.)
   var c:=ROT
   c.a=.3*smoothstep(0.,.2,u)*k
   Hero.blast(b,tip+Vector3(.15*sin(now+i),.1+.8*u,0.),.14+.34*u,0.,u*2.86+.05,3.,id+i*7+floori(now*.35+i*.29)*5,c)
 for d in drops:
  var age:float=now-d[0]
  var floor_:float=b.floor_at(d[1])+.03
  var y:float=d[1].y-.1-4.9*age*age
  var lies:=clampf((age-sqrt(maxf(0.,d[1].y-floor_)/4.9))/1.6,0.,1.)
  var form:=Color(.075,1.+minf(2.2,age*5.),0.,0.) if y>floor_ else Color(.13,1.,lies,0.)
  Kit.put(b,"gob",Vector3(d[1].x,maxf(y,floor_),d[1].z),Vector3.ONE,form,Color(0.,0.,0.,0.))

## Blood lies round his hooves and dries behind him. Nothing grows out of it until he strikes.
static func thicket(b,m:Dictionary,k:float,now:float)->void:
 var throb:=beat(now)
 var spots:Dictionary=m.spots
 Kit.put(b,"thirst",b.on_ground(m.p),Vector3(18.,1.,18.),Color(k,fposmod(now,600.),.35+throb,0.))
 for key in spots:
  var row:Array=spots[key]
  var v:=Kit.dice(b,key.x*13+key.y*41)
  var there:=Kit.alive(row,now)
  var gone:float=smoothstep(.1,1.9,now-row[2])
  Kit.mark(key,2,(.62+.3*v.z+.12*throb)*(1.-gone),there*(1.-.35*row[3]*row[3]))

static func leave(b,m:Dictionary,now:float)->void:thicket(b,m,1.,now)

## Dark drops thrown up out of a wound in the soil.
static func gush(b,p:Vector3,r:float,h:float,t:float,seed:int)->void:
 if t>0. and t<2.2:Kit.drift(b,Kit.BURST,p+UP*.15,r,h,1.,t,seed,Vector3.ZERO,Kit.BLOOD)

## 荆棘血潮. `t` counts from the stamp.
static func tide(b,host,p:Vector3,axis:Basis,d:Dictionary,t:float,id:int,now:float)->void:
 var n:int=d.rows
 var long:float=d.far-d.near
 var over:float=d.wave+d.hold+1.05
 var from:Vector3=p+axis.z*d.near
 b.tint=Color(Kit.BLOOD,fposmod(now,600.),d.warn,.24)
 b.emit("rent",from+axis.z*long*.5,axis.scaled_local(Vector3(d.half,1.,long*.5)),Color(t,d.wave,over,id%89))
 b.tint=Color.WHITE
 Ground.borrow(b)
 var u0:=clampf(1.+t/d.warn,0.,1.)
 for i in n*2:
  var v:=Kit.dice(b,id+i*5)
  var u:=(i+.2+.6*v.z)/(n*2.)
  var own:float=t-u*d.wave
  var side:=1. if i%2==0 else -1.
  var mid:Vector3=b.on_ground(from+axis.z*u*long+axis.x*side*d.half*(.25+.3*v.w))
  var dry:float=smoothstep(d.hold,d.hold+1.,own)
  # Blood wells up first where it is going to break.
  Kit.soak(b,mid,1.+.55*v.w,.35+.5*u0,smoothstep(u-.1,u+.25,u0)*(1.-smoothstep(over-.5,over,t)),now,id+i)
  var bite:bool=u*long>long-d.bite.long
  var high:float=(1.45+1.35*v.z)*(1.35 if bite else 1.)
  if own<0.:
   var peep:=.16*smoothstep(u*.5+.2,u*.5+.65,u0)
   thorn(b,host,"spire",mid,axis.get_euler().y+side*1.2,.3,Vector3(1.1,high,1.1),peep,0.,.6,id+i,now)
   continue
  var up:=drive(own,.13)
  var yaw:=atan2(axis.x.x*side,axis.x.z*side)
  # They stand open like a rib cage and snap shut over the lane at its end.
  var shut:float=smoothstep(.04,d.bite.snap,own)
  var wet:=.35+.9*exp(-3.*own)
  thorn(b,host,"arch" if bite else "spire",mid+axis.x*side*d.half*.55,yaw+(.5*(v.w-.5)),lerpf(.55,-.35,shut) if bite else .28+.3*v.w,Vector3(1.7,high,1.7),up,dry,wet,id+i,now)
  thorn(b,host,"spire",mid+axis.x*side*.2+axis.z*(v.x*.5),yaw+2.*v.x,.2+.35*v.z,Vector3(1.3,high*(.45+.35*v.w),1.3),drive(own-.03,.12),dry,wet,id+i+50,now)
  if i%2==0:thorn(b,host,"creeper",mid,yaw+v.x,0.,Vector3(2.1,1.3+.5*v.w,1.6),drive(own-.05,.2),dry,wet*.8,id+i+20,now)
  for j in 2:
   var x:=Kit.dice(b,id+i*9+j*3)
   var way:=(axis.x*side+axis.z*x.x*.6).normalized()
   Ground.lift(b,b.on_ground(mid+axis.x*side*d.half*(.1+.45*x.z)+axis.z*x.y*.6),Vector2(way.x,way.z),Vector2(.62,.5)*(.7+.7*x.w),.2,(.5+.4*x.z)*Ground.swing(own-.02*j,d.hold*.8,.7),0.,id+i*7+j,0.)
  b.tint=Color.WHITE
  gush(b,mid,1.1,1.5 if bite else 1.,own,id+i*3)
  if i%2==0:Hero.blast(b,mid,1.2+.5*v.w,0.,own,.9+.5*v.z,id+i*9,EARTH,.6)
  if i%6==0:host.lamp(mid,RED,4.5,1.8*exp(-3.*own))
 var end:Vector3=b.on_ground(p+axis.z*(d.far-1.2))
 var late:float=t-d.wave
 thorn(b,host,"crown",end,axis.get_euler().y,0.,Vector3(d.crown,d.crown,d.crown*.6),drive(late,.16),smoothstep(d.hold,d.hold+1.,late),.35+.9*exp(-3.*late),id,now)
 if late>0.:
  Hero.skirt(b,end,.8,2.6,late,1.1,8,1.3,EARTH,id)
  Ground.crumbs(b,end,2.2,late,26,1.1,1.1)
  gush(b,end,2.,2.2,late,id+91)

## 万棘绽放: he sinks round his heart, then boughs of thorn break out all round, take hold of who stands there and shut.
static func bloom(b,host,p:Vector3,d:Dictionary,t:float,id:int,now:float)->void:
 var r:float=d.radius
 var over:float=d.wave+d.hold+1.05
 var u0:=clampf(1.+t/d.warn,0.,1.)
 var gone:=1.-smoothstep(over-.6,over,t)
 var throb:=.5+.5*sin(u0*u0*24.)
 var heat:=.6+.4*u0+.35*throb*u0 if t<0. else 1.35*exp(-t*.9)+.3
 Kit.soak(b,p,r,.35+.65*u0,smoothstep(0.,.55,u0)*gone,now,id,heat*1.5,true)
 if t<0.:
  var heart:=p+UP*3.
  Kit.drift(b,Kit.DRAWN,heart,r*.95,0.,u0*2.,now*1.6,id+1,Vector3.ZERO,Kit.BLOOD)
  Kit.drift(b,Kit.DRAWN,heart,r*.8,0.,u0*2.,now*1.9,id+2,Vector3.ZERO,Kit.BLOOD)
  Hero.motes(b,0,heart,r*.55,r*.55,t+d.warn,d.warn,id,Color(1.5,.06,.08,1.5))
  host.lamp(heart,RED,7.,2.4*u0*(.6+.4*throb))
 else:
  gush(b,p,3.4,2.4,t,id)
  gush(b,p,r*.62,3.2,t-.06,id+7)
  gush(b,p,r*.8,2.6,t-.14,id+8)
  Ground.heave(b,p,r*.95,id*.69,t,60,1.,r/d.wave,d.hold*.8,.7,0.)
  Ground.crumbs(b,p,r*.7,t,50,1.2,1.2)
  Hero.skirt(b,p,r*.3,r*1.1,t-.04,1.3,16,1.9,EARTH,id)
  host.lamp(p,RED,r*1.4,3.6*exp(-2.6*t))
 Cage.shut(b,p,r,t,d,id)
 for i in int(d.clumps)+14:
  var v:=Kit.dice(b,id+i*3)
  var w:=Kit.dice(b,id+i*7+51)
  var share:=lerpf(d.inner/r,.97,sqrt((i+.5)/(d.clumps+14.)))
  var turn:=i*2.4+.4*v.w
  var out:=Vector3(sin(turn),0.,cos(turn))
  var at:=p+out*share*r
  var own:float=t-d.wave*share
  # The petals: hooks that open outwards, the taller the nearer to the rim.
  var high:=1.5+1.9*share*share+.9*w.z
  if own<0.:
   thorn(b,host,"spire",at,turn,.4,Vector3(1.2,high,1.2),.15*smoothstep(.35+.4*share,.75+.25*share,u0),0.,.7,id+i,now)
   continue
  var dry:float=smoothstep(d.hold,d.hold+1.,own)
  var wet:=.35+.95*exp(-3.*own)
  var open:=.2+.42*smoothstep(.05,.35,own)
  thorn(b,host,"arch" if i%3==0 else "spire",at,turn,open+.15*v.x,Vector3(1.75,high,1.75),drive(own,.14),dry,wet,id+i,now)
  thorn(b,host,"spire",at+out.cross(UP)*.42,turn+.9,open+.2*w.w,Vector3(1.3,high*.66,1.3),drive(own-.03,.14),dry,wet,id+i+40,now)
  thorn(b,host,"spire",at-out.cross(UP)*.42,turn-.8,open+.25*v.z,Vector3(1.2,high*.5,1.2),drive(own-.05,.14),dry,wet,id+i+80,now)
  if i%2==0:thorn(b,host,"creeper",at-out*.3,turn+v.x,0.,Vector3(2.2,1.2+.6*w.w,1.7),drive(own-.06,.22),dry,wet*.8,id+i+20,now)
  if i%5==0:gush(b,at,1.4,1.7,own,id+i*3)

## 血角冲撞. `run` metres; he goes the way in `d.dash` seconds.
static func rush(b,host,p:Vector3,axis:Basis,d:Dictionary,run:float,t:float,id:int,now:float)->void:
 var span:float=d.chest+run
 var over:=2.2
 b.tint=Color(Kit.BLOOD,fposmod(now,600.),d.warn,.34)
 b.emit("rent",p+axis.z*span*.5,axis.scaled_local(Vector3(d.half,1.,span*.5)),Color(t,d.dash*span/maxf(run,1.),over,id%89))
 b.tint=Color.WHITE
 var u0:=clampf(1.+t/d.warn,0.,1.)
 var n:=ceili(span/1.1)
 for i in n:
  var v:=Kit.dice(b,id+i*5)
  var u:=(i+.5)/n
  Kit.soak(b,b.on_ground(p+axis.z*span*u+axis.x*v.x*.4),.9+.4*v.w,.3+.5*u0,smoothstep(u-.15,u+.2,u0*1.2)*(1.-smoothstep(over-.6,over,t)),now,id+i)
 if t<0.:
  # He paws the ground and it smokes.
  var foot:Vector3=b.on_ground(p+axis.z*1.6)
  for i in 2:
   var own:=t+.62-.3*i
   Hero.blast(b,foot+axis.x*(.5-i),1.2,0.,own,.7,id+i,EARTH,.6)
   Ground.crumbs(b,foot,1.1,own,8,.7,.4)
  Hero.motes(b,0,p+axis.z*3.+UP*4.4,3.,3.,t+d.warn,d.warn,id,Color(1.5,.06,.08,1.4))
  host.lamp(p+axis.z*2.+UP*2.,RED,5.,1.6*u0)
  return
 Ground.borrow(b)
 for i in 18:
  var v:=Kit.dice(b,id+i*9)
  var u:=(i+.4*v.z)/18.
  var own:float=t-d.dash*u*span/maxf(run,1.)
  if own<=0.:continue
  var side:=1. if i%2==0 else -1.
  var at:Vector3=b.on_ground(p+axis.z*span*u+axis.x*side*(.35+.5*v.w))
  var way:=(axis.x*side+axis.z*.5).normalized()
  # Hooves throw the turf aside, thorns come up in the wound behind them.
  Ground.lift(b,at,Vector2(way.x,way.z),Vector2(.8,.62)*(.75+.6*v.z),.22,(.55+.4*v.w)*Ground.swing(own,.9,.7),maxf(0.,1.3*own*(1.-own/.3)),id+i*7,0.)
  b.tint=Color.WHITE
  thorn(b,host,"spire",at+axis.x*side*.35,atan2(way.x,way.z)+v.x*.5,.45,Vector3(1.1,.9+.8*v.z,1.1),drive(own-.12,.16),smoothstep(.9,1.7,own),.3+.8*exp(-3.*own),id+i,now)
  if i%2==0:Hero.blast(b,at,1.3+.6*v.w,0.,own,1.+.4*v.z,id+i*9,EARTH,.7)
  if i%3==0:gush(b,at,1.2,1.2,own,id+i*3)
 Ground.crumbs(b,p+axis.z*span*.5,span*.4,t-.12,30,1.,1.)
 var hit:float=t-d.dash
 var front:Vector3=b.on_ground(p+axis.z*span)
 if hit>0.:
  # The toss: his crown goes up and what it struck goes with it.
  gush(b,front+UP*.8,2.2,3.4,hit,id+61)
  gush(b,front+UP*1.4,1.5,2.6,hit-.05,id+62)
  Hero.skirt(b,front,.5,2.7,hit,1.1,9,1.5,EARTH,id)
  Ground.heave(b,front,2.5,id*.69,hit,16,.8,24.,.7,.6,0.)
 var u:=clampf(t/d.dash,0.,1.)
 host.lamp(p+axis.z*run*u+UP*2.,RED,6.,2.*(1.-smoothstep(d.dash,d.dash+.7,t)))
