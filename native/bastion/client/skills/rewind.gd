# A blow stops time dead. The clock turns back first, then drags the body home through every echo it left behind.
extends "res://skills/arts.gd"
const Reflections=preload("res://skills/doubles.gd")
const Clock=preload("res://skills/clockwork.gd")
const CYAN_GOLD=Color(.25,1.218,1.965)
# Minute-hand turns of the way back, on top of the notch that winds it up.
const TURNS=4.25
const NOTCH=.42
const POWER=1.9
# Chips leave faster than the clock that holds them, and are drawn in again within this many seconds.
const BLAST=2.7
const GATHER=.09
const ECHOES=6

static func setup(b)->void:
 Reflections.prepare(b)
 Clock.setup(b)
 b.layer("shrapnel",b.parts(247),preload("res://skills/shrapnel.gdshader"),57,2,b.parts(86))
 b.layer("timewarp",b.bands(23,72,4),preload("res://skills/timewarp.gdshader"),76,3,b.bands(9,31,2))
 volume(b)

static func volume(b)->void:
 var bubble:=SphereMesh.new()
 bubble.radial_segments=24
 bubble.rings=12
 bubble.radius=1.1
 bubble.height=2.2
 b.layer("standstill",bubble,preload("res://skills/standstill.gdshader"),24,-20)

# Time on the clip of the recorded run. The blow lands in full stride, so nothing slows down before it.
static func elapsed(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 if t<=0.:return maxf(-.207,remap(t,row.launch,.0,.0,Book.RUN))
 if t>=row.after[1]:return maxf(-.207,-(t-row.after[1]))
 return Book.RUN*(1.-travel(t))

# Share of the way back. It gathers speed right up to the origin.
static func travel(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 return pow(clampf(inverse_lerp(row.after[0],row.after[1],t),.0,1.),POWER)

# Speed of the return as a share of its peak.
static func rush(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 var u:=inverse_lerp(row.after[0],row.after[1],t)
 return pow(u,POWER-1.) if u>.0 and u<1. else .0

# Accelerate out of the origin and hold full speed to the end. Played backwards this is the hard stop at p.
static func stride(at:float)->float:
 const ramp=.16
 var u:=clampf(at,.0,Book.RUN)
 if u<ramp:return .5*u*u/(ramp*(Book.RUN-.5*ramp))
 return (u-.5*ramp)/(Book.RUN-.5*ramp)

static func shard_time(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 if t<=row.after[0]:return BLAST*minf(t,row.arrest)
 return BLAST*row.arrest*(1.-smoothstep(row.after[0],row.after[0]+GATHER,t))

# The body is thrown back by the blow until the chips return. The scar closes only as the origin is reached.
static func recoil(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 return smoothstep(.0,row.arrest,t)*(1.-smoothstep(row.after[0],row.after[0]+GATHER,t))

static func scar(t:float)->float:
 return smoothstep(.0,Book.ROWS.rewind.arrest,t)*(1.-travel(t))

static func motion(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 if t<.0:return t
 return minf(t,row.arrest)+travel(t)*(row.after[1]-row.arrest)+maxf(.0,t-row.after[1])

# Reading of the minute hand, anticlockwise from twelve. The way back always ends on the stroke of twelve.
static func hands(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 var pull:=1.-pow(1.-clampf(inverse_lerp(row.notch[0],row.notch[1],t),.0,1.),3.)
 var end:=maxf(.0,t-row.after[1])
 var knock:=.13*exp(-end*37.)*sin(end*97.)
 return NOTCH*(pull-1.)+TAU*TURNS*(travel(t)-1.)+27.*maxf(.0,row.arrest-t)+knock

static func history(p:Vector3,q:Vector3,points:PackedVector3Array,u:float)->Vector3:
 var n:=points.size()+1
 var v:=clampf(u,.0,1.)*n
 var i:=mini(n-1,int(v))
 var a:=p if i==0 else points[i-1]
 var z:=q if i==n-1 else points[i]
 return a.lerp(z,v-i)

static func heading(p:Vector3,q:Vector3,path:PackedVector3Array,time:float)->float:
 var u:=stride(time)
 var dir:=Motion.direction(history(p,q,path,u-.012),history(p,q,path,u+.012))
 return atan2(dir.x,dir.z)

static func trace(b,p:Vector3,q:Vector3,points:PackedVector3Array,at:float)->Vector3:
 var loc:=history(p,q,points,stride(at))
 return b.on_ground(loc)+UP*Book.leap(at)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.rewind
 var end:float=t-row.after[1]
 var here:=trace(b,p,q,points,elapsed(t))
 injure(b,p,q,here,r,t)
 if t>=.0 and end<row.crack:
  var turn:=hands(t)
  var drive:=minf(1.,absf(turn-hands(t-.008))*2.1)
  Clock.show(b,p,q,r,turn,minf(1.,t/.05),drive,maxf(.0,turn-hands(t-.036))*float(t>row.after[0]))
 elif t>.0:Clock.shatter(b,p,q,r,end-row.crack)
 echoes(b,p,q,points,t)
 if rush(t)>.0:hurry(b,p,q,points,r,t,palm(grip,here,here+Motion.direction(p,q)),tip)
 if end>=0.:arrive(b,p,r,end)
 steps(b,p,q,points,r,elapsed(t))

# Colour leaves the ground around the wound and floods back the way it went.
static func injure(b,p:Vector3,q:Vector3,here:Vector3,r:float,t:float)->void:
 var row:Dictionary=Book.ROWS.rewind
 if t<.0:return
 var front:=(1.-pow(1.-minf(1.,t/.21),2.4))*(1.-smoothstep(row.after[0],row.after[0]+.21,t))
 if front>.004:
  var frame:Basis=Clock.stand(b,p,q,r).basis
  var facing:=atan2(frame.z.x,frame.z.z)
  b.emit("standstill",q+UP*.7,Basis(UP,facing).scaled_local(Vector3.ONE*r*1.21),Color(front,1.,b.salt%97,.0))
 var chips:=shard_time(t)
 if chips>.0:b.emit("shrapnel",here+UP*1.23,scale_of(r),Color(chips,b.salt%131,0.,1.))
 spark(b,here+UP*1.23,r*.61,exp(-t*24.)*2.4+.21*recoil(t),SCARLET,.53)

# The run leaves its echoes standing. On the way back each one is pulled into the body as it passes.
static func echoes(b,p:Vector3,q:Vector3,path:PackedVector3Array,t:float)->void:
 var row:Dictionary=Book.ROWS.rewind
 var n:=ECHOES-2 if b.distant else ECHOES
 var at:=elapsed(t)
 var player:Dictionary=b.doubles[b.image_set]
 var here:=trace(b,p,q,path,at)
 var strength:=.27+.31*smoothstep(-.01,row.arrest,t)
 for i in n:
  var time:=Book.RUN*.87*(i+.4)/n
  var gap:=at-time
  if gap<=.0:continue
  var pos:=trace(b,p,q,path,time)
  var held:=smoothstep(.05,.19,gap)
  if t>row.after[0]:
   held=smoothstep(.0,.07,gap)
   pos=pos.lerp(here,.84*(1.-smoothstep(.0,.23,gap)))
  Reflections.duplicate_at(b,pos,heading(p,q,path,time),Reflections.run_phase(player,time,.46),time,
   held*strength*(.41+.59*(i+1.)/n),1,CYAN_GOLD)

# At this speed the eye needs the frames in between. Sample the same path a few hundredths of a second ago.
static func hurry(b,p:Vector3,q:Vector3,path:PackedVector3Array,r:float,t:float,hand:Vector3,tip:Vector3)->void:
 var speed:=rush(t)
 var player:Dictionary=b.doubles[b.image_set]
 for i in range(1,3 if b.distant else 4):
  var time:=elapsed(t-.012*i)
  Reflections.duplicate_at(b,trace(b,p,q,path,time),heading(p,q,path,time),Reflections.run_phase(player,time,.46),
   time,speed*(.52-.13*i),1,CYAN_GOLD)
 var here:=trace(b,p,q,path,elapsed(t))
 var took:=.0
 for i in ECHOES:took+=exp(-absf(elapsed(t)-Book.RUN*.87*(i+.4)/ECHOES)*31.)
 Glow.shine(b,here+UP*.93,r*(.24+.14*took),.19+.43*took,CYAN_GOLD)
 Glow.shine(b,hand,r*.19,speed*.4,TEAL)
 b.lamp(here,CYAN_GOLD*b.tint,r*.74,.31+.57*took)
 var from:=trace(b,p,q,path,elapsed(t-.1))+UP*1.13
 var to:=tip if tip.is_finite() else here+UP*1.18
 if from.distance_squared_to(to)>.09:
  colour(b,"timewarp",to,Motion.along(from-to,r*.17),Color(elapsed(t),speed*.83,b.salt%157,0.),CYAN_GOLD)

static func arrive(b,p:Vector3,r:float,end:float)->void:
 spark(b,p+UP*1.04,r*.831,exp(-end*9.)*1.3,BRASS,.0)
 print_at(b,p,r*.84,end,1.328,CYAN_GOLD,.947)
 filings(b,p,r*.76,r*.61,end,BRASS,b.salt,1.21)

static func steps(b,p:Vector3,q:Vector3,points:PackedVector3Array,r:float,at:float)->void:
 var d:=Motion.direction(p,q)
 for j in Book.FEET.size():
  var age:float=at-Book.FEET[j]
  if age<0. or age>.607:continue
  var pos:=trace(b,p,q,points,Book.FEET[j])+d.cross(UP)*(.141 if j%2 else -.141)
  print_at(b,pos,r*.213,age,.607,CYAN_GOLD,.687)
  filings(b,pos,r*.146,r*.067,age,BRASS,b.salt+j,.59)
