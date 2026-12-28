# All sizes follow the cast radius. The projectile uses the thrower's socket right up to release.
extends RefCounted
const Book=preload("res://skills/book.gd")
const UP=Vector3.UP
const Impact=preload("res://skills/impact.gd")
const SEA=Color("#69caff")

static func setup(b)->void:
 b.layer("sheet",b.bands(19,62,14),preload("res://skills/shedding.gdshader"),24,1,b.bands(9,22,6))
 b.layer("spout",b.sheet(234,118),preload("res://skills/spout.gdshader"),24,-4,b.sheet(51,33))
 b.layer("breakers",b.sheet(136,34),preload("res://skills/spout.gdshader"),48,-3,b.sheet(51,14))
 b.layer("caps",b.bands(15,74,32),preload("res://skills/shore.gdshader"),40,0,b.bands(15,21,7))
 b.layer("beads",b.bands(147,16,8),preload("res://skills/beads.gdshader"),48,2)
 b.layer("ropes",b.bands(65,68,8),preload("res://skills/ropes.gdshader"),48,0)
 b.layer("vapour",b.parts(112),preload("res://skills/vapour.gdshader"),72,4)
 b.layer("threads",b.bands(134,72),preload("res://skills/threads.gdshader"),56,1)
 b.layer("drops",b.parts(2148),preload("res://skills/drops.gdshader"),80,3,b.parts(428))
 b.layer("tines",b.sheet(24,63),preload("res://skills/spear.gdshader"),32,0)
 b.layer("spear",b.world.mesh_for("tide-spear"),preload("res://skills/spear.gdshader"),16,0)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3)->void:
 splash(b,p,r*.43,r*.64,t+1.01,.539,.421)
 if t<.129:throw_spear(b,p,q,r,t,grip)
 if t<0.:return
 splash(b,p,r*.29,r*.16,t-.16,.63,.61)
 if t<.94:rupture(b,q,r,t)
 if t>=.129:wall(b,q,r,t)
 var ebb:=smoothstep(2.14,3.12,t)
 var flow:=1.-smoothstep(2.74,3.42,t)
 if flow>.005:undertow(b,q,r,t,ebb,flow)
 if t>2.28:splash(b,q,r*1.56,r*.49,t-2.28,1.19,.71)
 b.wash(q,r*(.28+1.41*smoothstep(.0,.83,t)),t,3.68,false)
 b.lamp(q,SEA*b.tint,r*1.81,1.48*flow)

static func rupture(b,q:Vector3,r:float,t:float)->void:
 var centre:=Book.chest(q)
 var seed:float=b.salt%407
 var force:=1.-smoothstep(.088,.277,t)
 var front:=1.-exp(-8.7*t)
 var width:=r*(.063+1.13*front)
 var height:=r*(.037+.216*front-.143*smoothstep(.09,.361,t))
 var kick:=Basis.from_scale(Vector3(width,height,width))
 var at:=centre.lerp(q,smoothstep(.049,.258,t))
 if force>.005:
  b.emit("breakers",at,kick,Color(3.,t,seed,force))
  b.emit("caps",at,kick,Color(3.,t,seed,force))
 b.emit("drops",q+UP*1.07,Basis.from_scale(Vector3(1.14,.44,1.14)*r),Color(4.,t,seed,.85))
 Impact.glow(b,centre,r*1.546,r*.676,Impact.ICE,1.309*exp(-t*23.),.803)
 Impact.radial(b,centre,r*1.04,r*.497,t,Impact.ICE,.336,b.salt)
 b.lamp(centre,SEA*b.tint,r*1.68,10.37*exp(-t*8.9))

static func wall(b,q:Vector3,r:float,t:float)->void:
 var rise:=smoothstep(.174,1.346,t)
 var collapse:=smoothstep(2.12,3.16,t)
 var active:=smoothstep(.13,.454,t)*(1.-smoothstep(2.52,3.13,t))
 if active<.003:return
 var crest:=smoothstep(.693,1.46,t)
 var height:=r*(.267+.281*smoothstep(.21,.498,t)+1.204*rise)*(1.-.97*collapse)
 var radius:=r*(.57+.23*smoothstep(.16,.48,t)+.173*crest+.09*collapse)
 radius*=1.+.081*smoothstep(.546,.891,t)*(1.-smoothstep(1.411,1.844,t))
 var axis:=Basis.from_scale(Vector3(radius,height,radius))
 var seed:float=b.salt%407
 if not b.distant:b.emit("spout",q,axis,Color(1.,t,seed,active*.81))
 b.emit("spout",q,axis,Color(0.,t,seed,active))
 mist(b,q,axis,t,0,active*rise*.91)
 mist(b,q,axis,t,1,active*(.209+.539*crest))
 var head:=Color(1.,t,seed,active*(.142+.783*crest))
 b.emit("caps",q,axis,head)
 if not b.distant:b.emit("ropes",q,axis,head)

static func undertow(b,q:Vector3,r:float,t:float,ebb:float,flow:float)->void:
 var seed:float=b.salt%407
 var lift:=smoothstep(.042,.398,t)
 var draw:=smoothstep(.31,1.09,t)
 var rest:=smoothstep(1.27,2.09,t)
 var foot:=r*(.19+1.143*lift-.219*draw+.47*ebb)
 var height:=.054+.31*lift-.094*draw-.207*rest+.18*ebb
 var base:=Basis.from_scale(Vector3(foot,r*height*flow,foot))
 b.emit("breakers",q,base,Color(2.,t,seed,flow*(.82-.32*rest)))
 mist(b,q,base,t,2,flow*(.213+.227*lift-.32*rest))
 var h:=r*(.087+.32*lift+.538*draw-.821*rest+.11*ebb)
 var tide:=Basis.from_scale(Vector3(foot,h,foot))
 var foam:=flow*lift*(.643-.38*rest)
 b.emit("caps",q,tide,Color(2.,t,seed,foam))
 if not b.distant:b.emit("ropes",q,tide,Color(2.,t,seed,foam))

static func splash(b,p:Vector3,r:float,h:float,t:float,life:float,power:float)->void:
 if t<=0. or t>=life:return
 var k:=t/life
 var size:=r*(.32+smoothstep(.0,.66,k)*.73)
 var y:=h*(.25+.75*sin(PI*pow(k,.61)))
 var axis:=Basis.from_scale(Vector3(size,y,size))
 var force:=power*(1.-smoothstep(.26,.82,k))
 if force>.005:b.emit("breakers",p,axis,Color(3.,t,b.salt%64,force*.71))
 b.emit("vapour",p,axis,Color(4.,t,b.salt%64,power*windowed_splash(k)))
 if not b.distant:b.emit("drops",p,Basis.from_scale(Vector3(r,h,r)),Color(4.,k,b.salt%64,power))
 b.wash(p,r*1.23,t,life,false)

static func windowed_splash(x:float)->float:
 return smoothstep(0.,.14,x)*(1.-smoothstep(.42,1.,x))

static func mist(b,p:Vector3,axis:Basis,t:float,family:int,k:float)->void:
 if k<.012:return
 var data:=Color(family,t,b.salt%407,k)
 if family in [1,2] and not b.distant:b.emit("beads",p,axis,data)
 if family>0 and not b.distant:b.emit("vapour",p,axis,data)
 if not b.distant and family==3:b.emit("threads",p,axis,data)
 if family or not b.distant:b.emit("drops",p,axis,data)

static func throw_spear(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3)->void:
 var k:=smoothstep(-1.14,-.974,t)
 if k<=.002:return
 var f:=clampf(1.-t/Book.RELEASE,0.,1.)
 var forward:=Vector3(q.x-p.x,0.,q.z-p.z).normalized()
 if forward==Vector3.ZERO:forward=Vector3.RIGHT
 var at:=grip if grip.is_finite() else p+UP*r*(.44+.51*smoothstep(-1.,Book.RELEASE,t))
 var target:=Book.chest(q)
 var loft:=r*.039
 var point:=target-at+UP*loft*4.
 if point.length_squared()<.01:point=forward
 var aim:=point.normalized()
 var angle:=lerpf(.943,.812,smoothstep(-1.1,-.63,t))
 var launch:=smoothstep(Book.RELEASE-.187,Book.RELEASE,t)
 var hold:=forward*cos(angle)+UP*sin(angle)
 var direction:=hold.slerp(aim,launch)
 var depth:=forward.cross(UP)
 var nd:=direction.cross(depth).normalized()
 var shaft:=r*.393
 var head:=at+direction*shaft*1.314
 if f>0.:
  var start:=at+aim*shaft*1.314
  head=start.lerp(target,f)+UP*(4.*f*(1.-f)*loft)
  var slope:=target-start+UP*(4.*(1.-2.*f)*loft)
  if slope.length_squared()>.001:direction=aim.slerp(slope.normalized(),smoothstep(0.,.23,f))
  at=head-direction*shaft*1.314
  nd=direction.cross(depth).normalized()
 var axis:=Basis(nd,direction,nd.cross(direction))
 if t<=.015:
  b.emit("spear",at,axis.scaled_local(Vector3(r*.436,shaft,r*.436)),Color(0.,t,f,k))
  for side in [-1.,1.]:
   b.emit("tines",at,axis.scaled_local(Vector3(r*.413,shaft,r*.413)),Color(side,t,f,k))
 var stream:=axis.scaled_local(Vector3(.5+.21*f,.56+.67*f,.5+.21*f)*r)
 var shed:=k*(1.-smoothstep(-.013,.101,t))*(1.-.273*smoothstep(.579,.863,f))
 var spray:=smoothstep(-.438,-.339,t)*(1.-smoothstep(-.303,-.138,t))
 shed*=1.+.734*spray
 if spray>.002:Impact.glow(b,head-direction*r*.146,r*.737,r*.432,Impact.ICE,.113*spray)
 b.emit("sheet",at,axis.scaled_local(Vector3.ONE*r),Color(f,t,b.salt%64,shed))
 if not b.distant:b.emit("ropes",at,stream,Color(3.,t,b.salt%64,shed*(.301+.36*f)))
 mist(b,at,stream,t,3,shed*(.218+.147*f)*(1.-.387*launch*(1.-smoothstep(.19,.43,f))))
 b.lamp(at,SEA*b.tint,r*1.031,shed*1.697)
