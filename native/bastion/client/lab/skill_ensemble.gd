# Actor sockets, intercepted strokes and reactions for the eight large casts on the skill shelf.
extends RefCounted
const Score=preload("res://skills/sequence.gd")
const Book=preload("res://skills/book.gd")
const UP=Vector3.UP
const HEAT=[.27,.51,.89]
const SAMPLES={"tempest":[.038,1.56],"glacier":[.86,2.43],"firestorm":[1.37,2.09],
 "gate":[1.38,2.91],"briar":[1.71,3.2],"rift":[.21,1.52],"seraph":[.73,2.97],"bloodmoon":[.61,2.28]}
var swing:Array[Quaternion]=[]
var pivot:Vector3
var marks:=PackedVector3Array()
const Edge=preload("res://skills/edge_track.gd")
const Rift=preload("res://skills/rift.gd")
var path:=PackedVector3Array()

func setup(info:Dictionary)->void:
 pivot=Vector3(info.pivot[0],info.pivot[1],info.pivot[2])
 for a in info.cuts:swing.append(Quaternion(a[0],a[1],a[2],a[3]).normalized())

func prime(bank,p:Vector3,q:Vector3)->void:
 for key in SAMPLES:
  for age in SAMPLES[key]:
   bank.cast(key,p,q,.64,Book.ROWS[key].hit+age,83)

func select_cast(view)->void:
 var key:String=view.key
 var r:float=view.row.radius
 for pair in view.actor:
  for part in pair:part.hide()
 view.actor[0][0].show()
 view.actor[0][1].visible=key=="rift"
 marks.clear()
 path.clear()
 for j in 3:
  var unit:MeshInstance3D=view.targets[j]
  unit.visible=key not in ["gate","seraph"]
  var pos:=Score.root(view.bank,view.goal,r,j)
  match key:
   "seraph":
    pos=view.bank.on_ground(view.goal+Vector3(.56 if j==1 else -.73,0.,(j-1)*r*.611))
   "firestorm":
    pos=view.bank.on_ground(Score.path(view.origin,view.goal,HEAT[j])+Vector3.BACK*(.47 if j%2 else -.57))
   "briar":pos=view.bank.on_ground(view.goal.lerp(pos,.84))
   "rift":
    var pane:=Rift.plane(Rift.Motion.direction(view.origin,view.goal))
    var offset:Vector3=pane.x*(j-1)*.427+pane.z*[.091,-.109,.083][j]
    pos=view.bank.on_ground(view.goal+offset*r)
  if key!="gate":marks.append(pos+UP*(1.04 if key=="seraph" else 1.123))

func blade(view,f:float,body:Transform3D)->Transform3D:
 var n:float=clampf(f-view.moves.rift.offset,.0,swing.size()-1.)
 var idx:=int(n)
 var turn:=Basis(swing[idx].slerp(swing[mini(idx+1,swing.size()-1)],n-idx))
 # Interpolate around the moving grip. Interpolating two world origins makes a fast swing leave the palm.
 var hand:Vector3=view.roles.at(view.hands,f)
 return body*Transform3D(turn,hand-turn*pivot)

func arc(view,t:float,base:Transform3D)->void:
 if t<-.13 or t>view.row.after[-1]+.14:
  path.clear()
  return
 path.resize(2*Edge.FRAMES)
 for i in Edge.FRAMES:
  var at:=t-(i+1)*Edge.STEP
  var f:float=view.roles.frame(view,at)
  var xf:=blade(view,f,base)
  path[2*i]=xf*view.grips[-1]
  path[2*i+1]=xf*view.points[-1]

func draw_at(view,t:float,time:float)->void:
 var r:float=view.row.radius
 var key:String=view.key
 var pose:float=view.roles.frame(view,t)
 var body:MeshInstance3D=view.actor[0][0]
 var pos:Vector3=view.origin
 if key=="seraph":pos+=UP*Score.climb(t)
 body.transform=Transform3D(Basis(UP,PI*.5),pos)
 var pulse:=exp(-absf(t)*5.1)
 var tint:=Vector3.ONE*(1.49+.47*pulse)
 if key=="bloodmoon":tint*=Vector3(1.37,.76,.81)
 view.roles.present(body,pose,tint)
 var hand:Vector3=body.transform*view.roles.at(view.hands,pose)
 var other:Vector3=body.transform*view.roles.at(view.roles.palm,pose)
 if key=="rift":
  var sword:MeshInstance3D=view.actor[0][1]
  arc(view,t,body.transform)
  sword.transform=blade(view,pose,body.transform)
  hand=sword.transform*view.grips[-1]
  other=sword.transform*view.points[-1]
  view.roles.present(sword,view.grips.size()-1.,tint)
  sword.material_override.set_shader_parameter("glow_power",1.6+3.*pulse)
 if key=="seraph":other=pos+UP*1.414-Vector3.RIGHT*.13
 view.bank.cast(key,view.origin,view.goal,r,time,73,view.hue,-1.,hand,other,marks,"",PackedVector3Array(),path)
 if key=="gate":return
 for i in 3:
  if key=="seraph":receive(view,t,i)
  else:motion(view,t,i)

func receive(view,t:float,i:int)->void:
 var actor:MeshInstance3D=view.roles.allies[i]
 var a:float=t-view.row.after[i]
 var hurt:=1.-smoothstep(-.01,.63,a)
 var pulse:=smoothstep(-.079,.0,a)*exp(-maxf(0.,a)*3.47)
 actor.position=marks[i]-UP*1.04
 actor.rotation=Vector3(.31*hurt-.12*pulse,1.48+.41*(i-1),.09*hurt)
 var pose:=60.+19.*fposmod(.38*t+.4*i,1.)
 view.roles.present(actor,pose,Vector3.ONE*(1.66-.89*hurt)+Vector3(2.72,2.312,.91)*pulse)

func motion(view,t:float,i:int)->void:
 var key:String=view.key
 var unit:MeshInstance3D=view.targets[i]
 var row:Dictionary=view.row
 var src:=marks[i]-UP*1.123
 var end:float=t-row.after[-1]
 var pose:=60.+19.*fposmod(t*.491+.31*i,1.)
 var tint:=Vector3.ONE
 unit.position=src
 unit.rotation=Vector3(0.,-1.58+.28*(i-1),0.)
 match key:
  "glacier":
   var frozen:=Score.frozen(view.goal,src,row.radius)
   var frost:=smoothstep(frozen,frozen+.233,t)*(1.-smoothstep(.0,.67,end))
   var frame:=minf(t,frozen+.09)+maxf(.0,end)
   pose=60.+19.*fposmod(frame*.491+.31*i,1.)
   unit.rotation.x=-.19*frost
   tint=tint.lerp(Vector3(.18,1.73,3.6),frost)
   if end>=.0:pose=40.+19.*smoothstep(.0,.88,end)
  "rift":
   tint=stagger(unit,key,t,row,i)
   if end>=.0:
    var u:=clampf((end-.027)/(.347+.036*i),.0,1.)
    var line:=Rift.recoil(view.origin,view.goal,marks[i])
    unit.position=view.bank.on_ground(src+line*(2.-u)*u*1.69)+UP*2.812*u*(1.-u)
    unit.rotation.x-=.578*sin(PI*u)
    pose=40.+19.*smoothstep(.027,.57,end)
  "tempest":
   tint=stagger(unit,key,t,row,i)
   if end>=.0:
    unit.position=view.bank.on_ground(src+Vector3.RIGHT*.67*smoothstep(0.,.39,end))
    unit.position.y+=.71*sin(PI*smoothstep(.0,.36,end))
    pose=40.+19.*smoothstep(.0,1.11,end)
  "firestorm":
   tint=toss(view,unit,src,t,i)
   if end>=.0:pose=40.+19.*smoothstep(.0,1.28,end)
  "briar":
   var lock:=smoothstep(.19,row.after[0],t)*(1.-smoothstep(.0,.61,end))
   unit.rotation.x=.102*lock+.084*lock*sin(13.72*t)
   pose=lerpf(pose,69.+5.*sin(9.87*t+i),lock)
   tint=Vector3(1.758,1.647,1.17)*lock+Vector3.ONE*(1.-lock)
  "bloodmoon":
   var draw:float=t-row.after[i]
   var pull:=smoothstep(-.882,-.18,draw)*(1.-smoothstep(.0,.23,draw))
   unit.rotation.x=-.227*pull
   tint=Vector3(1.+2.*pull,1.-pull*.72,1.-pull*.67)
   if draw>=.0:pose=40.+19.*smoothstep(.0,1.17,draw)
 view.roles.present(unit,pose,tint*1.361)

func stagger(node:MeshInstance3D,key:String,t:float,row:Dictionary,i:int)->Vector3:
 var k:=.0
 var a:=.0
 for j in 4:
  if key=="tempest" and j!=i and j!=3:continue
  var u:=t-Score.beat(row,j)
  if key=="rift" and j<3:u*=2.23
  k=maxf(k,smoothstep(-.003 if key=="rift" else -.017,.0,u)*(1.-smoothstep(.0,.257,u)))
  a+=sin(PI*smoothstep(.0,.328,u))*(1. if j%2 else -1.)
 node.rotation.x=-.28*k
 node.rotation.z=.22*a
 var flash:=Vector3(.37,2.72,5.76) if key=="tempest" else Vector3(3.62,.81,4.17)
 return Vector3.ONE+flash*k

func toss(view,node:MeshInstance3D,src:Vector3,t:float,i:int)->Vector3:
 var end:float=view.row.after[-1]
 var age:float=t-HEAT[i]*end
 if age<0.:return Vector3.ONE
 var lift:=smoothstep(.0,.35,age)
 var u:=smoothstep(.0,.96,t-end)
 var angle:=minf(age,1.69)*6.92+i*2.37
 var axis:=Vector3(cos(angle),0.,sin(angle))
 var pos:Vector3=Score.path(view.origin,view.goal,Score.swept(t))+axis*view.row.radius*(.63+.41*u)
 node.position=view.bank.on_ground(src.lerp(pos,lift))
 node.position.y+=lift*(1.-u)*(2.137+i*.68+2.48*u)
 node.rotation=Vector3(-1.06*lift*(1.-u),-1.58+angle*lift,.78*lift*(1.-u))
 return Vector3(1.78,.757,.348)
