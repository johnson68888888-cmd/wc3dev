# Centre the constricting loop on the captive. The two outward contacts sample the last vertebra of the tail.
extends "res://skills/retinue/company.gd"

static func phase(t:float)->float:
 return clampf((t+.872)*.493,.0,1.)

static func body_frame(p:Vector3,q:Vector3,t:float)->Transform3D:
 var d:=Motion.direction(p,q)
 var n:=d.cross(UP)
 var start:=p+n*1.071+d*.876
 var wound:=smoothstep(-.894,.0,t)
 var end:=q+d*.149*SIZE.coil
 var base:=start.lerp(q-d*1.977,smoothstep(-1.647,-.731,t))
 var pivot:=base.lerp(end,wound)
 pivot.y-=.307*wound
 return face(pivot,d,1.)

static func tip(b,p:Vector3,q:Vector3,t:float)->Vector3:
 var xf:=body_frame(p,q,t).scaled_local(Vector3.ONE*SIZE.coil)
 var at:float=b.forms.time("serpent","Attack",phase(t))
 return attach(b,"serpent",xf,at,"Spine38")

static func coil(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var dir:=Motion.direction(p,q)
 var k:=life("coil",t,.614,.841)
 var grip:=window(t,-.369,-.003,.584,1.247)
 var xf:=body_frame(p,q,t)
 var cap:=chest(q,marks)
 var head:=member(b,"coil",xf,"Attack",phase(t),k,.0,cap,grip*.431,t)
 var tail:=tip(b,p,q,t)
 var swipe:=window(t,.324,.511,.706,.963)
 if swipe>.002:
  var prev:=tip(b,p,q,t-.083)
  jets(b,prev,tail,.839,t,1.,IVORY,swipe*1.094)
  sweep(b,q+UP*.358,-dir,dir.cross(UP),r*.759,t-.598,BRASS,.759,.81)
 if t<.0:
  ground_dust(b,xf.origin,r*.653,t+1.269)
  Glow.fireflies(b,xf.origin,r*.714,r*.693,t+1.51,1.671,JADE,3,b.salt)
 print_at(b,q,r*.82,t+.743,2.323,JADE,grip)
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
