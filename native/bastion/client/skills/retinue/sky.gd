# Patrol and intercept in three dimensions. The lantern swings from the beak and the passengers ride a skinned socket.
extends "res://skills/retinue/swift.gd"
const Feather=preload("res://skills/seraph.gd")
const NAVY=Color(.047,.52,1.813)
const PLUME=Color(.489,.86,1.14)
const RAY=Color(1.737,1.066,.318)

static func setup_wings(b,key:String)->void:
 if key=="beacon":Feather.plumage(b,true)
 if key=="swift" and not b.lists.has("hostile"):
  prop(b,"hostile","shell",preload("res://skills/grenade.gdshader"),48)
 if key=="ark" and not b.lists.has("brume"):
  b.layer("fin_water",b.bands(5,4,4),preload("res://skills/retinue/foam.gdshader"),708,3,b.bands(3,2,1))
  b.layer("brume",BoxMesh.new(),preload("res://skills/retinue/clouds.gdshader"),28,-2)

static func crane(p:Vector3,q:Vector3,t:float)->Transform3D:
 var d:=Motion.direction(p,q)
 var n:=d.cross(UP)
 var landing:=smoothstep(-1.821,-.08,t)
 var depart:=smoothstep(1.869,3.923,t)
 var track:=p.lerp(q-d*1.546,landing)-n*(1.124*landing+.433*sin(1.292*t))
 var breath:=.082*cos(TAU*(t*.801+.339)-.76)
 track+=UP*(3.247-.864*landing+depart*1.493+breath)+d*3.513*depart
 var heading:=d+n*(-.261+.743*landing-.484*depart+.094*sin(1.79*t))
 var tilt:=.156*depart-.173*sin(landing*PI)+.057*cos(3.73*t)
 var bank:=.111*cos(2.07*t)-.16*sin(PI*landing)+.291*sin(PI*depart)
 return face(track,heading+UP*tilt,1.,bank)

static func plumes(b,p:Vector3,q:Vector3,t:float,k:float)->void:
 var positions:=PackedVector3Array()
 for i in 3:
  var clock:=t-.104*i
  var frame:=crane(p,q,clock).scaled_local(Vector3.ONE*SIZE.beacon)
  var at:float=b.forms.time("crane","Walk",fposmod(clock*.801+.339,1.))
  for pin in ["Tips1","Tips-1"]:
   positions.append(attach(b,"crane",frame,at,pin)-frame.basis.z*(i*.026))
 for i in 2:
  var speed:=positions[i].distance_to(positions[i+2])
  var lift:=smoothstep(.173,.812,speed)
  if lift>.015:ribbon(b,positions[i],positions[i+2],positions[i+4],.112+.057*lift,t,k*.56*lift,RAY,i)
  Glow.shine(b,positions[i],.224,(.101+.185*lift)*k,IVORY)

static func beacon(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var k:=life("beacon",t,.527,.831)
 var xf:=crane(p,q,t)
 var phase:=fposmod(t*.801+.339,1.)
 var light:=window(t,-.596,-.056,1.827,2.64)
 var lantern:=member(b,"beacon",xf,"Walk",phase,k,.0,q,light,t)
 shadow(b,xf.origin,xf.basis.z,r*.89,.237*k,1.36)
 if not b.distant:plumes(b,p,q,t,k)
 var lamp:=lantern-UP*.156
 flash(b,lamp,r*.93,IVORY,.351*light)
 var end:float=Book.ROWS.beacon.life-Book.ROWS.beacon.hit
 b.emit("moult",q,scale_of(r*.721),Color(t,1.734,b.salt%227,end))
 Glow.fireflies(b,q,r,2.53,t+.476,3.796,IVORY,1,b.salt)
 for j in 4:
  var point:=chest(q,marks,j%count(marks))
  var age:=t-beat(Book.ROWS.beacon,j)
  var until:=window(age,-.33,-.063,.116,.763)
  if until>.002:
   var u:=clampf(1.+age/.326,.0,1.)
   colour(b,"sunbeam",lamp,Motion.along(point-lamp,.413),Color(t,u,b.salt%181+23*j,until),RAY)
   Glow.line(b,lamp,point,.487,t,u,RAY,-.037,.611)
   flash(b,point,r*.674,IVORY,until*.715)
  if age<.0 or age>1.632:continue
  var ground:Vector3=b.on_ground(point)
  var strength:=exp(-age*2.64)
  b.emit("sunpool",ground,Basis.from_scale(Vector3(1.176,1.,1.176)),Color(age,.791,b.salt+j,strength))
  Glow.fireflies(b,ground,.756,1.423,age,1.571,RAY,1,b.salt+43*j)

static func swim(p:Vector3,q:Vector3,t:float)->Transform3D:
 var d:=Motion.direction(q,p)
 var gather:=smoothstep(-2.101,-.001,t)
 var home:=smoothstep(.027,2.779,t)
 var depart:=smoothstep(2.862,5.01,t)
 var pos:=q-d*5.131*(1.-gather)
 pos=pos.lerp(p,home)+d*6.73*depart+d.cross(UP)*(1.96+.743*sin(home*PI))
 var height:=.657+2.587*(1.-gather)+2.04*sin(PI*home)+4.31*depart
 var bank:=.136*sin(2.68*t)-.211*(1.-gather)+.286*depart
 var trail:=sin(TAU*stroke(t)-.47)
 height+=.129*trail+.038*sin(4.27*t)
 var bow:=d+d.cross(UP)*(.159*cos(PI*home)+.084*sin(2.537*t))
 var frame:=face(pos+UP*height,bow,1.,bank+.061*trail)
 frame.basis*=Basis(Vector3.RIGHT,.217*(1.-gather)-.243*sin(TAU*home)-.354*depart)
 return frame

static func stroke(t:float)->float:
 return fposmod(.741+t/3.19,1.)

static func deck(b,p:Vector3,q:Vector3,t:float,j:int)->Vector3:
 var body:=swim(p,q,t).scaled_local(Vector3.ONE*SIZE.ark)
 var at:float=b.forms.time("kun","Walk",stroke(t))
 return seat(body,attach(b,"kun",body,at,"Base"),j)

static func seat(body:Transform3D,anchor:Vector3,j:int)->Vector3:
 # The three landings sit on the centre ridge, below the fins and forward of the flexible tail.
 var spine:Vector3=[Vector3(-.024,.181,-.032),Vector3(.024,.207,.067),Vector3(-.022,.236,.154)][j]
 return anchor+body.basis*(spine-Vector3(.0,.247,.033))

static func ark(b,p:Vector3,q:Vector3,r:float,t:float,points:PackedVector3Array)->void:
 var xf:=swim(p,q,t)
 var k:=window(t,-1.873,-.853,3.673,4.948)
 var shade:=window(t,-2.319,-1.711,3.981,4.93)
 var d:=Motion.direction(q,p)
 var shadow_at:=xf.origin.lerp(q,.47*(1.-k))
 shadow(b,shadow_at,d,7.984,.866*shade,1.21)
 var hot:=window(t,-.377,.639,2.114,3.02)
 var anchor:=member(b,"ark",xf,"Walk",stroke(t),k,.0,p,hot,t)
 var depth:=xf.origin+Vector3.DOWN*.036-d*.879
 var mood:=Color(.596,.897,1.36)
 colour(b,"brume",depth,face(depth,d,r*1.337).basis,Color(t,k,float(b.distant),b.salt%109),mood)
 var body:=xf.scaled_local(Vector3.ONE*SIZE.ark)
 stream(b,p,q,t,body,d,k)
 if k>.053 and not b.distant:
  var prow:=anchor+body.basis.z*.369-body.basis.y*.126
  var lift:=window(t,-.137,.426,1.461,2.673)
  for i in 2:
   var shoulder:=prow+body.basis.x*(i-.5)*.154
   var spray:=shoulder+body.basis.x*(i-.5)*.241-body.basis.z*.246
   var curl:=shoulder.lerp(spray,.56)+UP*(.145+.289*lift)
   ribbon(b,shoulder,curl,spray,.413,t,.434*k*lift,SEA,i)
   Glow.fireflies(b,spray,.616,.94,t+1.787,6.543,MOON,3,b.salt+13*i)
 var over:=t-2.767
 var pickup:=window(t,-.26,-.011,.341,.781)
 var arrive:=window(over,-.448,-.107,.284,.851)
 if pickup<.001 and arrive<.001:return
 for j in count(points):
  var from:=chest(q,points,j)
  var place:=seat(body,anchor,j)
  var safe:=p+(from-q)*.89
  if pickup>.002:jets(b,from,place,.481,t,1.,IVORY,pickup)
  if arrive>.002:jets(b,place,safe,.467,t,1.,SEA,arrive)
  print_at(b,from,r*.41,t+.33,1.403,IVORY,pickup)
  print_at(b,safe,r*.563,over-.013,1.351,SEA,arrive)

# Sample both fin tips from the same spine transform. Keep a separate row for each historical water segment.
static func stream(b,p:Vector3,q:Vector3,t:float,body:Transform3D,d:Vector3,k:float)->void:
 if k<=.003:return
 var segments:=5 if b.distant else 12
 var size:float=SIZE.ark
 var edge:=body.basis.x/size
 var prev:=PackedVector3Array([Vector3.ZERO,Vector3.ZERO])
 for j in range(segments+1):
  var u:=float(j)/segments
  var time:=t-u*.543
  var xf:=body if not j else swim(p,q,time).scaled_local(Vector3.ONE*size)
  var axis:=xf.basis.x/size
  var at:float=b.forms.time("kun","Walk",stroke(time))
  var shift:Vector3=DOWN*(.781*u*u)-d*u*2.57
  for i in 2:
   var side:=i*2-1
   var next:=attach(b,"kun",xf,at,"Tips-1" if i==0 else "Tips1")+shift
   if j:
    var axes:=Basis(edge*side,next-prev[i],axis*side)
    colour(b,"fin_water",prev[i],axes,Color(float(j-1)/segments,u,t,k),MOON)
   elif k>.071:Glow.fireflies(b,next,1.41,1.16,t+1.91,6.734,SEA,3,b.salt+side)
   prev[i]=next
  edge=axis
