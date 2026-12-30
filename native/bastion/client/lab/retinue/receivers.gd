# Fixed contact marks for a cast, followed by local animation of the lab's three targets. Never changes a unit.
extends "res://skills/retinue/craft.gd"
const Star=preload("res://skills/retinue/astral.gd")
const Mark=preload("res://skills/inlay.gd")
const NONE=["rampart","swift"]
const AID=["beacon","ark","exchange"]
const SINGLE=["grapple","avatar","incarnate","hunt","stillness","exchange"]
const X=Vector3.RIGHT
const Z=Vector3.BACK
const FINISH={"stillness":.321,"exchange":.26,"singularity":.341,"torrent":1.678}

func targets(v)->PackedVector3Array:
 var out:=PackedVector3Array()
 if v.key in NONE:return out
 var n:=1 if v.key in SINGLE else 3
 for j in n:
  var goal:=station(v,j)
  if v.key=="coil" and j>0:
   out.append(goal)
   continue
  var height:=1.09
  if v.key=="bastion" and j==0:height=1.765
  if v.key=="hunt":height=1.712
  if v.key=="avatar":height=1.27
  if v.key=="coil" and j==0:height=1.743
  if v.key=="cavalry":height=1.354
  out.append(v.bank.on_ground(goal)+UP*height)
 return out

func station(v,j:int)->Vector3:
 var q:Vector3=v.goal
 var p:Vector3=v.origin
 var r:float=v.row.radius
 match v.key:
  "singularity":return q+X.rotated(UP,TAU*j/3.+.46)*r*.766
  "flashstep":return p.lerp(q,[.382,.741,1.][j])+Z*[-.83,1.61,-.713][j]
  "coil":
   if j==0:return q
   return preload("res://skills/retinue/python.gd").tip(v.bank,p,q,beat(v.row,j))
  "ark":return q+Vector3(-2.831+1.36*j,.0,2.162+.33*absf(j-1.))
  "beacon":return q+Vector3(.41*j,.0,(1-j)*1.14)
  "cavalry":return q+Z*1.87*(j-1)
  "howdah":return q+Vector3(-.51*j,.0,[.0,-2.1,2.13][j])
  "torrent":return q+Vector3(.61*j,.0,[.0,-.744,.654][j])
  "kitsune":return q+Vector3(-.651*j,.0,[.0,-1.54,1.61][j])
  "sovereign":return q+Vector3(.451*j,.0,[.0,-1.18,1.067][j])
  "bastion":return q+Vector3(-.316*j,.0,[.0,-.713,.737][j])
 if j:return q+Vector3(.41*j,.0,-1.361 if j==1 else 1.23)
 return q

func draw(v,points:PackedVector3Array,t:float,grip:Vector3)->void:
 for j in points.size():
  var foot:Vector3=v.bank.on_ground(points[j])
  if v.key in AID:ally(v,t,j,foot)
  else:
   var node:MeshInstance3D=v.targets[j]
   node.show()
   if v.key=="grapple":captured(v,node,t,grip,foot)
   elif v.key=="singularity":falling(v,node,t,j,foot)
   else:defender(v,node,t,j,foot)
 if v.key=="exchange":rescue(v,t)

func impact(v,j:int)->float:
 match v.key:
  "flashstep":return [.0,.537,.335][j]
  "cavalry","howdah":return beat(v.row,j)
  "coil":return beat(v.row,j)
  "sovereign":return .0 if j==0 else .139
  "kitsune":return beat(v.row,j)
 return FINISH.get(v.key,.0)

func defender(v,node:MeshInstance3D,t:float,j:int,foot:Vector3)->void:
 var age:=t-impact(v,j)
 var delay:=.0
 var pull:=1.
 var h:=1.
 var stagger:=.0
 var rot:=-PI*.5
 var size:=1.
 var heavy:bool=v.key in ["avatar","bastion","ordnance","sovereign"]
 if heavy:
  pull=2.53
  h=1.894
  delay=.061
 if v.key in ["hunt","flashstep","stillness"]:delay=.083
 if v.key=="cavalry":
  stagger=smoothstep(.0,.32,age)-smoothstep(.4,1.526,age)
  age-=2.283
 if v.key=="flashstep" and j==1:stagger=window(t,.159,.198,.251,.399)
 if v.key=="torrent":
  for i in 4:
   var wave:=t-beat(v.row,i)
   if wave>.0:stagger+=smoothstep(.0,.063,wave)*exp(-maxf(.0,wave-.051)*9.7)
 if v.key=="kitsune":
  if j:rot+=(-1. if j==1 else 1.)*window(t,-.721,-.016,.74,.967)*.832
  if j<2:
   stagger=window(age,.0,.067,.102,.388)
   age=t-beat(v.row,j+3)
 if v.key=="coil" and j==0:
  size=1.609
  pull=.0
  h=.0
  stagger=window(t,-.443,.0,.931,1.343)
  age-=.947
 var u:=clampf((age-delay)/.807,.0,1.)
 var fly:=1.-pow(1.-u,2.341)
 var dir:=Vector3(1.,0.,.42*sin(3.931*j)).normalized()
 if v.key=="cavalry":dir=-dir
 if v.key=="coil" and j:dir=Motion.direction(v.goal,foot)
 var loc:Vector3=v.bank.on_ground(foot+dir*fly*pull+X*.471*stagger)
 loc.y+=u*(1.-u)*h*2.63
 var axis:=Basis.from_euler(Vector3(-.793*sin(u*PI)-.381*stagger,rot,.31*sin(u*PI)))
 node.transform=Transform3D(axis.scaled_local(Vector3.ONE*size),loc)
 pose(v,node,t,age-delay,j,stagger)

func pose(v,node:MeshInstance3D,t:float,age:float,j:int,extra:=.0)->void:
 var hit:=smoothstep(-.027,.003,age)*(1.-smoothstep(.048,.194,age))
 var moment:=minf(.0,t)+maxf(.0,t-.258) if v.key=="stillness" else t
 var at:=60.+19.*fposmod(.437*moment+.3*j,1.)
 if age>.0:at=40.+19.*smoothstep(.0,1.07,age)
 v.roles.present(node,at,Vector3.ONE*(1.26+hit*3.1+extra*1.27))
 Mark.paint(node,4,t,.51*(hit+extra),hit)

func captured(v,node:MeshInstance3D,t:float,grip:Vector3,foot:Vector3)->void:
 var bind:=smoothstep(-.877,-.819,t)
 var raise:=window(t,-.813,-.334,-.213,.0)
 var tumble:=smoothstep(-.229,.0,t)
 var axes:=Basis.from_euler(Vector3(.591*raise+1.39*tumble,-PI*.5+.331*raise,.316*raise))
 var pivot:=Vector3(.0,1.273,.08)
 var place:=grip-axes*pivot
 place.y-=.262*tumble
 if t>=.0:
  var slide:=smoothstep(.0,.413,t)
  place=foot+X*(1.386+.43*slide)+Z*(.174*(1.-slide))
  place.y+=.246-.189*slide+.159*sin(PI*smoothstep(.0,.326,t))
  axes=Basis.from_euler(Vector3(1.39*(1.-smoothstep(.0,.803,t)),-PI*.5,.0))
 node.transform=Transform3D(axes,foot.lerp(place,bind))
 pose(v,node,t,t,0,raise)

func falling(v,node:MeshInstance3D,t:float,j:int,foot:Vector3)->void:
 var u:=smoothstep(-1.41,-.019,t)
 var p:=Star.suction(foot,v.goal,v.row.radius,t)
 var basis:=Basis.from_euler(Vector3(.47*u,-1.47+u*5.7,u*1.29))
 node.transform=Transform3D(basis.scaled_local(Vector3.ONE*(1.-.98*pow(u,2.28))),p)
 node.visible=u<.98
 pose(v,node,t,-1.,j,.0)

func ally(v,t:float,j:int,foot:Vector3)->void:
 var node:MeshInstance3D=v.roles.allies[j]
 node.show()
 var place:=foot
 var age:=t
 if v.key=="beacon":age-=beat(v.row,j)
 if v.key=="ark":
  var deck:=preload("res://skills/retinue/sky.gd").deck(v.bank,v.origin,v.goal,t,j)
  var safe:Vector3=v.origin+(foot-v.goal)*.89
  var begin:=smoothstep(-.184+.086*j,.417+.084*j,t)
  var land:=smoothstep(2.769+.081*j,3.48+.081*j,t)
  place=foot.lerp(deck,begin).lerp(v.bank.on_ground(safe),land)
  place+=UP*(1.473*sin(PI*begin)+1.196*sin(PI*land))
  age=t-2.767
 if v.key=="exchange":
  place=Star.swap(foot,v.origin,t,1.)
  node.visible=t<-.123 or t>-.033
 var hurt:=1.-smoothstep(-.034,.72,age)
 var tint:=Vector3(1.12,.75,.69).lerp(Vector3.ONE*1.54,1.-hurt)
 node.transform=Transform3D(Basis.from_euler(Vector3(.246*hurt,-1.38+.171*j,.183*hurt)),place)
 v.roles.present(node,60.+19.*fposmod(t*.432+.34*j,1.),tint)

func rescue(v,t:float)->void:
 var foe:MeshInstance3D=v.targets[0]
 foe.show()
 var attack:=window(t,-.469,.261,.31,.913)
 var recoil:=window(t,.26,.398,.489,1.716)
 foe.position=v.goal+X*(1.893-.861*attack+1.13*recoil)
 foe.rotation=Vector3(.241*attack-.471*recoil,-PI*.5,.0)
 var swing:=20.+19.*smoothstep(-.12,.589,t)
 v.roles.present(foe,swing,Vector3.ONE*(1.23+recoil))
