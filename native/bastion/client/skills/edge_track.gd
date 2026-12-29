# A strip through earlier blade positions. Every section stores both ends, independent of the last rendered frame.
extends RefCounted
const FRAMES=16
const STEP=1./96.
const UP=Vector3.UP

static func setup(b)->void:
 if b.lists.has("edge-track"):return
 b.layer("parry_heat",b.bands(11,63,3),preload("res://skills/parry_heat.gdshader"),140,4,b.bands(5,23,2))
 b.layer("edge-track",b.bands(8,2,10),preload("res://skills/edge_track.gdshader"),FRAMES*64,3,b.bands(3,1,5))
 b.layer("spall",b.parts(343),preload("res://skills/spall.gdshader"),97,5,b.parts(94))
 b.layer("cutthrough",b.bands(86,7,4),preload("res://skills/cutthrough.gdshader"),57,4,b.bands(29,4,2))
 b.layer("scuff",b.parts(53),preload("res://skills/scuff.gdshader"),103,0,b.parts(19))

# Fold the wrist around a virtual cut only when the caller supplies no earlier samples.
static func trail(b,grip:Vector3,tip:Vector3,axis:Vector3,clock:float,weight:float,tone:Color,
 samples:PackedVector3Array,window:=FRAMES)->void:
 if weight<.003 or grip.distance_squared_to(tip)<.001:return
 var h:=grip
 var e:=tip
 var exact:=samples.size()>=FRAMES*2
 var step:=2 if b.distant else 1
 var original:Color=b.tint
 b.tint*=tone
 for j in range(step,window+1,step):
  var u:=float(j)/window
  var a:=samples[2*j-2] if exact else grip
  var z:=samples[2*j-1] if exact else grip+(tip-grip).rotated(axis,-u*1.87)
  if not a.is_finite() or not z.is_finite():break
  var speed:=e.distance_to(z)/float(step)
  if speed>.002:
   var basis:=Basis(e-h,a-h,z-a)
   var power:=weight*smoothstep(.002,.094,speed)
   b.emit("edge-track",h,basis,Color(u-float(step)/window,u,clock,power))
  h=a
  e=z
 b.tint=original

static func puncture(b,p:Vector3,axis:Vector3,span:float,t:float,color:Color)->void:
 if t<.0 or t>.29:return
 var forward:=axis.normalized()
 var side:=forward.cross(UP).normalized()
 if side==Vector3.ZERO:return
 var m:=Basis(side,side.cross(forward),forward).scaled_local(Vector3.ONE*span)
 var original:Color=b.tint
 b.tint*=color
 b.emit("cutthrough",p,m,Color(t,b.salt%137,0.,1.))
 b.tint=original

# Tangential hot spall. X runs out along the cut and Y points against gravity.
static func spray(b,source:Vector3,axis:Vector3,age:float,life:float,span:float,hue:Color,seed:int)->void:
 if age<0. or age>=life:return
 var angle:=atan2(-axis.z,axis.x)
 var frame:=Basis(UP,angle).scaled_local(Vector3.ONE*span)
 var old:Color=b.tint
 b.tint*=hue
 b.emit("spall",source,frame,Color(age,age/life,seed%233,axis.y))
 b.tint=old

static func scuff(b,source:Vector3,axis:Vector3,r:float,age:float,life:float,dye:Color)->void:
 if age<0. or age>=life:return
 var old:Color=b.tint
 b.tint*=dye
 var frame:=Basis(UP,atan2(-axis.z,axis.x)).scaled_local(Vector3.ONE*r)
 b.emit("scuff",b.on_ground(source),frame,Color(age,age/life,b.salt%227,1.))
 b.tint=old
