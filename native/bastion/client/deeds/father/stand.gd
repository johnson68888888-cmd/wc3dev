# Set the case in earth once, behind the wings as seen at the wind. Camera motion cannot drag the case.
extends RefCounted
const Clock=preload("res://skills/clockwork.gd")
const Rewind=preload("res://skills/rewind.gd")
const IRON=Color(.63,.47,.32)
const RUBY=Color(.92,.023,.014)
const RISE=.72
const TILT=.36
const TRAIL=.034
const FOOT=.73
const CROWN=.77
const THRONE=.32
const LEAN=.232
const OFFSET=.44
const CLEAR=1.12
const REVOLUTIONS=2.25
const GLASS=.18
const CRACK=.05
var ground:=Transform3D.IDENTITY
var mount:=Transform3D.IDENTITY
var radius:=0.

func plant(b,p:Vector3,r:float,great:=false)->void:
 radius=r
 var normal:Vector3=b.world.cam.global_basis.z
 normal.y=0.
 if normal.length_squared()<.001:normal=Vector3.BACK
 normal=normal.normalized().rotated(Vector3.UP,.21)
 var frame:=Basis(Vector3.UP,atan2(normal.x,normal.z))*Basis(Vector3.RIGHT,LEAN if great else -TILT)
 var site:=p-normal*r*(THRONE if great else CLEAR)
 if great:site-=frame.x*(OFFSET*r)
 var foot:Vector3=b.on_ground(site)
 ground=Transform3D(Basis(frame.x,Vector3.UP,normal).scaled_local(Vector3.ONE*r),foot)
 mount=Transform3D(frame.scaled_local(Vector3.ONE*r),foot+frame.y*r*(CROWN if great else FOOT))

static func turn(t:float,wind:float,beats:Array,share:float)->float:
 var lead:float=beats[0]
 var kick:=clampf((t-lead)/(beats[1]-lead),0.,1.)
 var pull:=1.-pow(1.-kick,3.)
 var wound:=clampf((lead-t)/(lead-wind),0.,1.)
 return TAU*REVOLUTIONS*(share-1.)+Rewind.NOTCH*(pull-1.)+TAU*wound

func draw(b,age:float,left:float,hand:float,was:float)->void:
 if age<0. or left<=-Clock.GONE:return
 if b.culled(mount.origin,radius*(2. if left<=0. else 1.15)):return
 var cut:=Color(age,1.-smoothstep(.0,Clock.GONE,-left),.0)
 b.emit("furrow",ground.origin,ground.basis,cut)
 if not b.distant:b.emit("setts",ground.origin,ground.basis,cut)
 b.tint=IRON
 if left<=0.:
  break_apart(b,-left)
  return
 var u:=smoothstep(0.,RISE,age)
 var at:=mount.origin-Vector3.UP*radius*(1.-u)
 var trail:=clampf(hand-was,0.,PI)
 var power:=minf(1.,.21+absf(hand-was))
 Clock.mechanism(b,at,mount.basis,hand,u,power,trail,RUBY,true)

func break_apart(b,elapsed:float)->void:
 var at:=mount.origin
 var axes:=mount.basis
 var f:=Color(elapsed,-1.,b.salt%83,Clock.GONE)
 var glass:=1.-smoothstep(CRACK,GLASS,elapsed)
 b.tint.a=glass
 b.emit("dialbreak",at,axes,f)
 b.tint=IRON
 f.g=-2.
 b.emit("bridge",at,axes,f)
 f.g=-3.
 b.emit("minute",at+axes.z*(Clock.HAND_Z+Clock.GAP),axes,f)
 if elapsed<GLASS:
  b.tint*=RUBY
  b.emit("crystal",at,axes,Color(.0,glass,1.,.0))
  b.tint=IRON
