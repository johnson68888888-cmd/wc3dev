# Centre the constricting loop on the captive. The two outward contacts sample the last vertebra of the tail.
extends "res://skills/retinue/company.gd"

static func phase(t:float)->float:
 return clampf((t+.872)*.493,.0,1.)

static func slither(t:float)->Vector4:
 var drive:=window(t,-1.881,-1.584,1.731,2.375)
 var under:=1.-window(t,-1.111,-.513,.943,1.631)
 return Vector4(fposmod(t*.49+.296,1.),(1.-drive)*under,fposmod(t*.717+.294,1.),drive*under)

static func body_frame(b,p:Vector3,q:Vector3,t:float)->Transform3D:
 var d:=Motion.direction(p,q)
 var n:=d.cross(UP)
 var start:=p+n*.941+d*.383
 var wound:=smoothstep(-1.769,.0,t)
 var curve:=sin(PI*wound)
 var end:=q+d*.149*SIZE.coil
 var pivot:=start.lerp(end,wound)+n*.761*curve
 var grip:=window(t,-.831,-.027,.733,1.263)
 var retreat:=smoothstep(1.039,2.537,t)
 pivot+=n*.931*retreat-d*1.389*retreat
 pivot.y-=coil_descent(b,"Attack",phase(t),grip,slither(t))
 var yaw:=-.227*sin(TAU*wound)+.447*retreat
 return face(pivot,d.rotated(UP,yaw),1.)

static func tip(b,p:Vector3,q:Vector3,t:float)->Vector3:
 var xf:=body_frame(b,p,q,t).scaled_local(Vector3.ONE*SIZE.coil)
 var at:float=b.forms.time("serpent","Attack",phase(t))
 return attach(b,"serpent",xf,at,"Spine38",b.forms.layers("serpent",slither(t)))

static func coil(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var dir:=Motion.direction(p,q)
 var k:=life("coil",t,.614,.841)
 var grip:=window(t,-.369,-.003,.584,1.247)
 var xf:=body_frame(b,p,q,t)
 var cap:=chest(q,marks)
 var head:=member(b,"coil",xf,"Attack",phase(t),k,.0,cap,grip*.431,t,slither(t))
 var tail:=tip(b,p,q,t)
 var swipe:=window(t,.324,.511,.706,.963)
 if swipe>.002:
  var prev:=tip(b,p,q,t-.083)
  ribbon(b,tail,prev,tip(b,p,q,t-.166),.471,t,swipe*1.149,IVORY)
  if not b.distant:Glow.shine(b,tail,.526,swipe*.734,BRASS)
  sweep(b,q+UP*.358,-dir,dir.cross(UP),r*.759,t-.598,BRASS,.759,.81)
 if t<.0:
  for i in 4:
   var time:=-1.413+.204*i
   var xf0:=body_frame(b,p,q,time)
   footprint(b,xf0.origin,xf0.basis.z,t-time,1.061,.597,JADE,i)
  Glow.fireflies(b,xf.origin,r*.714,r*.693,t+1.51,1.671,JADE,3,b.salt)
 print_at(b,q,r*.629,t+.743,2.323,JADE,grip*.513)
 if t>1.:
  var old:=body_frame(b,p,q,1.357)
  footprint(b,old.origin,old.basis.z,t-1.357,1.32,.843,JADE,5)
 shadow(b,xf.origin,dir,r,k*.717,.822)
 Glow.shine(b,head,.637,grip*.56,JADE)
 contact_mark(b,cap,dir,r*.442,t,JADE)
 for i in [1,2]:
  var moment:=beat(Book.ROWS.coil,i)
  var hit:=tip(b,p,q,moment)
  var target:=socket_or(hit,marks,i)
  var age:=t-moment
  var forward:=Motion.direction(q,target)
  gust(b,hit,forward+UP*.41,r*.774,age,BRASS)
  contact_mark(b,hit,forward,r*.473,age,IVORY)
  ground_dust(b,hit,r*.573,age)
