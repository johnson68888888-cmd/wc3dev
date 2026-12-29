# A pincer attack. The three reflections travel independently, then return to the blade for its finishing stroke.
extends "res://skills/arts.gd"
const Reflections=preload("res://skills/doubles.gd")
const Edge=preload("res://skills/edge_track.gd")
const INK=[Color(.091,1.81,2.74),Color(.216,.49,2.46),Color(1.34,.29,2.23)]
const ANGLES=[-2.114,2.18,.281]
const BANK=[-.464,.373,.146]
const FLIGHT=[1.31,.46,.968]

static func setup(b)->void:
 Reflections.prepare(b)
 Edge.setup(b)
 b.layer("specula",b.bands(59,4,3),preload("res://skills/specula.gdshader"),84,2,b.bands(22,4,2))
 b.layer("mirrorwake",b.bands(13,46,12),preload("res://skills/mirrorwake.gdshader"),96,4,b.bands(5,17,3))
 var mat:ShaderMaterial=b.batches.mirrorwake.material_override
 var sword:ShaderMaterial=b.batches["copy//blade-sword"].material_override
 for k in ["poses","rows","width"]:mat.set_shader_parameter(k,sword.get_shader_parameter(k))
 b.layer("silver",b.bands(32,43,3),preload("res://skills/silver.gdshader"),138,3,b.bands(9,21,2))
 b.layer("looking_glass",b.parts(178),preload("res://skills/glints.gdshader"),42,2,b.parts(53))

static func lunge(p:Vector3,q:Vector3,t:float)->Vector3:
 var end:float=Book.ROWS.mirage.after[-1]
 var dir:=Motion.direction(p,q)
 var reach:=minf(1.845,p.distance_to(q))
 var at:=q-dir*reach+dir.cross(UP)*.052
 var from:=p.lerp(at,smoothstep(end-.296,end-.004,t))
 return from.lerp(q+dir*1.987,smoothstep(end+.046,end+.274,t))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.mirage
 var end:float=t-row.after[2]
 var pos:Vector3=b.on_ground(lunge(p,q,t))
 var hilt:=palm(grip,pos,q)
 var point:=tip if tip.is_finite() else hilt+Motion.direction(p,q)*1.48
 var dir:=Motion.direction(p,q)
 var heart:=receiver(points,q,0)
 var rise:=smoothstep(-row.hit,row.launch+.09,t)
 var split:float=t-row.launch
 var ready:=smoothstep(-.54,-.089,end)
 var k:float=rise*(.46+.74*ready)*(1.-smoothstep(.0,.623,end))
 if k>.01 and point.distance_squared_to(hilt)>.001:
  var blade:=Motion.along(point-hilt,.106)
  colour(b,"parry_heat",hilt,blade,Color(t,ready*.31,k,end),CYAN)
 Edge.scuff(b,p,-dir,.92,split,.731,TEAL*.47)
 for i in 3:double(b,p,q,r,t,i,receiver(points,q,mini(i,count(points)-1)),row)
 var kick:=smoothstep(-.159,-.019,end)*(1.-smoothstep(.089,.328,end))
 Edge.trail(b,hilt,point,UP,t,1.241*kick,TEAL,b.blade_path)
 if end<-.351:return
 Edge.scuff(b,p,-dir,1.41,end+.282,.94,STEEL*.41)
 Edge.scuff(b,pos_end(b,p,q),dir,1.21,end-.262,.831,STEEL*.38)
 if end<.488:
  var from:Vector3=lunge(p,q,t-.206)+UP*.849
  flash(b,from,pos+UP*.977,.619*(1.-smoothstep(.184,.473,end)),t,.591,TEAL,.0)
 if end<0. or end>=1.724:return
 for i in mini(count(points),3):
  var chest:=receiver(points,q,i)
  var line:=outward(q,chest,dir)
  var dest:Vector3=b.on_ground(chest+line*1.34)
  if i:
   Edge.spray(b,chest,line+UP*.51,end,.687,.623,INK[i],b.salt+i+18)
   spark(b,chest,r*.246,1.7*exp(-end*19.),INK[i],.243-.23*i)
  Edge.scuff(b,dest,line,r*.337,end-fall_time(i),.73,STEEL*.39)
 cut(b,heart,dir,end,2.13,3,TEAL,false)
 Edge.spray(b,heart,dir+UP*.246,end,.71,.97,STEEL,b.salt)
 colour(b,"looking_glass",heart,scale_of(r*.873),Color(end,end/1.724,b.salt,1.),STEEL)
 print_at(b,q,r*.911,end,1.724,TEAL,.37,1)

static func outward(q:Vector3,chest:Vector3,dir:Vector3)->Vector3:
 return (Motion.direction(q,chest)+dir*.48).normalized() if Vector2(q.x-chest.x,q.z-chest.z).length()>.1 else dir

static func fall_time(i:int)->float:
 return .526+.067*i

static func pos_end(b,p:Vector3,q:Vector3)->Vector3:
 return b.on_ground(lunge(p,q,Book.ROWS.mirage.after[2]+.283))

static func double(b,p:Vector3,q:Vector3,r:float,t:float,i:int,point:Vector3,row:Dictionary)->void:
 var start:float=row.launch+i*.112
 if t<=start:return
 var hit:=beat(row,i)
 var age:=t-hit
 var back:=smoothstep(.604+.138*i,row.after[2]-.126+.019*i,t)
 var u:=smoothstep(start,hit-.201,t)
 var k:=smoothstep(.0,.23,u)*(1.-back)
 if k<.002:return
 var dir:=Motion.direction(p,q).rotated(UP,ANGLES[i])
 var model:Dictionary=b.doubles[b.image_set]
 var body:Vector3=b.on_ground(point-dir*model.reach)
 var own:bool=b.image_set.is_empty()
 var travel:=attack(p,body,dir,i,u,back,age,own)
 var frame:=travel.basis*Basis(UP,-model.angle)
 var here:=travel.origin
 var returning:=smoothstep(.0,.91,back)
 here=here.lerp(lunge(p,q,t),returning)+UP*sin(PI*returning)*(.493+.291*i)
 var phase:=strike(age)
 var contact:=Reflections.STRIKE
 if phase<contact:phase=remap(phase,.0,contact,.0,model.phase)
 else:phase=remap(phase,contact,1.,model.phase,1.)
 var dye:Color=INK[i]
 if u<1.:
  wake(b,p,body,dir,i,u,start,hit,t,travel,k,r)
 Reflections.duplicate_at(b,here,.0,phase,t,k,0,dye,frame)
 if back>.001:flash(b,body+dir*.77+UP,here+UP,k,t,r*.096,dye,i)
 if age<.623 and age>-.357:
  var side:=dir.cross(UP)
  var hinge:=body-dir*.83+side*.18
  colour(b,"specula",hinge,frame,Color(age,k,i,b.salt),dye)
 if own and age>-.131 and age<.327:colour(b,"mirrorwake",here,frame,Color(age,k,t,1.),dye)
 Edge.scuff(b,body,-dir,r*.291,age+.112,.686,dye*.39)
 print_at(b,body,r*.282,age+.118,.83,dye,.41)
 cut(b,point,dir,age,r*.43,i,dye,not own)
 Edge.spray(b,point,dir+UP*.076,age,.53,.52,dye,b.salt+11*i)

# Launch tangentially. Bank around the chest, then unwind into the measured strike frame.
static func attack(p:Vector3,body:Vector3,dir:Vector3,i:int,u:float,back:float,age:float,own:bool)->Transform3D:
 var tilt:=Basis.IDENTITY
 var yaw:=atan2(dir.x,dir.z)
 if own:
  var moving:=1.-smoothstep(.674,1.,u)
  var velocity:=Motion.direction(approach(p,body,dir,i,u-.008),approach(p,body,dir,i,u+.008))
  var heading:=atan2(velocity.x,velocity.z)
  yaw=lerp_angle(yaw,heading+.431-.267*i,moving)
  var pitch:float=(.32+.692*sin(PI*u))*moving
  var roll:float=BANK[i]*smoothstep(-.429,-.129,age)*(1.-smoothstep(.113,.421,age))
  tilt=Basis(UP.cross(velocity),pitch)*Basis(dir,roll)
  if back>.0:
   var fold:=sin(PI*back)
   var away:=Motion.direction(body,p)
   tilt=Basis(UP.cross(away),fold*1.22)*tilt
   yaw=lerp_angle(yaw,atan2(away.x,away.z),smoothstep(.0,.51,back))
 var here:=approach(p,body,dir,i,u)+dir*advance(age)*u+(UP-tilt.y)*1.057
 return Transform3D(tilt*Basis(UP,yaw),here)

static func wake(b,p:Vector3,body:Vector3,dir:Vector3,i:int,u:float,start:float,hit:float,t:float,
 travel:Transform3D,k:float,r:float)->void:
 var dye:Color=INK[i]
 var sample:=t-.118
 var earlier:=smoothstep(start,hit-.201,sample)
 var own:bool=b.image_set.is_empty()
 var old:=attack(p,body,dir,i,earlier,.0,sample-hit,own)
 var last:=old.origin+old.basis.y*.98
 var focus:=travel.origin+travel.basis.y*.98
 var glow:=k*(1.-smoothstep(.926,1.,u))
 flash(b,last,focus,glow,t,r*.133,dye,i*.73)
 if not own or b.distant or t>=0.:return
 var weight:=glow*smoothstep(.0,.17,earlier)*(1.-smoothstep(-.124,.0,t))
 var pose:=old.basis*Basis(UP,-b.doubles[""].angle)
 Reflections.duplicate_at(b,old.origin,.0,strike(sample-hit),sample,weight,2,dye,pose)

static func approach(p:Vector3,body:Vector3,dir:Vector3,i:int,u:float)->Vector3:
 var bend:=sin(PI*u)
 var hook:=Motion.direction(p,body).cross(UP)
 var flank:float=-1. if i!=1 else 1.
 return p.lerp(body,u)+(hook*flank*(1.73-.32*i)+UP*FLIGHT[i])*bend

# Cubic attack clock. The middle of the fast portion selects the exact contact pose.
static func strike(t:float)->float:
 var wind:=6.21*smoothstep(-.621,-.093,t)
 var snap:=3.58*smoothstep(-.053,.053,t)
 var follow:=9.21*smoothstep(.095,.591,t)
 return (wind+snap+follow)/19.

static func advance(t:float)->float:
 return -.67*(1.-smoothstep(-.207,.0,t))+.793*smoothstep(.037,.281,t)

static func flash(b,from:Vector3,to:Vector3,k:float,t:float,r:float,dye:Color,i:float)->void:
 var axis:=to-from
 if axis.length_squared()<.003:return
 var fade:=smoothstep(.076,1.18,axis.length())
 colour(b,"silver",from,Motion.along(axis,r),Color(t,fade*k,i,b.salt%117),dye)
