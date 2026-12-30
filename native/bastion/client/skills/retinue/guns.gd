# Slide the sleeve into battery. The shell keeps the muzzle position it had at release despite the recoil.
extends "res://skills/retinue/craft.gd"
const FLASH=Color(2.91,.887,.129)
const SHOT=Color(2.612,.298,.039)

static func barrel(p:Vector3,q:Vector3,r:float,t:float)->Transform3D:
 var d:=Motion.direction(p,q)
 var opening:=smoothstep(-1.651,-.886,t)
 var rise:=opening*(1.-smoothstep(1.297,2.513,t))
 var age:float=t-Book.ROWS.ordnance.launch
 var shock:=window(age,-.002,.089,.112,.569)
 var size:=r*1.139
 var pivot:=p+d*1.893+UP*(.463+rise*1.392)
 var delta:=q+UP*1.09-pivot
 var tilt:=asin(clampf(.19*size/maxf(.01,delta.length()),-.921,.921))
 var axis:=delta.normalized().rotated(d.cross(UP),-tilt)
 var cock:=.34*(1.-smoothstep(-1.191,-.417,t))
 var turn:=axis.rotated(d.cross(UP),cock+.089*shock).normalized()
 return face(pivot-turn*(size*.238*shock),turn,size)

static func muzzle(p:Vector3,q:Vector3,r:float)->Vector3:
 var mount:=barrel(p,q,r,Book.ROWS.ordnance.launch)
 return mount*Vector3(.0,.19,.491)

static func fire(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.ordnance
 var d:=Motion.direction(p,q)
 var mount:=barrel(p,q,r,t)
 var release:=muzzle(p,q,r)
 var age:float=t-row.launch
 var active:=life("ordnance",t,.721,.936)
 var barrel_tip:=mount*Vector3(.0,.19,.491)
 var target:=chest(q,marks)
 var k:=window(t,-.89,-.254,-.157,.014)
 b.forms.place(b,"thunderer",mount,.0,active,k)
 for i in 3:collar(b,mount,active,t,i)
 var ground:Vector3=b.on_ground(mount.origin)
 shadow(b,ground,d,r*.82,active*.81)
 print_at(b,ground,r*.83,t+row.hit,row.life,BRASS,active*.603)
 portal(b,mount*Vector3(.0,.191,-.302),d,r*.412,t,active*.87,AMBER)
 if k>.005:
  flash(b,barrel_tip,r*.69,BRASS,k)
  Glow.fireflies(b,barrel_tip,r*.56,r*.53,t+.981,1.118,BRASS,1,b.salt)
 if age<.0:return
 var u:=clampf(age/-float(row.launch),.0,1.)
 var shell:=release.lerp(target,u)
 if t<0.:
  flash(b,shell,r*.824,SHOT,1.21)
  spark(b,shell,r*.46,1.261,IVORY)
  var tail:=release.lerp(target,maxf(.0,u-.43))
  ribbon(b,shell,tail.lerp(shell,.5)+UP*.027,tail,.783,t,1.631,FLASH)
  jets(b,release,target,.941,t,u,FLASH,1.711,3)
 var axis:=(target-release).normalized()
 var push:=exp(-age*7.86)
 if age<.223:
  var frame:=Motion.along(axis*r*1.016,r*.271)
  colour(b,"vent_flash",release,frame,Color(age,b.salt%179,1.13,.0),FLASH)
  flash(b,release,r*.712,FLASH,push*1.68)
  pressure(b,release,axis,r*.596,age,.213,AMBER,1.106)
  filings(b,release,r*.593,r*.391,age,IVORY,b.salt,.89)
 if age<.683:jets(b,release,release+axis*r*.593,r*.329,age,1.,FLASH,push*.178,2)
 Impact.smoke(b,release,r*.481,r*.436,age,Impact.SUN,1.57,b.salt)
 gust(b,release,d,r*.88,age,AMBER)
 var foot:Vector3=b.on_ground(barrel(p,q,r,row.launch).origin)
 ground_dust(b,foot,r*.911,age)
 if t<.0:return
 pressure(b,target,axis,r,t,.34,AMBER,1.32)
 contact_mark(b,target,d,r,t,FLASH)
 Impact.contact(b,q,r,t,Impact.SUN,2.448,b.salt,.935,.791)
 Impact.heave(b,q,r*.56,t,b.salt)
 gust(b,target,d+UP*.572,r*1.133,t,AMBER,1.421)
 Impact.surge(b,q,r*1.147,r*.494,t,Impact.SUN,.671,b.salt)

static func collar(b,barrel_xf:Transform3D,k:float,t:float,i:int)->void:
 var age:=t+1.448-.197*i
 var lock:=smoothstep(.0,.341,age)
 var gap:=1.-lock+smoothstep(1.3,2.373,t)
 var roll:=(1. if i%2 else -1.)*4.52*lock
 var frame:=Basis(Vector3.BACK,roll)*Basis(UP,PI*.5)
 var pitch:=.472+gap*.231
 var loc:=Vector3(.0,.189,-.301+.155*i+gap*(i-1)*.316)
 var xf:=barrel_xf*Transform3D(frame.scaled_local(Vector3(.273,pitch,pitch)),loc)
 b.forms.place(b,"collar",xf,.0,k,exp(-absf(age-.31)*7.74))
 filings(b,xf.origin,1.04,.741,age-.34,BRASS,b.salt+i,.586)
