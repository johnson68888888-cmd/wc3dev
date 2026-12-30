# The charge carries all three lances past their targets, wheels with the formation and returns from the far side.
extends "res://skills/retinue/company.gd"
const Edge=preload("res://skills/edge_track.gd")
const SPEED=9.19
const REACH=2.857
const GALLOP=3.127

static func line(p:Vector3,q:Vector3,r:float,i:int)->Vector3:
 return q+Motion.direction(p,q).cross(UP)*(i-1)*r*.656

static func course(point:Vector3,d:Vector3,u:float,range_m:float)->Vector3:
 var epoch:float=Book.ROWS.cavalry.after[2]
 var pivot:=epoch*.5+REACH/SPEED
 var t:=u-pivot
 var v:=clampf(t/1.039,-1.,1.)
 var bend:=absf(t)-.69
 var yaw:=v*PI
 var arc:=(1.482+.264*cos(yaw))*sin(yaw)
 var s:=(pivot-.69)*SPEED-REACH
 if bend<.0:s+=SPEED*.69*2./PI*cos(t/.69*PI*.5)
 else:s-=bend*SPEED
 var offset:=arc-.487*clampf(t/.548,-1.,1.)
 # Pass the summoner's flank going out and coming home. All three riders keep their formation.
 var flank:=smoothstep(.389,.924,-s/maxf(1.,range_m))
 return point+d*s+d.cross(UP)*(offset-4.09*flank)

static func run(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var d:=Motion.direction(p,q)
 var distance:=p.distance_to(q)
 var k:=life("cavalry",t,.623,.936)
 var row:Dictionary=Book.ROWS.cavalry
 for i in 3:
  var mark:=chest(line(p,q,r,i)+UP*.26,marks,i)
  var point:Vector3=b.on_ground(mark)
  var time:=t-beat(row,i)
  var spot:Vector3=b.on_ground(course(point,d,time,distance))
  var direction:=Motion.direction(course(point,d,time-.024,distance),course(point,d,time+.024,distance))
  var bank:=.197*sin(PI*smoothstep(.767,2.106,time))
  var xf:=face(spot,direction,1.,bank)
  var second:float=time-row.after[2]
  var age:=second if time>1.37 else time
  var u:=fposmod((time+.194)*SPEED/GALLOP,1.)
  var lower:=window(age,-.634,-.221,.136,.639)
  var hot:=window(age,-.326,-.057,.0,.171)
  var tip:=member(b,"cavalry",xf,"Walk",u,k,lower,mark,hot,time)
  Glow.shine(b,tip,.413,hot*.87,BRASS)
  jets(b,tip-direction*2.19,tip,.18,age,1.,IVORY,hot,3)
  if age>-.017:
   contact_mark(b,mark,direction,r*.57,age,BRASS)
   gust(b,mark,direction,r*.841,age,AMBER)
  hooves(b,point,d,time,i,distance)
  portal(b,course(point,d,-.831,distance)+UP*1.18,d,r*.648,t,window(time,-1.46,-1.113,-.84,-.566)*.688,AMBER)

static func hooves(b,p:Vector3,d:Vector3,t:float,i:int,distance:float)->void:
 if b.distant:return
 var period:=GALLOP/SPEED*.5
 var n:=floori((t-.023*i)/period)
 for j in 5:
  var t0:=(n-j)*period+.023*i
  if t0< -1.247:continue
  var foot:=course(p,d,t0,distance)
  var dir:=Motion.direction(foot,course(p,d,t0+.056,distance))
  Impact.smoke(b,b.on_ground(foot),.926,.849,t-t0,Impact.SUN,.817,b.salt+7*i+j)
  if j<3:Edge.scuff(b,foot,dir,.743,t-t0,.515,AMBER)

static func march(p:Vector3,q:Vector3,t:float)->Vector3:
 var u:=clampf((t+1.796)/5.917,.0,1.)
 var x:=u*u*(3.-2.*u)
 return p.lerp(q,.109+.346*x)-Motion.direction(p,q).cross(UP)*1.123

static func advance(t:float)->float:
 var u:=clampf((t+1.796)/5.917,.0,1.)
 return fposmod(.139+u*u*(3.-2.*u)*1.956,1.)

static func siege(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.howdah
 var k:=life("howdah",t,.923,.794)
 var pos:=march(p,q,t)
 var body:=face(b.on_ground(pos),Motion.direction(p,q),1.)
 var at:float=b.forms.time("elephant","Walk",advance(t))
 var frame:=body.scaled_local(Vector3.ONE*SIZE.howdah)
 var target:=chest(q,marks)
 var now:=t
 for i in 3:
  var age:=t-beat(row,i)
  var next:=chest(q,marks,i)
  var pivot:=smoothstep(-1.126,-.618,age)
  target=target.lerp(next,pivot)
  if age>=-1.115:now=age
  if age>=row.launch and age<1.21:bolt(b,p,q,r,age,next,i,k)
 var hot:=exp(-absf(now-row.launch)*9.37)
 b.forms.place(b,"elephant",frame,at,k,hot*.21)
 shadow(b,pos,frame.basis.z,3.79,k*.84)
 var phase:=clampf(.6+(now-row.launch)/1.246,.0,1.)
 var muzzle:=crossbow(b,frame,at,k,target,phase,hot)
 if now<row.launch:Glow.shine(b,muzzle,.384,phase*.94,BRASS)
 for j in 10:
  var foot:=j*.458-1.629
  var spot:=march(p,q,foot)+body.basis.x*(.484 if j%2 else -.484)
  ground_dust(b,spot,.886,t-foot)

static func release(b,p:Vector3,q:Vector3,target:Vector3,i:int)->Vector3:
 var row:Dictionary=Book.ROWS.howdah
 var t:float=beat(row,i)+row.launch
 var pos:=march(p,q,t)
 var root:=face(b.on_ground(pos),Motion.direction(p,q),SIZE.howdah)
 var at:float=b.forms.time("elephant","Walk",advance(t))
 var axis:=turret(b,root,at,target,.0)
 return axis*Vector3(.0,.201,.465)

static func bolt(b,p:Vector3,q:Vector3,r:float,t:float,target:Vector3,i:int,k:float)->void:
 var start:=release(b,p,q,target,i)
 var u:=clampf(1.+t/.263,.0,1.)
 var line:=(target-start).normalized()
 var point:=start.lerp(target,u)
 var age:=t+.263
 var strength:=exp(-age*14.)
 var visible:=k*(1.-smoothstep(.017,.158,t))
 if visible>.0:
  b.forms.place(b,"bolt",hold(point,point+line,2.087,.5),.0,visible)
  jets(b,start,target,.649,t,u,AMBER,visible*.967,3)
 flash(b,start,r*.628,AMBER,strength)
 gust(b,start,line,r*.43,age,IVORY)
 if t<0.:return
 contact_mark(b,target,line,r*.74,t,BRASS)
 gust(b,target,line+UP*.39,r,t,AMBER)
 Edge.puncture(b,target,line,r*.56,t,BRASS)
 ground_dust(b,target,r*.58,t+.042)
