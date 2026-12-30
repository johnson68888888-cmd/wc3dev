# Consume consecutive combat samples directly in the world. Presentation never edits a target or advances time.
extends "res://skills/retinue/company.gd"
const HEIGHT={"swift":2.21,"beacon":2.23,"ark":2.38}
const STRIKE_HEIGHT={"swift":2.21,"hunt":1.36,"bastion":1.765,"sovereign":.0}
const COLOURS={"bastion":AMBER,"hunt":MOON,"kitsune":ROSE,"coil":SEA,"cavalry":BRASS,
 "howdah":AMBER,"swift":MOON,"sovereign":SEA,"beacon":IVORY,"ark":MOON}


static func ground(b,at:Array)->Vector3:
 return b.on_ground(Vector3(at[0],.0,at[1]))

static func submit(b,key:String,m:Dictionary,next:Dictionary,u:float,id:int,j:int,t:float,color:Color)->Vector3:
 var show:=lerpf(m.show,next.show,u)
 if show<=.001:return Vector3.INF
 b.tint=color
 b.salt=posmod(id,65521)
 var p:=ground(b,m.at).lerp(ground(b,next.at),u)
 var yaw:=lerp_angle(m.yaw,next.yaw,u)
 var phase:float=m.phase
 if m.pose==next.pose:
  phase=lerpf(phase,next.phase+(1. if next.phase<phase else .0),u)
  if phase>1.:phase-=1.
 if m.pose=="Walk":
  var stride:float=b.forms.specs[BODIES[key]].stride
  if stride>.0:phase=fposmod(lerpf(m.metres,next.metres,u)/(stride*SIZE[key]),1.)
 var aim:=ground(b,m.aim)+UP*float(STRIKE_HEIGHT.get(key,1.113))
 var size:float=1.+.039*m.trophies if key=="sovereign" else (.698 if key=="ark" else 1.)
 if key in HEIGHT:
  p+=UP*(HEIGHT[key]+.146*sin(4.61*t+2.334*j))
  shadow(b,p,Vector3.BACK.rotated(UP,yaw),SIZE[key]*size*.712,.438*show)
 if key=="coil" and m.pose=="Attack":
  p=p.lerp(ground(b,m.aim)+Vector3.BACK.rotated(UP,yaw)*.841-UP*.307,window(phase,.06,.436,.674,.998))
 var pose:=Transform3D(Basis(UP,yaw).scaled_local(Vector3.ONE*size),p)
 var attack:bool=m.pose=="Attack"
 var active:=window(phase,.03,.485,.569,.94) if attack else .0
 var variant:=float(j%2) if key=="hunt" else (.11+.856*active if key=="cavalry" else .0)
 var swing:=phase
 if attack:
  if key=="howdah":swing=clampf(phase*1.44,.0,1.)
  if key=="bastion":swing=.45*phase/.54 if phase<.54 else .45+.55*(phase-.54)/.46
  if key in STRIKE_HEIGHT:pose=lunge(b,key,pose,swing,aim,active)
 if m.target==null:aim=p+pose.basis.z*6.+UP*2.751
 var socket:Vector3=b.companion(key,pose,m.pose,swing,id,show,variant,aim,active*.735,t,color)
 if attack and socket.is_finite():windup(b,key,p,socket,aim,phase,active,t)
 if m.pose=="Arrive":portal(b,p+UP*.056,UP,1.54,t,show*(1.-show)*4.,COLOURS[key])
 if key=="ark" and socket.is_finite():
  var deck:=socket-pose.basis*Vector3(.0,.04,-.034)*SIZE.ark
  if m.passenger!=null:return deck
  if attack:return ground(b,m.aim).lerp(deck,smoothstep(.238,.54,phase))
 return socket

# Keep feet on the ground. The body turns to put an asymmetric horn or muzzle on the centre line.
static func lunge(b,key:String,root:Transform3D,u:float,aim:Vector3,amount:float)->Transform3D:
 var mesh:String=BODIES[key]
 var at:float=b.forms.time(mesh,"Attack",u)
 var unit:float=SIZE[key]
 var offset:Vector3
 if key=="sovereign":
  var frame:=root.scaled_local(Vector3.ONE*unit)
  var grip:=attach(b,mesh,frame,at,"Grip1")
  offset=edge(frame,grip,u)*UP-root.origin
 else:
  var pin:Vector3=b.forms.socket(mesh,"Beak" if key=="swift" else "Head",at)
  root.basis*=Basis(UP,-atan2(pin.x,pin.z)*amount)
  offset=root.basis*pin*unit
 var shift:=aim-offset-root.origin
 if key!="swift":shift.y=.0
 root.origin+=shift.limit_length(1.661 if key=="swift" else .91)*amount
 return root

static func windup(b,key:String,p:Vector3,grip:Vector3,aim:Vector3,phase:float,k:float,t:float)->void:
 var dye:Color=COLOURS[key]
 if key in ["beacon","kitsune"]:
  var start:=p+UP*1.38 if key=="kitsune" else grip
  var u:=smoothstep(.186,.54,phase)
  jets(b,start,aim,.48,t,u,dye,k)
  Glow.shine(b,start.lerp(aim,u),.61,k,dye)
 if key=="howdah" and phase>=.419 and phase<.54:
  var head:=grip.lerp(aim,inverse_lerp(.419,.54,phase))
  var arrow:=hold(head,head+aim-grip,2.056,.97)
  b.forms.place(b,"bolt",arrow,.0,1.,k)
  Glow.line(b,grip,head,.465,t,1.,AMBER,.0,k*.541)
 if key in ["sovereign","cavalry"] and k>.056:
  Glow.shine(b,grip,.682,k*.831,dye)


static func contact(b,e:Dictionary,age:float,id:int,color:Color)->void:
 var key:String=e.kind
 if key not in BODIES or age<.0 or age>.84:return
 b.equip(key)
 b.tint=color
 b.salt=posmod(id,65521)
 b.distant=b.world.cam.position.distance_squared_to(ground(b,e.contact))>1521.
 var at:=ground(b,e.contact)+UP*float(STRIKE_HEIGHT.get(key,1.113))
 var start:=ground(b,e.origin)
 var dye:Color=COLOURS[key]
 var d:=Motion.direction(start,at)
 if key in ["beacon","ark"]:
  var end:=ground(b,e.destination)
  flash(b,end+UP*.977,1.543,dye,exp(-age*4.3))
  Glow.fireflies(b,end,1.05,1.67,age,1.073,dye,1,b.salt)
  if key=="ark":jets(b,end+UP*4.41,end+UP,1.15,age,1.,dye,exp(-age*4.))
  return
 var heavy:bool=key in ["sovereign","bastion","howdah"]
 if key=="sovereign":at+=UP*.196
 contact_mark(b,at,d,1.96 if heavy else 1.041,age,dye)
 if heavy:ground_dust(b,at,1.481,age)
