# Collapse, exchange and shielding in world space. Projectiles stop on the advancing face of each plate.
extends "res://skills/retinue/craft.gd"
const PLATE=1.796
const INK=Color(.19,.12,.48)
const STAR=Color(1.035,.267,2.21)

static func well(q:Vector3,r:float)->Vector3:
 return q+UP*(r*.473)

static func suction(p:Vector3,q:Vector3,r:float,t:float)->Vector3:
 var centre:=well(q,r)
 var u:=smoothstep(-1.419,.0,t)
 var swirl:=u*u*5.92
 var delta:=(p-q).rotated(UP,swirl)
 return q.lerp(centre,u)+delta*pow(1.-u,1.27)+UP*(.17*r*sin(u*PI*1.42)*(1.-u))

static func crush(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3)->void:
 var row:Dictionary=Book.ROWS.singularity
 var centre:=well(q,r)
 var hand:=palm(grip,p,q)
 var k:=window(t,-1.56,-1.193,-.108,.038)
 var burst:float=t-row.after[1]
 var slam:=smoothstep(-.38,-.009,t)
 var size:=r*(.25+1.27*smoothstep(-1.527,-.51,t))*(1.-.981*slam)
 var pulse:=window(t,-.181,-.027,.27,.364)
 if k>.003:
  b.emit("eclipse",centre,scale_of(size),Color(t,k,slam,.0))
  shadow(b,q,Motion.direction(p,q),size*.79,k*.85,1.)
  colour(b,"infall",centre,scale_of(r),Color(t,k,b.salt%127,slam),STAR)
  print_at(b,q,r,t+1.53,1.53,INK,.481)
  Glow.line(b,hand,centre,.753,t,(t+1.736)*2.86,STAR,.16,.77)
 if pulse>.001:
  spark(b,centre,r*.387,pulse*1.61,IVORY,.016)
  Glow.shine(b,centre,r*.082,pulse,PEARL)
 if burst<0.:return
 var a:=1.-exp(-5.17*burst)
 var after:=exp(-burst*4.661)
 portal(b,centre,UP,r*(.31+1.073*a),burst,after*1.923,STAR)
 Impact.contact(b,q,r,burst,Impact.LILAC,2.121,b.salt,1.07,1.36)
 Impact.surge(b,q,r*1.24,r*.813,burst,Impact.ARC,.821,b.salt)
 contact_mark(b,centre,Motion.direction(p,q),r,burst,STAR,1.62)
 for i in 5:
  var d:=Vector3.RIGHT.rotated(UP,TAU*i/5.)+UP*(.19*i-.23)
  jets(b,centre,centre+d*r*1.37,r*.18,burst,a,IVORY,after,1)

static func swap(p:Vector3,q:Vector3,t:float,signum:float)->Vector3:
 var phase:=smoothstep(Book.ROWS.exchange.launch,.0,t)
 var n:=Motion.direction(p,q).cross(UP)
 return p.lerp(q,phase)+(n*.961+UP*(.529+.27*signum))*sin(phase*PI)

static func exchange(b,p:Vector3,q:Vector3,r:float,t:float)->void:
 var d:=Motion.direction(p,q)
 var live:=window(t,-.78,-.331,.033,.693)
 for side in [-1,1]:
  var src:=p if side<0 else q
  var dst:=q if side<0 else p
  var dye:=IVORY if side<0 else SEA
  var at:=swap(src,dst,t,side)
  var centre:=src+UP*1.093
  var axis:Vector3=d*side
  var f:=window(t,-.27,-.158,.016,.217)
  portal(b,centre+axis*.462,axis,r*.83,t,live,dye)
  print_at(b,src,r,t+.82,1.633,dye,live)
  flash(b,at+UP,1.61,dye,f)
  for i in 6:
   var offset:=Vector3(cos(TAU*i/6.),sin(TAU*i/6.),0.)
   var v:=UP*offset.x+d.cross(UP)*offset.y
   var where:=swap(src,dst,t-.03*i,side)+UP+v*.413
   var end:=swap(src,dst,t-.03*(i+1),side)+UP+v*.413
   jets(b,where,end,.449,t,.999,dye,f,3)
  Glow.fireflies(b,dst,r,.92,t+.71,1.37,dye,2,b.salt+side)
  contact_mark(b,dst+UP,axis,r*.62,t,dye,.79)
 var age:float=t-Book.ROWS.exchange.after[0]
 portal(b,q+d*.58+UP*1.1,d,1.34,age,window(age,-.192,-.041,.074,.64),IVORY)
 contact_mark(b,q+d*.63+UP*1.21,-d,r*.813,age,BRASS)
 gust(b,q+UP*1.1,d,r*.57,age,IVORY)
 flash(b,p+UP,.984,JADE,exp(-absf(t-.644)*4.))

static func plate(p:Vector3,q:Vector3,r:float,t:float,j:int)->Transform3D:
 var d:=Motion.direction(p,q)
 var open:=window(t,-1.121+j*.073,-.518+j*.083,2.41+j*.062,3.11+j*.062)
 var spread:float=[.0,-.53,.53,-1.06,1.06][j]*open
 var age:=t-beat(Book.ROWS.rampart,maxi(0,j-1))
 var kick:=.164*exp(-maxf(.0,age)*12.)*smoothstep(-.001,.038,age)
 var dir:=d.rotated(UP,spread)
 var width:=PLATE*(r/3.17)
 var centre:=p+dir*(r*(.52+.47*open)-kick)+UP*(.033+.071*open)
 return face(centre,dir,width*(.118+.882*open),(.0 if j==0 else (1. if j%2 else -1.)*.688*(1.-open)))

static func rampart(b,p:Vector3,q:Vector3,r:float,t:float,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.rampart
 var amount:=life("rampart",t,.613,.501)
 var joints:=PackedVector3Array()
 for j in 5:
  var shield:=plate(p,q,r,t,j)
  var age:=t+.986-.078*j
  var hot:=exp(-absf(age)*7.6)
  if j:hot+=exp(-absf(t-beat(row,j-1))*9.4)
  b.forms.place(b,"shell",shield,.0,amount,hot)
  if not b.distant and age>.215 and age<1.355:
   ground_dust(b,plate(p,q,r,.0,j).origin,r*.311,age-.215)
  joints.append(shield*Vector3(.0,.413,.0))
  if j>0:jets(b,joints[j],joints[maxi(0,j-2)],.231,t,1.,BRASS,amount*(.57+hot),1)
 for j in 4:
  var age:=t-beat(row,j)
  if age<-.302 or age>1.27:continue
  var wall:=plate(p,q,r,beat(row,j)-.014,j+1)
  var point:=socket_or(wall*Vector3(.0,.49,.227),points,j)
  var dir:=wall.basis.z.normalized()
  var start:=point+dir*6.7+UP*(.69+.34*j)
  var u:=clampf(1.+age/.302,.0,1.)
  if age<0. and u>.0:
   var head:=start.lerp(point,u)
   b.forms.place(b,"bolt",hold(head,head+point-start,1.61,.5))
   jets(b,start,point,.875,age,u,SCARLET,1.163,3)
  gust(b,point,dir,r*.47,age,AMBER)
  contact_mark(b,point,dir,r*.534,age,IVORY)
  portal(b,point,dir,r*.43,age,window(age,-.01,.029,.091,.442),BRASS)
