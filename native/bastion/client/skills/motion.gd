# World-space contact paths. Time here is relative to the retimed first hit.
extends RefCounted
const Book=preload("res://skills/book.gd")
const UP=Vector3.UP
const SET=["quake","gravity","aegis","bloom","sunshot","chains"]

static func direction(p:Vector3,q:Vector3)->Vector3:
 var line:=Vector3(q.x-p.x,0.,q.z-p.z)
 return line.normalized() if line.length_squared()>.000001 else Vector3.RIGHT

static func along(line:Vector3,width:float)->Basis:
 var dir:=line.normalized()
 if dir==Vector3.ZERO:dir=Vector3.RIGHT
 var right:=dir.cross(UP if absf(dir.y)<.97 else Vector3.BACK).normalized()
 return Basis(right*width,dir.cross(right)*width,dir*maxf(.001,line.length()))

static func hand(point:Vector3,p:Vector3,q:Vector3,height:float)->Vector3:
 return point if point.is_finite() else p+UP*height+direction(p,q)*.56

static func leap(p:Vector3,q:Vector3,t:float)->Vector3:
 var row:Dictionary=Book.ROWS.quake
 var u:=clampf(inverse_lerp(row.launch,0.,t),0.,1.)
 var where:=p.lerp(q-direction(p,q)*minf(.68,p.distance_to(q)),u)
 where.y+=2.81*4.*u*(1.-u)
 return where

static func wave(distance_fraction:float)->float:
 return clampf(distance_fraction,0.,1.)*Book.ROWS.quake.after[0]

static func pulled(p:Vector3,q:Vector3,t:float)->Vector3:
 var beats:Array=Book.ROWS.chains.after
 var end:=p+direction(p,q)*minf(1.57,p.distance_to(q))
 var pull:=smoothstep(beats[0],beats[1],t)
 return q.lerp(end,pull)+direction(p,q)*sin(smoothstep(beats[1],beats[1]+.34,t)*PI)*.19

static func flight(t:float)->float:
 var row:Dictionary=Book.ROWS.sunshot
 return clampf(inverse_lerp(row.launch,row.after[-1],t),0.,1.)

static func arrow(from:Vector3,to:Vector3,r:float,t:float)->Vector3:
 var start:=from.move_toward(to,r*1.19)
 return start.lerp(to,flight(t))

static func orbit(p:Vector3,q:Vector3,r:float,t:float)->Vector3:
 var end:float=Book.ROWS.gravity.after[0]
 var s:=smoothstep(0.,end,t)
 var v:=p-q
 var distance:=v.length()
 var angle:=s*(4.63+.67*distance/r)+s*s*2.64
 var release:=clampf((t-end)/.83,0.,1.)
 var reach:=lerpf(distance,.029*r,pow(s,.89))+r*.78*(1.-pow(1.-release,2.))
 var height:=r*((.26+.12*distance/r)*s*(1.-release)+.36*4.*release*(1.-release))
 return q+v.normalized().rotated(UP,angle)*reach+UP*height

static func petal(q:Vector3,r:float,t:float)->Vector3:
 var u:=smoothstep(-.49,.62,t)
 var sink:=smoothstep(2.29,3.81,t)
 var sway:=sin(t*2.83)
 return q+Vector3(.028*sway,.32+.021*cos(3.27*t),.018*sin(t*4.1))*u*(1.-sink)*r

static func dome(q:Vector3,r:float)->Vector3:
 return q+UP*.053*r

static func ward_direction(index:int)->Vector3:
 match index:
  0:return Vector3(.83,.43,.36).normalized()
  1:return Vector3(-.37,.68,.67).normalized()
  _:return Vector3(.07,.58,.811).normalized()

static func surface(q:Vector3,r:float,point:Vector3)->Vector3:
 var line:=point-dome(q,r)
 if line.length_squared()<.00001:return UP
 return line.normalized()
