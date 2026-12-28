# The heavy bodies that are nobody's lord: what lies on them while they stand, and how the ground answers their blows, each
# in his own matter. It reads the same rows the bodies are drawn from and knows nothing of the rules.
extends RefCounted
const Kit=preload("res://wild/kit.gd")
const Stag=preload("res://wild/stag.gd")
const Hero=Kit.Hero
const Rain=Kit.Rain
const Ground=Kit.Ground
const Blade=preload("res://hero/blade/blade.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
const GLOW=Color("#ff7a2a")
const EARTH=Color(.13,.095,.065,.42)
const GRIT=Color(.17,.16,.145,.36)
enum {MOLTEN,STONE,WOOD,CLUB,CLAW}
# Matter, metres ahead at which the blow lands, how wide it breaks the ground.
const KINDS={"colossus":[MOLTEN,2.5,1.45],"stone-warden":[STONE,2.2,1.35],"tomb-oak":[WOOD,2.3,1.3],"ogre":[CLUB,2.1,1.1],
 "hammer-guard":[CLUB,1.55,.72],"bear":[CLAW,1.6,.75],"tusk-boar":[CLAW,1.7,.8],"iron-stag-beetle":[CLAW,2.,.85]}
## The bit of a row's note that says a blow lands in this step (src/view/blend.rs).
const LANDS=8
const LASTS=2.6
const MOST=20
var kinds:={}
var rows:={}
var blows:=[]
var seen:=-1

func knows(world,k:int)->bool:
 if not kinds.has(k):
  kinds[k]=[]
  for part in KINDS:
   if String(world.rules.units[k].key).ends_with(part):kinds[k]=KINDS[part]
 return not kinds[k].is_empty()

## Takes the rows of a kind once in every step, and keeps the blows in them.
func note(world,k:int,buf:PackedFloat32Array)->void:
 var step:int=world.current.step
 if step!=seen:
  # A rewind or another match: nothing that lay there has happened.
  if step<seen:blows.clear()
  rows.clear()
  seen=step
  blows=blows.filter(func(s):return step-s[0]<LASTS*20.)
 rows[k]=buf
 var d:Dictionary=world.rules.units[k]
 for i in range(0,buf.size(),16):
  if not(roundi(buf[i+6]*1e7)&LANDS) or buf[i+12]<20. or buf[i+12]>=40.:continue
  var face:=facing(buf,i,d)
  var q:=Vector2(buf[i+3]+sin(face)*kinds[k][1],buf[i+11]+cos(face)*kinds[k][1])
  if world.focus.distance_squared_to(q)>pow(world.zoom*1.23+8.,2.):continue
  blows.append([step,kinds[k][0],q,kinds[k][2],face,int(absf(q.x)*71.+absf(q.y)*37.)+step*13])
  if blows.size()>MOST:blows.pop_front()

static func facing(buf:PackedFloat32Array,i:int,d:Dictionary)->float:
 var turn:=PI*.5 if String(d.key).ends_with("hammer-guard") else -float(d.yaw)
 return atan2(buf[i+2],buf[i])+turn

func idle()->bool:return rows.is_empty() and blows.is_empty()

func draw(b,host,now:float,back:float)->void:
 var world=host.world
 for k in rows:
  if kinds[k][0]>WOOD:continue
  var buf:PackedFloat32Array=rows[k]
  var d:Dictionary=world.rules.units[k]
  var drawn:=0
  for i in range(0,buf.size(),16):
   var p:=Vector3(buf[i+3]+back*buf[i+13],buf[i+7],buf[i+11]+back*buf[i+14])
   if drawn>=8 or not host.near(p,6.):continue
   drawn+=1
   var pose:=buf[i+12]
   var there:=1.-smoothstep(43.,56.,pose) if pose>=40. and pose<60. else 1.
   if there<.03:continue
   var face:=facing(buf,i,d)
   var ahead:=Vector3(sin(face),0.,cos(face))
   var way:=Vector3(buf[i+13],0.,buf[i+14])*-20.
   var seed:int=k*131+i
   host.aim(p,seed)
   match int(kinds[k][0]):
    MOLTEN:molten(b,host,p,ahead,way,buf[i+5]*d.height,there,seed,now)
    STONE:stone(b,p,way,buf[i+5]*d.height,there,seed,now)
    WOOD:wood(b,host,p,way,buf[i+5]*d.height,there,seed,now)
 for s in blows:
  var t:float=now-s[0]*.05
  var q:Vector3=b.on_ground(Vector3(s[2].x,0.,s[2].y))
  if t<0. or not host.near(q,4.):continue
  host.aim(q,s[5])
  answer(b,host,int(s[1]),q,s[3],Vector3(sin(s[4]),0.,cos(s[4])),t,int(s[5])%9973,now)
 b.tint=Color.WHITE

## A walking furnace: the soil softens under him, his stacks smoke and slag runs off his fists.
static func molten(b,host,p:Vector3,ahead:Vector3,way:Vector3,h:float,k:float,seed:int,now:float)->void:
 var side:=ahead.cross(UP)
 var rest:=1.-smoothstep(.3,1.5,way.length())
 var q:Vector3=b.on_ground(p)
 Kit.soft(b,q,1.35,(.5+.1*sin(now*1.4+seed))*k,.35+.45*rest,now,seed)
 Kit.seam(b,q,2.3,2.4*rest,(.55+.12*sin(now*2.3+seed))*k,rest*k,now,seed)
 for i in 2:
  var s:=1. if i else -1.
  var stack:=p+UP*h*.93+side*s*h*.2-ahead*h*.05
  Kit.vent(b,stack,.17,.62+.12*sin(now*2.+i*2.),.8*k,now,seed+i,way)
  Kit.drift(b,Kit.EMBER,stack,.3,1.7,.8*k,now,seed+i*11,way)
  if not b.distant:Kit.fume(b,stack+UP*.5,.42,1.5,2.7,2,now,seed+i*31,Color(.05,.043,.04,.3),way)
  Kit.drift(b,Kit.DRIP,p+UP*h*.42+side*s*h*.36+ahead*.15,.16,.3,.8*k,now,seed+20+i,way)
 Kit.drift(b,Kit.ASH,p+UP*.3,1.4,3.,.7*k,now,seed+41,way)
 host.lamp(p+UP*h*.55+ahead*.8,GLOW,3.4,(1.1+.2*sin(now*5.3+seed)+.12*sin(now*13.1))*k)

## Old stone settles: now and then a flake comes loose, falls, hops and lies, with a thread of dust behind it.
static func stone(b,p:Vector3,way:Vector3,h:float,k:float,seed:int,now:float)->void:
 for i in 5:
  var life:=2.7+.4*i
  var at:=now/life+i*.37+seed*.11
  var lap:=floori(at)
  var v:=Kit.dice(b,seed+i*7+lap*3)
  var w:=Kit.dice(b,seed*3+i*5+lap)
  var t:=fposmod(at,1.)*life
  var from:=h*(.45+.45*v.w)
  var fall:=sqrt(2.*from/9.8)
  var dir:=Vector3(v.x,0.,v.y).normalized()
  var far:=h*(.24+.12*w.z)
  var size:=(.05+.1*v.z*v.z)*(1.-smoothstep(life-.5,life,t))*k
  if size<.012:continue
  var hop:=clampf((t-fall)/.34,0.,1.)
  var q:=p+dir*(far+.25*minf(t,fall)+.45*hop)-way*minf(t,.6)
  q.y=p.y+from-4.9*t*t if t<fall else b.floor_at(q)+.55*hop*(1.-hop)+size*.3
  Rain.rock(b,q,UP,size,minf(t,fall+.34)*7.,0.,0.,seed+i,true)
  if t<fall and not b.distant:Hero.blast(b,p+dir*far+UP*from*.92,.16+.3*t,0.,t+.04,.8,seed+i+lap*5,GRIT,.9)
  elif t<fall+.7:Hero.blast(b,Vector3(q.x,b.floor_at(q)+.05,q.z),.3,0.,t-fall,.7,seed+i+lap*7,GRIT,.6)

## A tomb with roots: he sheds leaves, and where he stands long enough he takes hold of the ground.
static func wood(b,host,p:Vector3,way:Vector3,h:float,k:float,seed:int,now:float)->void:
 Kit.drift(b,Kit.LEAF,p,1.5,h*1.05,.95*k,now,seed+3,way)
 var m:=Kit.memory(-seed-1,p,now)
 var held:=smoothstep(.4,2.6,now-m.since)*k
 m.last=p
 m.p=p
 m.now=now
 m.fresh=false
 for i in 9:
  var v:=Kit.dice(b,seed+i*13)
  var up:=clampf(held*1.7-.7*v.z,0.,1.)
  var turn:=i*.698+v.w*.6
  var at:=p+Vector3(sin(turn),0.,cos(turn))*(.75+.45*v.z)
  var size:=.55+.4*v.w
  Stag.thorn(b,host,"creeper",at,turn+.5*v.x,.06*sin(now*.9+i*2.),Vector3(size*1.3,size*.62,size*1.3),up,.62,0.,seed+i,now)

static func answer(b,host,kind:int,q:Vector3,r:float,ahead:Vector3,t:float,seed:int,now:float)->void:
 var turn:float=b.salt*.69
 match kind:
  MOLTEN:
   Ground.heave(b,q,r,turn,t,16,.6,30.,.6,.6,.95)
   Kit.seam(b,q,r*1.35,r*1.5*smoothstep(0.,.1,t),1.05*exp(-1.1*t),1.-smoothstep(1.5,2.4,t),now,seed)
   Kit.soft(b,q,r*.8,1.3*exp(-.8*t),smoothstep(0.,.1,t)*(1.-smoothstep(1.6,2.5,t)),now,seed)
   Kit.drift(b,Kit.BURST,q,r*.8,1.25,1.,t+.01,seed)
   Kit.lumps(b,q,r*1.2,.8,t,5,.17,seed,1.2,.7)
   Hero.pyre(b,q,.6,1.15*exp(-1.6*t),smoothstep(0.,.07,t)*(1.-smoothstep(.25,.9,t))*.7,t,seed)
   Hero.blast(b,q,r*.85,.75,t,.45,seed,Color(.08,.06,.046,.45),.95)
   Impact.spray(b,q+UP*.2,r,r*.7,t,Impact.SUN,.55,seed)
   host.lamp(q+UP*.6,GLOW,r*2.6,3.4*exp(-5.*t))
  STONE:
   b.iron.crack(b,q,r,t,1.8,30.,.1,b.salt)
   Ground.heave(b,q,r,turn,t,18,.62,30.,.6,.6,0.)
   Ground.crumbs(b,q,r*.85,t,20,.9,1.2)
   Kit.lumps(b,q,r*1.25,.9,t,7,.2,seed,0.,.8)
   Blade.dust(b,q,r*1.1,t,.95,b.salt,.9,r*.4,.25)
  WOOD:
   Ground.heave(b,q,r,turn,t,14,.55,26.,.6,.6,0.)
   Ground.crumbs(b,q,r*.8,t,14,.8,1.1)
   Blade.dust(b,q,r*1.05,t,1.,b.salt,.8,r*.35,.25)
   # Roots follow the fist into the hole and let go again.
   for i in 7:
    var v:=Kit.dice(b,seed+i*11)
    var a:=i*.9+turn
    var up:=Stag.drive(t-.05-.12*v.z,.2)*(1.-smoothstep(.95,1.6,t-.2*v.w))
    var size:=.55+.45*v.w
    Stag.thorn(b,host,"spire",q+Vector3(sin(a),0.,cos(a))*r*(.25+.5*v.z),a,.45+.4*v.w,Vector3(size,size*1.15,size),up,.55,0.,seed+i,now)
  CLUB:
   b.iron.crack(b,q,r,t,1.3,30.,.06,b.salt)
   Ground.heave(b,q,r,turn,t,12,.5,30.,.45,.55,0.)
   Ground.crumbs(b,q,r*.8,t,12,.8,1.)
   Blade.dust(b,q,r*1.2,t,.85,b.salt,.85,r*.4,.25)
  CLAW:
   # Torn, not struck: clods fly the way the blow goes.
   for i in 3:
    var off:=(i-1)*r*.42
    var side:=ahead.cross(UP)*off
    Blade.scar(b,b.on_ground(q+side-ahead*r*.8),b.on_ground(q+side*.8+ahead*r*.7),.2,t,1.7,0.,seed+i)
   Ground.crumbs(b,q+ahead*r*.3,r*.9,t,10,.85,1.)
   for i in 3:Hero.blast(b,q+ahead*(r*.3*i+1.2*t),r*.6+.5*t,0.,t-.03*i,.75,seed+i*5,EARTH,.75)
