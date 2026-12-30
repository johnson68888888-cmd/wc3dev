# The two leopards cross at different heights. The vulpine escorts close in and plant their paws before guarding.
extends "res://skills/retinue/charge.gd"
const FROST=Color(.123,.711,2.37)
const BLAZE=Color(2.68,.376,.063)
const RUN=10.817
const SPRING=.215
const LAUNCH=(RUN+2.614)*.5*SPRING
const LAND=4.329
const RADIUS=1.076
const END_RUN=LAND+RADIUS*2.683

static func dash(t:float)->float:
 if t<.0:
  var f:=maxf(.0,1.+t/SPRING)
  return -LAUNCH+SPRING*f*(2.614+(RUN-2.614)*.5*f)
 var forward:=minf(t,.274)
 var brake:=clampf((t-forward)/.891,.0,1.)
 var extra:=END_RUN-RUN*.274
 return RUN*forward+extra*brake*(2.-brake)+(.891*RUN-2.*extra)*brake*(1.-brake)*(1.-brake)

# Two Hermite end tangents match the approach to take-off. Signed distance drives the step clock through landing.
static func flank(p:Vector3,q:Vector3,t:float,side:float,head:Vector3)->Transform3D:
 var d:=Motion.direction(p,q)
 var n:=d.cross(UP)*side
 var dir:=d*.551-n*.834505
 var end:=q-dir*Vector2(head.x,head.z).length()
 var pin:=end-dir*LAUNCH
 var start:=p+n*.715+d*.381
 var s:=dash(t)
 var corner:=bend(s-LAND,.775)/RADIUS
 var orth:=d*.834505+n*.551
 var at:=end+dir*(s-RADIUS*(corner-sin(corner)))+orth*((1.-cos(corner))*RADIUS)
 var axis:=dir*cos(corner)+orth*sin(corner)
 if t< -SPRING:
  var f:=clampf((t+1.334)/1.119,.0,1.)
  var c:=start+d*1.961+n*1.658
  var z:=pin-dir*(2.614*1.119/3.)
  at=start.bezier_interpolate(c,z,pin,f)
  axis=start.bezier_derivative(c,z,pin,f).normalized().slerp(dir,smoothstep(.762,1.,f))
 var retreat:=smoothstep(.82,1.327,t)
 axis=axis.slerp(Motion.direction(at,q),retreat)
 axis=axis.rotated(UP,-atan2(head.x,head.z)*window(t,-.317,-.068,.087,.514))
 var jump:=window(t,-.089,.167,.178,.441) if side>0. else window(t,-.196,-.041,.007,.211)
 var lift:=1.235 if side>0. else .345
 var roll:=window(t,.316,.527,.858,1.146)*side*.157
 return face(at+UP*lift*jump,axis,1.,roll)

static func hunt(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var target:=socket_or(q+UP*1.712,marks,0)
 var d:=Motion.direction(p,q)
 var signet:=window(t,-1.169,-.761,-.059,.184)
 portal(b,target,d,r*.46,t,signet*.74,PEARL)
 spark(b,target,r*.347,signet*.641,IVORY,.741)
 var head:Vector3=b.forms.socket("panther","Head",b.forms.time("panther","Attack",.49))*SIZE.hunt
 for i in 2:
  var age:=t-beat(Book.ROWS.hunt,i)
  cat(b,p,q,r,age,i,head,target)
 if t>.044:Impact.surge(b,q,r,r*.453,t-.044,Impact.ARC,.52,b.salt)

static func cat(b,p:Vector3,q:Vector3,r:float,t:float,i:int,head:Vector3,target:Vector3)->void:
 var side:=-1. if i else 1.
 var land:=.204 if i else .428
 var root:=flank(p,q,t,side,head)
 var dir:=flank(p,q,.0,side,head).basis.z
 var lit:=window(t,-.294,-.079,.063,land+.185)
 var dye:=FROST if i else BLAZE
 var leap:=window(t,-.47,-.218,land-.087,land+.229)
 var walk:=1.-smoothstep(.934,1.237,t)
 var stride:float=b.forms.specs.panther.stride*SIZE.hunt
 var run:=dash(t)-dash(land)
 if t< -SPRING:
  var pin:=flank(p,q,-SPRING,side,head)
  run-=root.origin.distance_to(pin.origin)*1.131
 var step:=fposmod(.497+run/stride,1.)
 var mix:=Vector4(fposmod(t*.459+i*.382,1.),(1.-walk)*(1.-leap),step,walk*(1.-leap))
 var u:=.49*smoothstep(-.446,.0,t)+.51*smoothstep(.0,land+.128,t)
 var k:=life("hunt",t+beat(Book.ROWS.hunt,i),.474)
 var tip:=member(b,"hunt",root,"Attack",u,k,float(i),target,lit,t,mix)
 if lit>.001:
  var previous:=flank(p,q,t-.116,side,head)
  jets(b,previous.origin+UP*.749,root.origin+UP*.817,.452,t,1.,dye,lit*.781,3)
  Glow.shine(b,tip,.468,lit*.52,dye)
 if t>=land and t-land<=.861:
  var plant:=flank(p,q,land,side,head)
  footprint(b,plant.origin,plant.basis.z,t-land,1.136,.864,dye,i)
  Edge.scuff(b,plant.origin,plant.basis.z,r*.598,t-land,.821,dye)
 if t>=-.205 and t<=.656:footprint(b,flank(p,q,-.205,side,head).origin,dir,t+.205,.761,.795,dye,i)
 cut(b,target,dir,t,r*.537,i,dye)
 gust(b,target,dir,r*.713,t,dye)

static func fox_root(p:Vector3,q:Vector3,t:float,j:int)->Transform3D:
 var d:=Motion.direction(p,q)
 var n:=d.cross(UP)
 var pivot:=smoothstep(-1.283,-.161,t)
 var base:=p+d*(2.147+.76*pivot)-n*(1.037-.31*pivot)
 if j==0:return face(base,d.rotated(UP,-.928+.807*pivot),1.)
 var v:=smoothstep(-.671,.173,t)
 var side:=1. if j==1 else -1.
 var at:=base.lerp(q-d*1.424,v)+n*side*(2.381*v+.516*sin(PI*v))
 var axis:=Motion.direction(base,q-d*1.424+n*side*2.381)
 axis=axis.rotated(UP,side*(-.187+.398*v))
 var look:=axis.slerp(Motion.direction(at,q),smoothstep(-.039,.549,t))
 return face(at,look,.688,-side*sin(PI*v)*.089)

static func kitsune(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var k:=life("kitsune",t,.621)
 var phase:=smoothstep(-1.326,2.67,t)
 var main:=fox_root(p,q,t,0)
 var at:float=b.forms.time("fox","Attack",phase)
 var guard:=window(t,-.694,-.33,1.327,1.884)
 var rise:=smoothstep(-1.283,-.161,t)
 var rest:=smoothstep(1.772,2.593,t)
 var mix:=Vector4(fposmod(t*.423,1.),rest,.454+.467*rise,window(t,-1.48,-1.19,-.763,-.268))
 member(b,"kitsune",main,"Attack",phase,k,.0,q,.286*guard,t,mix)
 if guard>.001:
  for i in 2:decoy(b,p,q,t,i+1,guard)
 var body:=main.scaled_local(Vector3.ONE*SIZE.kitsune)
 var layers:Vector4=b.forms.layers("fox",mix)
 for j in 9:
  var age:=t-beat(Book.ROWS.kitsune,j%5)
  if b.distant and (age<-.427 or age>.742):continue
  var tail:=attach(b,"fox",body,at,"Silk"+str(j),layers)
  if not b.distant:
   var fade:=window(t,-1.023+.042*j,-.487+.042*j,1.614,2.34)
   var heat:=window(age,-.689,-.432,-.345,-.115)
   var tip:=tail+UP*(.18+.186*heat)+main.basis.x*.093*sin(7.29*t+j)
   Glow.shine(b,tail,.184+.163*heat,fade*(.551+heat),ROSE)
   if heat>.001:Glow.line(b,tail,tip,.246,t,1.,IVORY,.042,heat*.415)
  fox_fire(b,tail,chest(q,marks,(j%5)%count(marks)),r,t,j,age)
 var bed:=fox_root(p,q,.0,0).origin
 print_at(b,bed,r*.514,t+1.183,3.315,ROSE,k*.359)

static func decoy(b,p:Vector3,q:Vector3,t:float,i:int,guard:float)->void:
 var root:=fox_root(p,q,t,i)
 var ghost:=root.origin
 var stride:float=b.forms.specs.fox.stride*SIZE.kitsune*.688
 var start:=fox_root(p,q,-.67,i).origin
 var u:=fposmod(.571+ghost.distance_to(start)/stride,1.)
 var walking:=window(t,-.718,-.559,.031,.29)
 var mix:=Vector4(.0,.0,u,walking)
 member(b,"kitsune",root,"Idle",fposmod(t*.514+.313*i,1.),guard,float(i),q,.169*guard,t,mix)
 if not b.distant:
  var trail:=fox_root(p,q,t-.149,i)
  jets(b,trail.origin+UP*.424,ghost+UP*.446,.316,t,1.,ROSE,walking*guard*.681,3)
  Glow.fireflies(b,ghost,.741,1.159,t+.696,2.57,ROSE,2,b.salt+i)
  flash(b,ghost+UP*.616,.927,ROSE,guard*.517)

static func fox_fire(b,tail:Vector3,target:Vector3,r:float,t:float,j:int,age:float)->void:
 if age<-.427 or age>.742:return
 var up:=1.15+.081*j
 var u:=clampf(1.+age/.427,.0,1.)
 var d:=Motion.direction(tail,target)
 var hue:=ROSE if j%2 else IVORY
 if age<.201:Glow.line(b,tail,target,.647,t,1.+age/.427,hue,up,.47)
 if age<.14:
  var n:=d.cross(UP)*sin(2.399*j)*sin(PI*u)*.121
  var head:=arch(tail,target,up,u)+n
  var live:=window(age,-.427,-.326,.0,.14)
  flash(b,head,.826,hue,live)
  if not b.distant:spark(b,head,.456,live,hue,t*4.39)
 if j<5:contact_mark(b,target,d,r*.381,age,hue)
