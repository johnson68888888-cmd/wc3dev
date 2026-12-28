# The path is sampled at emission time. Each heel burst stays where the foot landed.
extends RefCounted
const Book=preload("res://skills/book.gd")
const UP=Vector3.UP

static func setup(b)->void:
 b.layer("haze",b.parts(139),preload("res://skills/haze.gdshader"),20,-2)
 b.layer("wake",b.bands(6,184,26),preload("res://skills/wake.gdshader"),32,-1,b.bands(6,36,4))
 b.layer("spatter",b.parts(773),preload("res://skills/spatter.gdshader"),20,1)
 b.layer("flecks",b.parts(2240),preload("res://skills/flecks.gdshader"),32,3,b.parts(368))
 b.layer("azure",b.parts(58),preload("res://skills/wings.gdshader"),16,0)
 b.layer("wings",b.bands(348,12,10),preload("res://skills/wings.gdshader"),16,2,b.bands(138,4,3))
 b.layer("heel",b.parts(224),preload("res://skills/heel.gdshader"),76,3)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,ink:bool)->void:
 if t<=0. or t>Book.RUN+1.08:return
 var along:=Vector3(q.x-p.x,0.,q.z-p.z)
 var d:=along.length()
 if d<.01:return
 along/=d
 var side:=along.cross(UP)
 var axis:=Basis(along,UP,side).scaled_local(Vector3.ONE*r)
 var kind:=float(ink)
 var seed:float=b.salt%713
 var data:=Color(kind,t,seed,d/r)
 b.emit("wake",p,axis,data)
 b.emit("flecks",p,axis,data)
 if ink and not b.distant:b.emit("spatter",p,axis,data)
 if not ink:
  b.emit("wings",p,axis,data)
  if not b.distant:b.emit("haze",p,axis,data)
  if not b.distant:b.emit("azure",p,axis,Color(1.,t,seed,d/r))
 var light:Color=Color("#f12316" if ink else "#3298ff")*b.tint
 var end:Vector3=b.on_ground(p.lerp(q,Book.sprint(t)))
 for j in Book.FEET.size():
  var beat:float=Book.FEET[j]
  var a:=t-beat
  if a<0. or a>.93:continue
  var boost:=1.52 if j==4 else (.72 if j==0 else 1.)
  var step:=along*(.364 if j==0 else .417)+side*(-.203 if j%2 else .203)
  var touch:Vector3=b.on_ground(p.lerp(q,Book.sprint(beat))+r*step)
  b.emit("heel",touch,axis,Color(kind,a,seed+.37*j,boost))
  if not b.distant:
   var size:=r*.56*boost
   b.emit("wet",touch,Basis.from_scale(Vector3(size,1.,size)),Color(2.+kind,a,.93,1.))
  b.lamp(touch,light,r*1.83,boost*2.17*exp(-12.2*a))
 b.lamp(end+UP*r*Book.leap(t),light,r*1.43,.349*smoothstep(0.,.31,t)*(1.-smoothstep(Book.RUN-.16,Book.RUN+.17,t)))
