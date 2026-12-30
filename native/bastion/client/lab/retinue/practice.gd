# Render one instant of an order exercise. All effects can be visited out of order without hitting anything twice.
extends "res://skills/retinue/company.gd"
const X=Vector3.RIGHT
const Mark=preload("res://skills/inlay.gd")
var seats:={}
var sockets:=PackedVector3Array()

static func camera_track(v,t:float)->void:
 var lens=v.lens
 var menu=lens.menu
 var distance:=19.64 if v.key in ["ark","sovereign","howdah"] else 16.53
 var centre:=UP*1.29-X*1.31
 if v.key=="sovereign":
  centre+=UP*1.875
  distance=21.31
 if v.key=="swift":
  centre-=X*.626
  distance=18.416
 lens.place(centre,distance,26.,8.)
 lens.flash=.0
 lens.pulse=.0
 lens.inset=Vector2.ZERO
 if menu and not menu.bare and menu.tall>0.:
  lens.inset=Vector2(-.5*(menu.LEFT+16.)/menu.tall,-.057)
  lens.far*=1.+.64*(menu.LEFT+16.)/menu.wide
 lens.apply_lens(t,Vector3.ZERO,v.stage)

static func ground(b,p:Array)->Vector3:
 return b.on_ground(Vector3(p[0],.0,p[1]))

static func hero(v,start:Array,end:Array,f:float,t:float)->void:
 var point:=ground(v.bank,start)
 var step:=ground(v.bank,end)-point
 var node:MeshInstance3D=v.actor[0][0]
 node.show()
 var yaw:=atan2(step.x,step.z) if step.length_squared()>.00001 else PI*.5
 node.transform=Transform3D(Basis(UP,yaw),point+step*f)
 v.roles.present(node,19.*fposmod(.947*t,1.),Vector3.ONE*1.46)

func show_pet(v,m:Dictionary,next:Dictionary,j:int,u:float,t:float)->void:
 var socket:Vector3=v.bank.follower(v.key,m,next,u,650+j,j,t,v.hue)
 sockets[j]=socket
 if v.key!="ark" or not socket.is_finite():return
 if m.passenger!=null:seats[int(m.passenger)]=socket
 elif m.target!=null and m.pose=="Attack":seats[int(m.target)]=socket

static func disembark(b,frame:Dictionary,id:int,end:Vector3,t:float,age:float)->Vector3:
 const Flight=preload("res://skills/retinue/locomotion.gd")
 for e in frame.impacts:
  if int(e.victim)!=id:continue
  var slot:=int(e.slot)
  var start:=Flight.release_point(b,frame.members[slot],t,slot)
  var u:=clampf(age/.619,.0,1.)
  var fall:=u*u*(2.45-1.45*u)
  return start.lerp(end,fall)
 return end

func draw_target(v,c:Dictionary,next:Dictionary,f:float,t:float,j:int,frames:Array,i:int,marked:bool)->void:
 var b=v.bank
 var p:=ground(b,c.at).lerp(ground(b,next.at),f)
 if marked and c.hp:portal(b,p+UP*.042,UP,1.17,t,1.,BRASS)
 if c.role=="Missile":
  if c.hp:
   var spin:=Basis(UP,t*11.9)*Basis(X,t*7.399)
   b.emit("hostile",p+UP*2.21,spin.scaled_local(Vector3.ONE*.349),Color(t,-.21,j,1.))
   Glow.shine(b,p+UP*2.21,.51,.953,SCARLET)
  return
 var friend:bool=c.role=="Friend"
 var node:MeshInstance3D=v.roles.allies[j] if friend else v.targets[j]
 node.show()
 var age:=10.
 var tick:=0
 for at in range(i,maxi(0,i-25),-1):
  if frames[at].targets[j].hp!=frames[at-1].targets[j].hp:
   tick=at
   age=(i-at+f)*.05
   break
 if v.key=="ark":
  if seats.has(j+1):p=seats[j+1]
  elif age<.619:
   p=disembark(b,frames[tick],j+1,p,tick*.05,age)
 var flash_hit:=exp(-age*8.36)
 var rot:=.411*flash_hit
 if friend:rot=.33*(1.-float(c.hp)/c.max_hp)
 node.transform=Transform3D(Basis.from_euler(Vector3(rot,-PI*.5,.0)),p)
 var pose:float=v.idle(t+.247*j) if c.hp else 40.+19.*smoothstep(.0,1.13,age)
 v.roles.present(node,pose,Vector3.ONE*(1.26+2.7*flash_hit))
 if not friend:Mark.paint(node,4,t,.53*flash_hit,flash_hit)
