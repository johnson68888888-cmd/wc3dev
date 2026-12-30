# Consume consecutive combat samples directly in the world. Presentation never edits a target or advances time.
extends "res://skills/retinue/locomotion.gd"
const STRIKE_HEIGHT={"swift":2.21,"hunt":1.36,"bastion":1.765,"sovereign":.0}
const COLOURS={"bastion":AMBER,"hunt":MOON,"kitsune":ROSE,"coil":SEA,"cavalry":BRASS,
 "howdah":AMBER,"swift":MOON,"sovereign":SEA,"beacon":IVORY,"ark":MOON}

static func submit(b,key:String,m:Dictionary,next:Dictionary,u:float,id:int,j:int,t:float,color:Color)->Vector3:
 if is_same(m,next):u=.0
 var show:=lerpf(m.show,next.show,u)
 if show<=.001:return Vector3.INF
 b.tint=color
 b.salt=posmod(id,65521)
 var p:=track(b,m,next,u)
 var yaw:=heading(m,next,u)
 b.distant=b.use_lod(p,SIZE[key])
 var size:float=1.+.039*lerpf(m.trophies,next.trophies,u) if key=="sovereign" else (CARRIER if key=="ark" else 1.)
 var pose:=banked(key,p,yaw,size,roll(m,next,u),t,j)
 var idle:=fposmod(t*float(IDLE.get(key,.417))+.177*j,1.)
 var walk:=stride(b,key,metres(m,next,u),t,j)
 var gait:=smoothstep(.0,1.,lerpf(m.gait,next.gait,u))
 if key in FLY:
  shadow(b,pose.origin,pose.basis.z,SIZE[key]*size*.712,.438*show)
  gait=1.
 var first:=cue(m)
 var last:=cue(next)
 var action:=first
 var start:=progress(m)
 var end:=progress(next)
 var phase:=lerpf(start,end,u)
 if first!=last:
  if first in ["Walk","Idle"] or start>.982:
   action=last
   phase=end*u
  else:
   var home:=.0 if first=="Attack" and start<.54 else 1.
   phase=lerpf(start,home,smoothstep(.0,1.,u))
 var body:=support(key,action,phase)
 var motion:=Vector4(idle,(1.-gait)*(1.-body),walk,gait*(1.-body))
 if body<.0001 and action in ["Walk","Idle"]:
  action="Idle" if gait<.99999 else "Walk"
  phase=idle if action=="Idle" else walk
  motion=Vector4(.0,.0,walk,gait) if gait<.99999 else Vector4.ZERO
 if key in FLY and action=="Die":pose=land(b,key,pose,p,yaw,phase,size)
 var source:=next if first!=action and last==action else m
 var aim:=p+pose.basis.z*6.+UP*2.751
 if action=="Attack" and (source.target!=null or source.has("release")):
  aim=goal(b,source,p,yaw)
  if m.aim!=next.aim or next.has("release") or m.has("release"):
   if m.target==next.target or (first=="Attack" and last=="Attack"):
    aim=aim.lerp(goal(b,next,p,yaw),u)
  aim+=UP*float(STRIKE_HEIGHT.get(key,1.113))
 var socket:=perform(b,key,source,pose,aim,action,phase,motion,show,id,j,t)
 if not b.distant:tracks(b,key,pose,m,next,u,walk,show*gait*(1.-body),COLOURS[key])
 return socket

static func perform(b,key:String,m:Dictionary,pose:Transform3D,aim:Vector3,action:String,phase:float,
 motion:Vector4,show:float,id:int,j:int,t:float)->Vector3:
 var attack:=action=="Attack"
 var active:=window(phase,.03,.485,.569,.94) if attack else .0
 var variant:=float(j%2) if key=="hunt" else (.11+.856*active if key=="cavalry" else .0)
 var swing:=phase
 var p:=pose.origin
 if key=="howdah":
  var front:=p+pose.basis.z*7.+UP*2.531
  aim=front.lerp(aim,window(phase,.0,.377,.606,1.) if attack else .0)
 if attack:
  if key=="hunt":pose.basis=pose.basis.slerp(face(p,pose.basis.z,1.).basis,active)
  if key=="howdah":swing=clampf(phase*1.44,.0,1.)
  if key=="bastion":swing=.442*phase/.54 if phase<.54 else .442+.558*(phase-.54)/.46
  if key=="hunt":swing=.49*phase/.54 if phase<.54 else .49+.51*(phase-.54)/.46
  if key=="coil":
   action="Seize"
   var wound:=window(phase,.035,.448,.559,.997)
   var centre:Vector3=b.on_ground(aim)+pose.basis.z*(.149*SIZE.coil)
   pose.origin=p.lerp(centre,wound)-UP*coil_descent(b,action,phase,wound,motion)
  if key in STRIKE_HEIGHT:pose=lunge(b,key,pose,aim,active)
 var socket:=member(b,key,pose,action,swing,show,variant,aim,active*.735,t,motion)
 if key in FLY and not b.distant and socket.is_finite():
  wing_light(b,key,pose,action,swing,motion,t,smoothstep(.167,.797,show)*(.59+active),COLOURS[key])
 if attack and socket.is_finite() and not m.has("release"):
  if key=="kitsune":socket=fire_source(b,pose,swing,motion,phase,id)
  windup(b,key,socket,aim,phase,active,t)
  if not b.distant:accent(b,key,pose,socket,phase,active,j,t)
 if action=="Arrive":portal(b,p+UP*.056,UP,1.54,t,show*(1.-show)*4.,COLOURS[key])
 if key=="ark" and socket.is_finite():
  var deck:=seat(pose,socket)
  if m.passenger!=null:return deck
  if attack:return ground(b,m.aim).lerp(deck,smoothstep(.238,.54,phase))
 return socket

# Keep feet on the ground. The body turns to put an asymmetric horn or muzzle on the centre line.
static func lunge(b,key:String,root:Transform3D,aim:Vector3,amount:float)->Transform3D:
 var u:=.442 if key=="bastion" else (.49 if key=="hunt" else .54)
 if key=="hunt":
  var forward:=Motion.direction(root.origin,aim)
  var turn:=root.basis.z.signed_angle_to(forward,UP)
  root.basis=Basis(UP,turn*amount*amount)*root.basis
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
  if key=="hunt":
   # Keep the planted paw still as the head sweeps across the centre line.
   offset=Motion.direction(root.origin,aim)*Vector2(pin.x,pin.z).length()*unit
 var shift:=aim-offset-root.origin
 if key!="swift":shift.y=.0
 root.origin+=shift.limit_length(1.661 if key=="swift" else .91)*amount
 return root

static func fire_source(b,pose:Transform3D,swing:float,motion:Vector4,phase:float,id:int)->Vector3:
 var at:float=b.forms.time("fox","Attack",swing)
 var frame:=pose.scaled_local(Vector3.ONE*SIZE.kitsune)
 var mix:Vector4=b.forms.layers("fox",motion)
 var tip:=attach(b,"fox",frame,at,"Silk"+str(id%9),mix)
 var k:=window(phase,.03,.191,.35,.68)
 Glow.shine(b,tip,.39,k,ROSE)
 if not b.distant:
  for offset in [1,8]:
   var at_tip:=attach(b,"fox",frame,at,"Silk"+str((id+offset)%9),mix)
   var u:=smoothstep(.0,.34,phase)
   Glow.line(b,at_tip,tip,.316,phase,u,IVORY,.324,k*.534)
 return tip

static func windup(b,key:String,grip:Vector3,aim:Vector3,phase:float,k:float,t:float)->void:
 var dye:Color=COLOURS[key]
 if key in ["beacon","kitsune"]:
  var start:=grip
  var u:=smoothstep(.186,.54,phase)
  jets(b,start,aim,.48,t,u,dye,k)
  Glow.shine(b,start.lerp(aim,u),.61,k,dye)
 if key=="howdah" and phase>=DRAW and phase<.54:
  var head:=grip.lerp(aim,shoot(inverse_lerp(DRAW,.54,phase)))
  var arrow:=hold(head,head+aim-grip,BOLT,.5)
  b.forms.place(b,"bolt",arrow,.0,1.,k)
  Glow.line(b,grip,head,.465,t,1.,AMBER,.0,k*.541)
 if key in ["sovereign","cavalry"] and k>.056:
  Glow.shine(b,grip,.682,k*.831,dye)

# The gesture drives the light on the moving part. Only a confirmed impact can disturb a target.
static func accent(b,key:String,root:Transform3D,tip:Vector3,phase:float,k:float,j:int,t:float)->void:
 var edge_light:=window(phase,.241,.478,.54,.711)
 if edge_light<.003:return
 var d:=root.basis.z
 match key:
  "bastion","cavalry","hunt":
   var dye:Color=COLOURS[key]
   if key=="hunt" and j%2==0:dye=AMBER
   var size:=1.46 if key=="cavalry" else .841
   var base:=tip-d*size
   var mid:=tip-d*size*.49+UP*(.144 if key=="bastion" else .053)
   ribbon(b,tip,mid,base,.176,t,.848*edge_light,dye,j)
   Glow.shine(b,tip,.424,k*edge_light*.78,dye)
  "sovereign":
   var frame:=root.scaled_local(Vector3.ONE*SIZE.sovereign)
   var prev:=prior(b,frame,phase-.047)
   var start:=prior(b,frame,phase-.094)
   ribbon(b,tip,prev,start,.418,t,edge_light*1.413,SEA,j)
  "coil":
   var at:float=b.forms.time("serpent","Seize",phase)
   var frame:=root.scaled_local(Vector3.ONE*SIZE.coil)
   var tail:=attach(b,"serpent",frame,at,"Spine38")
   Glow.shine(b,tail,.533,edge_light*.61,SEA)
  "howdah":
   var v:=inverse_lerp(DRAW,.54,phase)
   if v>=.0 and v<1.:pressure(b,tip,d,.867,v,1.,BRASS,.732)

static func prior(b,frame:Transform3D,phase:float)->Vector3:
 var at:float=b.forms.time("ossuary","Attack",phase)
 return edge(frame,attach(b,"ossuary",frame,at,"Grip1"),phase)*UP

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
 if heavy:
  ground_dust(b,at,1.481,age)
  pressure(b,at,d+UP*.215,1.922,age,.327,dye,.628)
 if key=="hunt":
  var side:=-1. if int(e.slot)%2 else 1.
  var claw:=UP*.749+d.cross(UP)*side
  sweep(b,at-d*.905,d,claw,.905,age,MOON if side<.0 else AMBER,.918,.474)
 if key=="coil":gust(b,at,d+UP*.31,1.082,age,dye,.632)
