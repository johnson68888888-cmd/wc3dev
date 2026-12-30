# Collapse, exchange and shielding in world space. Projectiles stop on the advancing face of each plate.
extends "res://skills/retinue/craft.gd"
const PLATE=1.796
const SPREAD=[.0,-.53,.53,-1.06,1.06]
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
 var k:=window(t,-1.56,-1.193,.176,.329)
 var burst:float=t-row.after[1]
 var slam:=smoothstep(-.38,-.009,t)
 var size:=r*(.25+1.27*smoothstep(-1.527,-.51,t))*(1.-.821*slam)
 var pulse:=window(t,-.068,.007,.272,.368)
 if k>.003:
  var halted:=minf(.0,t)+maxf(.0,t-row.after[0])
  b.emit("eclipse",centre,scale_of(size),Color(halted,k,slam,.0))
  shadow(b,q,Motion.direction(p,q),size*.79,k*.85,1.)
  colour(b,"infall",centre,scale_of(r),Color(halted,k*(1.-slam),b.salt%127,slam),STAR)
  print_at(b,q,r,t+1.53,1.53,INK,.481)
  if t<-.169:
   var line:=1.-smoothstep(-.57,-.169,t)
   var edge:=centre+Motion.direction(centre,hand)*size*.354
   Glow.line(b,hand,edge,.638,t,(t+1.736)*2.86,STAR,.16,.49*line)
   if not b.distant:streams(b,centre,r,t,k*(1.-slam))
 if pulse>.001:
  spark(b,centre,r*.273,pulse*.724,IVORY,.016)
  Glow.shine(b,centre,r*.053,pulse*.846,PEARL)
 if burst<0.:return
 var a:=1.-exp(-5.17*burst)
 var after:=exp(-burst*4.661)
 pressure(b,centre,Motion.direction(p,q),r*1.184,burst,.38,STAR,1.14,.761)
 portal(b,centre,UP,r*(.31+1.073*a),burst,after*1.561,STAR)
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
  crossing(b,src,dst,t,side,dye,f)
  Glow.fireflies(b,dst,r,.92,t+.71,1.37,dye,2,b.salt+side)
  pressure(b,dst+UP,-axis,r*.681,t,.264,dye,.617,.83)
 var age:float=t-Book.ROWS.exchange.after[0]
 portal(b,q+d*.58+UP*1.1,d,1.34,age,window(age,-.192,-.041,.074,.64),IVORY)
 contact_mark(b,q+d*.63+UP*1.21,-d,r*.813,age,BRASS)
 gust(b,q+UP*1.1,d,r*.57,age,IVORY)
 flash(b,p+UP,.984,JADE,exp(-absf(t-.644)*4.))

# Two counter-wound streamers follow the actual travellers, with opposite lateral offsets at the crossing.
static func crossing(b,src:Vector3,dst:Vector3,t:float,side:int,dye:Color,k:float)->void:
 if k<.003:return
 var d:=Motion.direction(src,dst)
 var fade:=k*(1.-smoothstep(.043,.172,t))
 var path:=PackedVector3Array()
 for i in 5:path.append(swap(src,dst,t-.043*i,side)+UP*1.067)
 for j in (1 if b.distant else 4):
  var points:=PackedVector3Array()
  for i in 5:
   var spin:=j*2.399+side*(i*1.427+t*13.467)
   var normal:=UP*cos(spin)+d.cross(UP)*sin(spin)
   points.append(path[i]+normal*(.041 if j==0 else .246+.041*j))
  var size:=.416 if j==0 else .177
  ribbon(b,points[0],points[1],points[2],size,t,fade,dye,j)
  ribbon(b,points[2],points[3],points[4],size*.547,t,fade*.617,dye,j)
 if not b.distant:
  var gate:float=Book.ROWS.exchange.launch
  var mid:=swap(src,dst,gate*.5,side)+UP
  spark(b,mid,.739,.578*exp(-absf(t-gate*.5)*41.),dye,side*.347)

static func plate(p:Vector3,q:Vector3,r:float,t:float,j:int)->Transform3D:
 var d:=Motion.direction(p,q)
 var open:=window(t,-1.121+j*.073,-.518+j*.083,2.41+j*.062,3.11+j*.062)
 var spread:float=SPREAD[j]*open
 var kick:=.0
 for i in 4:
  var gap:=absf(spread-SPREAD[i+1])
  var age:=t-beat(Book.ROWS.rampart,i)-gap*.117
  if age<=.0:continue
  kick+=.259*exp(-age*10.-gap*2.81)*sin(27.*age)
 var dir:=d.rotated(UP,spread)
 var width:=PLATE*(r/3.17)
 var centre:=p+dir*(r*(.52+.47*open)-kick)+UP*(.033+.071*open)
 var angle:=.0 if j==0 else (1. if j%2 else -1.)*.688*(1.-open)
 var shield:=face(centre,dir,width*(.118+.882*open),angle)
 shield.basis*=Basis(Vector3.RIGHT,-.437*kick)
 return shield

static func rampart(b,p:Vector3,q:Vector3,r:float,t:float,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.rampart
 var amount:=life("rampart",t,.613,.501)
 var joints:=PackedVector3Array()
 var plates:Array[Transform3D]=[]
 for j in 5:
  var shield:=plate(p,q,r,t,j)
  plates.append(shield)
  var age:=t+.986-.078*j
  var hot:=exp(-absf(age)*7.6)
  var ripple:=t-beat(row,maxi(0,j-1))
  if j:hot+=exp(-absf(ripple)*9.4)
  b.forms.place(b,"shell",shield,.0,amount,hot,ripple if j else -1.)
  if not b.distant and age>.215 and age<1.355:
   ground_dust(b,plate(p,q,r,.0,j).origin,r*.311,age-.215)
  joints.append(shield*Vector3(.0,.413,.0))
  if j>0:
   var joint:=joints[maxi(0,j-2)]
   var seam:=joints[j].lerp(joint,.5)
   jets(b,joints[j],joint,.231,t,1.,BRASS,amount*(.57+hot),1)
   if amount>.1:Glow.shine(b,seam,.331+.618*hot,amount*(.391+.436*hot),BRASS)
 for j in 4:
  var age:=t-beat(row,j)
  if age<-.302 or age>1.27:continue
  var wall:=plate(p,q,r,beat(row,j),j+1)
  var point:=socket_or(wall*Vector3(.0,.49,.227),points,j)
  var dir:=wall.basis.z.normalized()
  var start:=point+dir*6.7+UP*(.69+.34*j)
  var u:=clampf(1.+age/.302,.0,1.)
  if age<0. and u>.0:
   var head:=start.lerp(point,u)
   b.forms.place(b,"bolt",hold(head,head+point-start,1.61,.5))
   jets(b,start,point,.875,age,u,SCARLET,1.163,3)
  else:
   var moving:=plates[j+1]
   var local:=wall.affine_inverse()*point
   var tip:=moving*local-dir*.117*smoothstep(.0,.039,age)
   var tremor:=exp(-age*7.91)*sin(71.*age)*.116
   var step:Vector3=(point-start).normalized()+UP*tremor
   b.forms.place(b,"bolt",hold(tip,tip+step,1.61,.5),.0,1.-smoothstep(.423,.921,age))
  gust(b,point,dir,r*.47,age,AMBER)
  pressure(b,point,dir,r*.413,age,.219,BRASS,.87,.891)
  contact_mark(b,point,dir,r*.534,age,IVORY)
  filings(b,point,r*.466,r*.441,age-.034,BRASS,b.salt+29*j,.826)

static func streams(b,centre:Vector3,r:float,t:float,k:float)->void:
 for i in 4:
  var age:=fposmod(t*.932+.25*i,1.)
  var turn:=i*2.399+.76*t
  var arc:=Vector3.RIGHT.rotated(UP,turn)
  var mid:=Vector3.RIGHT.rotated(UP,turn+.937)
  var tip:=Vector3.RIGHT.rotated(UP,turn+1.83)
  var size:=r*(1.43-age*.83)
  var base:=centre-UP*(.104*r*(1.-age))
  var fade:=window(age,.0,.18,.64,1.)*k
  ribbon(b,base+tip*size*.76,base+mid*size,base+arc*size*1.119,.104,t,fade*.413,STAR,i)
