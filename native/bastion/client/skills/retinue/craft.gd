# Coordinate helpers for production casts. Paths and contacts are independent of the demonstration camera.
extends "res://skills/arts.gd"
const AMBER=Color(1.97,.611,.108)
const MOON=Color(.479,1.217,2.14)
const ROSE=Color(2.37,.142,.432)
const PEARL=Color(1.28,1.41,1.43)
const SEA=Color(.093,1.32,1.46)
const DOWN=Vector3.DOWN

static func window(t:float,a:float,b:float,c:float,d:float)->float:
 return smoothstep(a,b,t)*(1.-smoothstep(c,d,t))

static func life(key:String,t:float,rise:=.48,fade:=.58)->float:
 var row:Dictionary=Book.ROWS[key]
 var age:float=t+row.hit
 return window(age,.037,rise,row.life-fade,row.life-.033)

static func face(at:Vector3,dir:Vector3,size:float,roll:=.0)->Transform3D:
 var z:=dir.normalized()
 if z==Vector3.ZERO:z=Vector3.RIGHT
 var x:=(UP if absf(z.y)<.96 else Vector3.FORWARD).cross(z).normalized()
 var frame:=Basis(x,z.cross(x),z)
 return Transform3D((frame*Basis(Vector3.BACK,roll)).scaled_local(Vector3.ONE*size),at)

static func hold(grip:Vector3,tip:Vector3,length:float,anchor:float,roll:=.0)->Transform3D:
 var axes:=sleeve(tip-grip)*Basis(UP,roll)
 var frame:=axes.scaled_local(Vector3.ONE*length)
 return Transform3D(frame,grip-frame.y*anchor)

static func attach(b,key:String,xf:Transform3D,at:float,joint:String,mix:=Vector4.ZERO)->Vector3:
 return xf*b.forms.socket(key,joint,at,mix)

# Project a fixed lateral axis onto the shaft. Crossing vertical must not invert a blade or hanging prop.
static func carry(grip:Vector3,axis:Vector3,side:Vector3,size:float,anchor:float,roll:float)->Transform3D:
 var y:=axis.normalized()
 var z:=side.cross(y).normalized()
 var axes:=(Basis(y.cross(z),y,z)*Basis(UP,roll)).scaled_local(Vector3.ONE*size)
 return Transform3D(axes,grip-axes.y*anchor)

static func socket_or(default_position:Vector3,points:PackedVector3Array,i:int)->Vector3:
 if i>=points.size() or not points[i].is_finite():return default_position
 return points[i]

static func chest(q:Vector3,points:PackedVector3Array,j:=0)->Vector3:
 return socket_or(q+UP*1.07,points,j)

static func align_ground(b,p:Vector3,q:Vector3,u:float)->Vector3:
 return b.on_ground(p.lerp(q,u))

static func drift(b,key:String,xf:Transform3D,at:float,gain:float,k:float,color:Color,mode:=.0)->void:
 var save:Color=b.tint
 b.tint*=color
 b.forms.place(b,key,xf,at,gain,k,mode)
 b.tint=save

static func contact_mark(b,p:Vector3,d:Vector3,r:float,age:float,dye:Color,power:=1.)->void:
 if age<.0 or age>1.27:return
 var f:=exp(-10.8*age)*power
 spark(b,p,1.45*r,f*1.59,dye,atan2(d.y,d.x)+.18)
 Glow.shine(b,p,r*.651,f*1.24,dye)
 filings(b,p,r*.92,r*.54,age,dye,b.salt,1.249,atan2(d.x,d.z))
 b.lamp(p,dye*b.tint,r*1.64,f*1.36)

static func gust(b,p:Vector3,dir:Vector3,r:float,age:float,dye:Color,k:=1.)->void:
 if age<0. or age>=.867 or b.distant:return
 colour(b,"chaff_wake",p,face(p,dir,r).basis,Color(age/.867,b.salt%201,k,.0),dye)

static func jets(b,a:Vector3,z:Vector3,width:float,t:float,u:float,dye:Color,k:float,kind:=0)->void:
 if k<.002 or a.distance_squared_to(z)<.0001:return
 colour(b,"current_jet",a,Motion.along(z-a,width),Color(u,t,k,kind),dye)

static func ground_dust(b,p:Vector3,r:float,t:float)->void:
 if t<.0 or t>1.14 or b.distant:return
 Impact.smoke(b,b.on_ground(p),r,r*.63,t,Impact.SUN,1.14,b.salt)
 Impact.spray(b,p,r*.792,r*.51,t,Impact.SUN,.64,b.salt)

static func shadow(b,p:Vector3,dir:Vector3,r:float,k:float,wide:=.61)->void:
 if k<.002:return
 var basis:=face(p,dir,r).basis.scaled_local(Vector3(wide,1.,1.))
 b.emit("rite_shade",b.on_ground(p),basis,Color(k,.0,.0,.0))

static func flash(b,p:Vector3,r:float,dye:Color,amount:float)->void:
 if amount<.01:return
 Glow.shine(b,p,r*.44,amount*.83,dye)
 b.lamp(p,dye*b.tint,r*1.37,amount*1.17)

# A local silhouette crossing the aperture obscures only part of the surface below it.
static func portal(b,p:Vector3,dir:Vector3,r:float,t:float,k:float,dye:Color,style:=0)->void:
 if k<.003:return
 colour(b,"rite_iris",p,face(p,dir,r).basis,Color(t,k,style,b.salt%101),dye)

# Pivot a rigid weapon around the animated fingers. Never translate the blade away from the grip.
static func align_tip(weapon:Transform3D,grip:Vector3,tip:Vector3,mark:Vector3,amount:float)->Transform3D:
 if amount<=.001 or not mark.is_finite() or grip.distance_squared_to(mark)<.001:return weapon
 var delta:=Quaternion((tip-grip).normalized(),(mark-grip).normalized())
 var turn:=Basis(Quaternion.IDENTITY.slerp(delta,clampf(amount,.0,1.)))
 return Transform3D(turn*weapon.basis,grip+turn*(weapon.origin-grip))

# Fit a quadratic through three world samples. A feather, a paw or a blade may supply the samples.
static func ribbon(b,p:Vector3,mid:Vector3,end:Vector3,width:float,t:float,k:float,dye:Color,seed:=0)->void:
 if k<.002 or p.distance_squared_to(end)<.00064:return
 var tail:=end-p
 var control:=(mid-p)*2.-tail*.5
 var side:=tail.cross(control)
 if side.length_squared()<.0000001:
  side=tail.cross(UP if absf(tail.normalized().y)<.9 else Vector3.RIGHT)
  control+=side.cross(tail).normalized()*.002
 var basis:=Basis(control,side.normalized(),tail)
 colour(b,"pin_wake",p,basis,Color(t,k,width,(b.salt+seed)%139),dye)

# Shock normal points along the blow. The short-lived front dissipates before a second impact.
static func pressure(b,p:Vector3,d:Vector3,r:float,t:float,life_s:float,dye:Color,k:=1.,heat:=1.)->void:
 if t<.0 or t>=life_s or k<.002 or b.distant:return
 var u:=t/life_s
 var shift:=p+d.normalized()*r*.241*u
 var basis:=face(shift,d,r).basis
 colour(b,"compression",shift,basis,Color(u,k,heat,b.salt%227),dye)

static func footprint(b,p:Vector3,dir:Vector3,t:float,r:float,k:float,dye:Color,salt:int)->void:
 if t<.0 or t>.861 or k<.003:return
 var point:Vector3=b.on_ground(p)
 var base:=face(point,dir,r)
 colour(b,"tread",point,base.basis,Color(t,(b.salt+17*salt)%443,k,.0),dye)
