# The charge carries all three lances past their targets, wheels with the formation and returns from the far side.
extends "res://skills/retinue/company.gd"
const Edge=preload("res://skills/edge_track.gd")
const SPEED=9.19
const REACH=2.857
const RATE=60
const BASE=2*RATE
static var paths:Dictionary[float,PackedFloat32Array]={}
static var last_span:=-1.
static var track:=PackedFloat32Array()

static func line(p:Vector3,q:Vector3,r:float,i:int)->Vector3:
 return q+Motion.direction(p,q).cross(UP)*(i-1)*r*.656

static func course(point:Vector3,d:Vector3,u:float,range_m:float)->Vector3:
 var epoch:float=Book.ROWS.cavalry.after[2]
 var pivot:=epoch*.5+REACH/SPEED
 var t:=u-pivot
 var v:=clampf(t/1.039,-1.,1.)
 var bend:=absf(t)-.69
 var v2:=v*v
 var yaw:=v*PI*(1.+v2*(1.375+v2*(-2.25+.875*v2)))
 var arc:=(1.482+.264*cos(yaw))*sin(yaw)
 var s:=(pivot-.69)*SPEED-REACH
 if bend<.0:s+=SPEED*.69*2./PI*cos(t/.69*PI*.5)
 else:s-=bend*SPEED
 var offset:=arc-.487*sin(PI*.5*clampf(t/.79,-1.,1.))
 # Pass the summoner's flank going out and coming home. All three riders keep their formation.
 # Saddle height differs on the return lead. Meet the same mark with both grips still on the shaft.
 s+=-.025+.133*smoothstep(.48,1.982,u)
 var v1:=clampf((-s/maxf(1.,range_m)-.361)/.852,.0,1.)
 var flank:=v1*v1*v1*(10.+v1*(6.*v1-15.))
 return point+d*s+d.cross(UP)*(offset-4.09*flank)

# Different formations may charge at different ranges in the same frame. Reuse their exact distance samples.
# Each table costs 421 floats. Evict the oldest before retaining more than 16.
static func measure(span:float)->void:
 if span==last_span:return
 last_span=span
 if paths.has(span):
  track=paths[span]
  return
 track=PackedFloat32Array()
 track.resize(7*RATE+1)
 track[0]=.0
 var prev:=course(Vector3.ZERO,Vector3.BACK,-2.,span)
 for i in range(1,track.size()):
  var pos:=course(Vector3.ZERO,Vector3.BACK,float(i-BASE)/RATE,span)
  track[i]=track[i-1]+pos.distance_to(prev)
  prev=pos
 if paths.size()>=16:paths.erase(paths.keys()[0])
 paths[span]=track

static func distance_run(t:float)->float:
 var at:=clampf(t*RATE+BASE,.0,track.size()-1.001)
 var i:=floori(at)
 return lerpf(track[i],track[i+1],at-i)-track[BASE]

static func cavalry_at(b,point:Vector3,d:Vector3,time:float,span:float)->Transform3D:
 var spot:Vector3=b.on_ground(course(point,d,time,span))
 var direction:=Motion.direction(course(point,d,time-.037,span),course(point,d,time+.037,span))
 var bank:=.164*sin(PI*smoothstep(.767,2.106,time))
 return face(spot,direction,1.,bank)

static func run(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var d:=Motion.direction(p,q)
 var distance:=p.distance_to(q)
 measure(distance)
 var stride_length:float=b.forms.specs.charger.stride*SIZE.cavalry
 var k:=life("cavalry",t,.623,.936)
 var row:Dictionary=Book.ROWS.cavalry
 for i in 3:
  var mark:=chest(line(p,q,r,i)+UP*.26,marks,i)
  var point:Vector3=b.on_ground(mark)
  var time:=t-beat(row,i)
  var xf:=cavalry_at(b,point,d,time,distance)
  var direction:=xf.basis.z
  var second:float=time-row.after[2]
  var age:=second if time>1.37 else time
  var cycles_run:=(distance_run(time)+.194*SPEED)/stride_length
  var u:=fposmod(cycles_run,1.)
  var lower:=window(age,-.634,-.221,.136,.639)
  var hot:=window(age,-.326,-.057,.0,.171)
  var tip:=member(b,"cavalry",xf,"Walk",u,k,lower,mark,hot,time)
  Glow.shine(b,tip,.413,hot*.87,BRASS)
  jets(b,tip-direction*2.19,tip,.18,age,1.,IVORY,hot,3)
  if age>-.017:
   contact_mark(b,mark,direction,r*.57,age,BRASS)
   gust(b,mark,direction,r*.841,age,AMBER)
  hooves(b,point,d,time,distance,cycles_run,stride_length,k)
  var gate:=window(time,-1.46,-1.113,-.84,-.566)*.688
  if gate>.002:portal(b,course(point,d,-.831,distance)+UP*1.18,d,r*.648,t,gate,AMBER)

static func hooves(b,p:Vector3,d:Vector3,t:float,span:float,cycles_run:float,stride_length:float,k:float)->void:
 if b.distant or k<.008:return
 for foot in 4:
  var mark:float=b.forms.specs.charger.steps[foot]
  var s:=(floorf(cycles_run+mark)-mark)*stride_length-.194*SPEED+track[BASE]
  var i:=track.bsearch(s)
  if i<1 or i>=track.size():continue
  var at:=(i-1-BASE+inverse_lerp(track[i-1],track[i],s))/RATE
  if at< -1.288 or t-at>.861:continue
  var root:=cavalry_at(b,p,d,at,span)
  step_dust(b,"cavalry",root,foot,t-at,.896,.842*k,AMBER)
  if foot==2:Edge.scuff(b,root.origin,d,.781,t-at,.431*k,BRASS)

static func progress(t:float)->float:
 return smoothstep(-1.796,4.121,t)

static func march(p:Vector3,q:Vector3,t:float)->Vector3:
 return p.lerp(q,.109+.346*progress(t))-Motion.direction(p,q).cross(UP)*1.123

static func cycles(b,p:Vector3,q:Vector3)->float:
 return p.distance_to(q)*.346/(SIZE.howdah*b.forms.specs.elephant.stride)

static func advance(b,p:Vector3,q:Vector3,t:float)->float:
 return fposmod(.139+progress(t)*cycles(b,p,q),1.)

static func tread(b,p:Vector3,q:Vector3,t:float,k:float)->void:
 if b.distant or k<.02:return
 var count_steps:=cycles(b,p,q)
 if count_steps<.01:return
 var u:=progress(t)*count_steps
 for i in 4:
  var mark:float=b.forms.specs.elephant.steps[i]+.139
  var x:=(floorf(u+mark)-mark)/count_steps
  if x<.0:continue
  var fraction:=.5-sin(asin(clampf(1.-2.*x,-1.,1.))/3.)
  var time:=-1.796+5.917*fraction
  if t-time>.861:continue
  var foot:=face(b.on_ground(march(p,q,time)),Motion.direction(p,q),1.)
  step_dust(b,"howdah",foot,i,t-time,1.423,k,AMBER)

static func siege(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.howdah
 var k:=life("howdah",t,.923,.794)
 var pos:=march(p,q,t)
 var body:=face(b.on_ground(pos),Motion.direction(p,q),1.)
 var at:float=b.forms.time("elephant","Walk",advance(b,p,q,t))
 var frame:=body.scaled_local(Vector3.ONE*SIZE.howdah)
 var target:=chest(q,marks)
 var now:=t
 for i in 3:
  var age:=t-beat(row,i)
  var next:=chest(q,marks,i)
  var pivot:=smoothstep(-1.126,-.618,age)
  target=target.lerp(next,pivot)
  if age>=-1.007:now=age
  if age>=row.launch and age<1.21:bolt(b,p,q,r,age,next,i,k)
 var hot:=exp(-absf(now-row.launch)*9.37)
 b.forms.place(b,"elephant",frame,at,k,hot*.21)
 shadow(b,pos,frame.basis.z,3.79,k*.84)
 var since:float=now-row.launch
 var phase:=clampf(.6+since*(.813 if since<.0 else 1.068),.0,1.)
 var reload:=.0 if t>=beat(row,2)+row.launch else 1.
 var muzzle:=crossbow(b,frame,at,k,target,phase,hot,Vector4.ZERO,reload)
 if now<row.launch:Glow.shine(b,muzzle,.384,phase*.94,BRASS)
 tread(b,p,q,t,k)

static func release(b,p:Vector3,q:Vector3,target:Vector3,i:int)->Vector3:
 var row:Dictionary=Book.ROWS.howdah
 var t:float=beat(row,i)+row.launch
 var pos:=march(p,q,t)
 var root:=face(b.on_ground(pos),Motion.direction(p,q),SIZE.howdah)
 var at:float=b.forms.time("elephant","Walk",advance(b,p,q,t))
 var axis:=turret(b,root,at,target,.0)
 return bolt_tip(b,axis,b.forms.time("siegebow","Attack",.6))

static func bolt(b,p:Vector3,q:Vector3,r:float,t:float,target:Vector3,i:int,k:float)->void:
 var start:=release(b,p,q,target,i)
 var u:=shoot(clampf(1.+t/.263,.0,1.))
 var line:=(target-start).normalized()
 var point:=start.lerp(target,u)+line*.193*smoothstep(.0,.061,t)
 var age:=t+.263
 var strength:=exp(-age*14.)
 var visible:=k*(1.-smoothstep(.017,.158,t))
 if visible>.0:
  b.forms.place(b,"bolt",hold(point,point+line,BOLT,.5),.0,visible)
  jets(b,start,target,.461,t,u,AMBER,visible*.771,3)
  if age>.022:
   ribbon(b,point,point.lerp(start,.23),point.lerp(start,.46),.149,t,visible,IVORY,i)
 flash(b,start,r*.628,AMBER,strength)
 gust(b,start,line,r*.43,age,IVORY)
 if t<0.:return
 contact_mark(b,target,line,r*.74,t,BRASS)
 gust(b,target,line+UP*.39,r,t,AMBER)
 Edge.puncture(b,target,line,r*.56,t,BRASS)
 ground_dust(b,target,r*.58,t+.042)
