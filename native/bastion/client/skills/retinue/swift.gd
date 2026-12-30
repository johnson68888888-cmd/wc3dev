# Fly a banked figure eight, describing the beak's path rather than dragging a rigid bird through the targets.
extends "res://skills/retinue/company.gd"
static func intercept(p:Vector3,q:Vector3,r:float,i:int,marks:PackedVector3Array)->Vector3:
 if i<marks.size() and marks[i].is_finite():return marks[i]
 var d:=Motion.direction(p,q)
 var offset:=d.cross(UP)*(.626*r*sin(2.399*i+.247))
 # Leave room for the low wing on the bank after interception. Explicit missile positions take priority.
 var h:=maxf(1.318,1.739+.897*cos(2.399*i+.93))
 return p.lerp(q,.458+.099*cos(1.137*i))+UP*h+offset

static func bird(p:Vector3,q:Vector3,r:float,t:float,j:int,marks:PackedVector3Array)->Vector3:
 var d:=Motion.direction(p,q)
 return glide(d,r,t,j,intercept(p,q,r,j,marks),intercept(p,q,r,j+3,marks))

static func glide(d:Vector3,r:float,t:float,j:int,first:Vector3,second:Vector3)->Vector3:
 var start:=beat(Book.ROWS.swift,j)
 var u:=(t-start)/(beat(Book.ROWS.swift,j+3)-start)
 var f:=smoothstep(.0,1.,u)
 var side:=signf((second-first).dot(d.cross(UP)))
 if side==.0:side=1. if j!=1 else -1.
 var bend:=sin(PI*u)
 var along:=r*.869*bend
 var across:=-.266*r*sin(TAU*u)*side
 var up:=(1.26+.23*j)*bend*bend-.287*sin(TAU*u)
 up+=.847*smoothstep(.0,.41,maxf(-u,u-1.))
 return first.lerp(second,f)+d*along+d.cross(UP)*across+UP*up

static func patrol(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.swift
 var k:=life("swift",t,.524,.468)
 var d:=Motion.direction(p,q)
 var sites:=PackedVector3Array()
 for i in 6:sites.append(intercept(p,q,r,i,marks))
 for j in 3:fly(b,d,r,t,j,k,sites[j],sites[j+3])
 for i in 6:
  var age:=t-beat(row,i)
  if age<row.launch or age>.831:continue
  var point:=sites[i]
  var start:=q+d.cross(UP)*1.734*sin(i*1.91)+UP*(2.169+cos(i*1.197))
  if age<.0:
   var u:=1.+age/.409
   var sphere:=arch(start,point,.494,u)
   var spin:=Basis(UP,age*11.74)*Basis(Vector3.RIGHT,age*8.06)
   b.emit("hostile",sphere,spin.scaled_local(Vector3.ONE*.349),Color(t,age,i,1.))
   Glow.line(b,start,point,.83,t,u,SCARLET,.494,.407)
   Glow.shine(b,sphere,.498,.85,SCARLET)
  else:
   contact_mark(b,point,d,r*.379,age,MOON)
   gust(b,point,Vector3.DOWN+d*.31,r*.432,age,AMBER)
   Impact.spray(b,point,r*.416,r*.239,age,Impact.SUN,.691,b.salt+i)

static func fly(b,d:Vector3,r:float,t:float,j:int,k:float,a:Vector3,z:Vector3)->void:
 if k<.001:return
 var samples:=PackedVector3Array()
 var amount:=.0
 for i in (1 if b.distant else 3):
  var clock:=t-.109*i
  var pos:=glide(d,r,clock,j,a,z)
  var back:=glide(d,r,clock-.046,j,a,z)
  var next:=glide(d,r,clock+.046,j,a,z)
  var dir:=(next-back).normalized()
  var curve:=(pos-back).normalized().cross((next-pos).normalized()).y
  var bank:=clampf(-curve*2.637,-.834,.834)
  var xf:=face(pos,dir,1.,bank)
  var first:=clock-beat(Book.ROWS.swift,j)
  var last:=clock-beat(Book.ROWS.swift,j+3)
  var age:=first if absf(first)<absf(last) else last
  var dive:=window(age,-.362,-.081,.016,.292)
  var u:=smoothstep(-.372,.339,age)
  var wing:=fposmod((clock+.276*j)*1.619,1.)
  var weights:=Vector4(.0,.0,wing,1.-dive)
  var at:float=b.forms.time("swallow","Attack",u)
  var mix:Vector4=b.forms.layers("swallow",weights)
  xf.origin-=xf.basis*b.forms.socket("swallow","Beak",at,mix)*SIZE.swift
  var frame:=xf.scaled_local(Vector3.ONE*SIZE.swift)
  if not i:
   amount=dive
   b.forms.place(b,"swallow",frame,at,k,dive,.0,mix)
   shadow(b,xf.origin,dir,1.211,.281*k)
  for pin in ["Tips-1","Tips1"]:samples.append(attach(b,"swallow",frame,at,pin,mix))
 k*=smoothstep(.191,.679,k)
 for i in 2:
  if not b.distant:
   ribbon(b,samples[i],samples[i+2],samples[i+4],.152+.09*amount,t,(.517+.812*amount)*k,MOON,i)
  Glow.shine(b,samples[i],.211,(.274+.793*amount)*k,MOON)
