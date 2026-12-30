# The hammer starts a fan of faults. Each course tips up between the strike and the true edge of the stun.
extends RefCounted
const Pace=preload("res://skills/pace.gd")
const Socket=preload("res://hero/socket.gd")
const UP=Vector3.UP
const STOMP=5
const CLIP_OFFSET=60.
const SWEEP=3.
const BREAK=.32
const BEATS=[0.,BREAK]
const COOL=2.42
const ECHO=.6
const Course=preload("res://hero/iron/course.gd")
const Ground=preload("res://hero/iron/ground.gd")
const Dust=preload("res://hero/blade/edge.gd")
const CLEAR=Course.CLEAR
const COOL_EDGE=.6
const GRIT=6
const CHIP_LIFE=1.92
const BLAZE=.16
var course:=Course.new()
var tip:=Socket.new()
var centres:={}
var count:=0
const FULL=2
const KEEP=16

func setup(b)->void:
 b.layer("fault-face",b.sheet(54,54),preload("res://hero/iron/fracture.gdshader"),KEEP,-6,b.sheet(17,17))
 b.batches["fault-face"].material_override.set_shader_parameter("clearance",CLEAR)

func hammer(b,at:Vector3,axis:Basis,t:float,weight:float)->void:
 var clip:Dictionary=b.defs.spells[STOMP].animation
 var pace:float=Socket.POSES*clip.speed/clip.length
 b.tint=Color(.62,.43,.28,0.)
 b.emit("iron-hammer",at,axis,Color(Socket.pose(clip,t),pace,minf(t,.13),weight*.55))
 b.tint=Color.WHITE

func raise_hammer(b,p:Vector3,t:float,life:float)->void:
 if b.outside(p,Basis.from_scale(Vector3.ONE*SWEEP)):return
 hammer(b,p,b.guard.axis(b,p,b.world.rewind),t,clampf(t/life,0.,1.))

func strike(b,q:Vector3,id:int,after:bool,contact:float)->Transform3D:
 if centres.has(id):return centres[id]
 var axe:Basis=b.guard.axis(b,q)
 var from:=q
 if not after:
  var sp:Dictionary=b.defs.spells[STOMP]
  var pose:=Socket.pose(sp.animation,contact)
  # arms.json omits the idle, run and death clips.
  from=b.on_ground(q+axe*tip.point(pose-CLIP_OFFSET))
 var mark:=Transform3D(axe,from)
 if centres.size()>=KEEP:centres.erase(centres.keys().front())
 centres[id]=mark
 return mark

func stomp(b,e:Dictionary,q:Vector3,r:float,t:float,limit:=COOL)->void:
 if t<0.:
  var release:=Socket.release(b.defs.spells[STOMP])
  raise_hammer(b,q,t+release,release)
  return
 var after:bool=e.key=="echo"
 var k:=ECHO if after else 1.
 var life:=minf(limit,COOL*sqrt(k))
 if t>=life:return
 var spell:Dictionary=b.defs.spells[STOMP]
 # The forge clip uses the exact fraction of its swing. Only player casts round contact to a step.
 var contact:float=spell.release if e.key=="vow" else Socket.release(spell)
 var fault:=strike(b,q,int(e.id),after,contact)
 if b.outside(q,Basis.from_scale(Vector3.ONE*r)):return
 b.distant=count>=FULL or b.use_lod(q,r)
 if not b.distant:count+=1
 var p:=fault.origin
 if not after and t<BLAZE:
  hammer(b,q,fault.basis,t+contact,1.-t/BLAZE)
 var time:=Pace.fit("quake",t,BEATS)-float(Pace.Book.ROWS.quake.hit)
 var dye:=Color((p.x-q.x)/r,(p.z-q.z)/r,k*(1.-smoothstep(.12,COOL_EDGE,t)),sqrt(k))
 var axes:=Basis.from_scale(Vector3(r,1.,r))
 var data:=Color(Pace.Book.ROWS.quake.after[0],time,b.salt%169,t/life)
 b.tint=dye
 b.emit("fault-face",q,axes,data)
 grit(b,q,r,t,k)
 if time<=0.:return
 Ground.borrow(b)
 data.a+=1.
 b.tint=dye
 b.emit("course",q,axes,data)
 b.emit("sockets",q,axes,data)

static func grit(b,q:Vector3,r:float,t:float,k:float)->void:
 Dust.dust(b,q,r,t-BREAK*.26,1.14,b.salt,.91*k,.64*k,.43)
 var own:=t-BREAK*.63
 if own<=0. or own>=CHIP_LIFE:return
 b.tint=Color.BLACK
 for i in range(0,GRIT,3 if b.distant else 1):
  var angle:=i*TAU/GRIT+float(b.salt)
  var at:=q+Vector3(sin(angle),0.,cos(angle))*r*.66
  b.Debris.toss(b,at,.83,own,b.SUN,CHIP_LIFE,b.salt+13*i,b.Debris.SCATTER,13,.72*k,.59*k)
