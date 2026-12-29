# A pincer attack. The three reflections travel independently, then return to the blade for its finishing stroke.
extends "res://skills/arts.gd"
const Reflections=preload("res://skills/doubles.gd")
const Edge=preload("res://skills/edge_track.gd")
const INK=[Color(.091,1.81,2.74),Color(.216,.49,2.46),Color(1.34,.29,2.23)]
const ANGLES=[-2.114,2.18,.281]
const BANK=[-.464,.373,.146]
const FLIGHT=[.968,.367,.718]
# Compress the skinned swing and its sampled wake by the same amount.
const RATE=2.46
const THROW=1.913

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
 var row:Dictionary=Book.ROWS.mirage
 var end:float=row.after[-1]
 var dir:=Motion.direction(p,q)
 var reach:=minf(1.845,p.distance_to(q))
 var at:=q-dir*reach+dir.cross(UP)*.052
 var from:=p.lerp(at,smoothstep(end-row.blade[0],end,t))
 return from.lerp(q+dir*2.329,smoothstep(end+row.blade[1],end+row.blade[2],t))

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
 var ready:=smoothstep(-.25,-.019,end)
 var k:float=rise*(.46+.74*ready)*(1.-smoothstep(.0,.623,end))
 if k>.01 and point.distance_squared_to(hilt)>.001:
  var blade:=Motion.along(point-hilt,.106)
  colour(b,"parry_heat",hilt,blade,Color(t,ready*.31,k,end),CYAN)
 Edge.scuff(b,p,-dir,.92,split,.731,TEAL*.47)
 for i in 3:double(b,p,q,r,t,i,receiver(points,q,mini(i,count(points)-1)),row)
 var kick:=smoothstep(-.117,-.019,end)*(1.-smoothstep(.12,.266,end))
 Edge.trail(b,hilt,point,UP,t,(.139+.481*smoothstep(.048,.149,end))*kick,TEAL,b.blade_path)
 if end<-.124:return
 Edge.scuff(b,p,-dir,1.49,end+row.blade[0],.713,STEEL*.46)
 Edge.scuff(b,pos_end(b,p,q),dir,1.43,end-row.blade[2],.831,STEEL*.418)
 if end<.374:
  var from:Vector3=lunge(p,q,t-.114)+UP*.817
  var wake_power:=.213*(1.-smoothstep(.109,.296,end))
  flash(b,from,pos-dir*.419+UP*.761,wake_power,t,.327,TEAL,.0)
 if end<0. or end>=1.724:return
 for i in mini(count(points),3):
  var chest:=receiver(points,q,i)
  var line:=outward(q,chest,dir)
  var dest:Vector3=b.on_ground(chest+line*THROW)
  if i:
   Edge.spray(b,chest,line+UP*.51,end,.588,.813,INK[i],b.salt+i+18)
   spark(b,chest,r*.246,1.7*exp(-end*19.),INK[i],.243-.23*i)
  Edge.scuff(b,dest,line,r*.337,end-fall_time(i),.73,STEEL*.39)
 cut(b,heart,dir,end,1.718,3,TEAL,false)
 Edge.spray(b,heart,dir+UP*.246,end,.617,1.247,STEEL,b.salt)
 Edge.puncture(b,heart,dir+UP*.139,3.766,end,TEAL)
 colour(b,"looking_glass",heart,scale_of(r*.873),Color(end,end/1.724,b.salt,1.),STEEL)
 print_at(b,q,r*.911,end,1.724,TEAL,.37,1)

static func outward(q:Vector3,chest:Vector3,dir:Vector3)->Vector3:
 return (Motion.direction(q,chest)+dir*.48).normalized() if Vector2(q.x-chest.x,q.z-chest.z).length()>.1 else dir

static func fall_time(i:int)->float:
 return .417+.041*i

static func pos_end(b,p:Vector3,q:Vector3)->Vector3:
 return b.on_ground(lunge(p,q,Book.ROWS.mirage.after[2]+Book.ROWS.mirage.blade[2]))

# Rotate a rigid root-to-edge vector about the planted foot. Resample the floor if the stance moves uphill.
static func plant(b,point:Vector3,dir:Vector3,reach:Vector2)->Transform3D:
 var ground:Vector3=b.on_ground(point-dir*reach.x)
 if absf(point.y-ground.y-reach.y)<.001 or reach.x<.001:return Transform3D(Basis.IDENTITY,ground)
 var radius:=reach.length()
 var level:=reach.angle()
 var pitch:=.0
 for i in 8:
  var wanted:=asin(clampf((point.y-ground.y)/radius,-1.,1.))
  pitch=clampf(wanted-level,-deg_to_rad(25.),deg_to_rad(25.))
  var at:Vector3=b.on_ground(point-dir*(radius*cos(level+pitch)))
  var flat:=absf(at.y-ground.y)<.0004
  ground=at
  if flat:break
 return Transform3D(Basis(dir.cross(UP),pitch),ground)

static func double(b,p:Vector3,q:Vector3,r:float,t:float,i:int,point:Vector3,row:Dictionary)->void:
 var start:float=row.launch+i*.058
 if t<=start:return
 var hit:=beat(row,i)
 var age:=t-hit
 var back:=smoothstep(row.after[1]+.041+.02*i,row.after[2]-.052+.013*i,t)
 var u:=smoothstep(start,hit-.078,t)
 var k:=smoothstep(.0,.23,u)*(1.-back)
 if k<.002:return
 var dir:=Motion.direction(p,q).rotated(UP,ANGLES[i])
 var model:Dictionary=b.doubles[b.image_set]
 var stance:=plant(b,point,dir,model.reach)
 var body:=stance.origin
 var own:bool=b.image_set.is_empty()
 var travel:=attack(p,stance,dir,i,u,back,age*RATE,own)
 var frame:=travel.basis*Basis(UP,-model.angle)
 var here:=travel.origin
 var returning:=smoothstep(.0,.91,back)
 here=here.lerp(lunge(p,q,t),returning)+UP*sin(PI*returning)*(.493+.291*i)
 var phase:=strike(age*RATE)
 var contact:=Reflections.STRIKE
 if phase<contact:phase=remap(phase,.0,contact,.0,model.phase)
 else:phase=remap(phase,contact,1.,model.phase,1.)
 var dye:Color=INK[i]
 if u<1.:
  wake(b,p,stance,dir,i,u,start,hit,t,travel,k,r)
 Reflections.duplicate_at(b,here,.0,phase,t,k,0,dye,frame)
 if back>.001:flash(b,body+dir*.77+UP,here+UP,k,t,r*.096,dye,i)
 if age<.286 and age>-.143:
  var side:=dir.cross(UP)
  var hinge:=body-dir*.83+side*.18
  colour(b,"specula",hinge,frame,Color(age*RATE,k,i,b.salt),dye)
 if own and age>-.058 and age<.141:colour(b,"mirrorwake",here,frame,Color(age*RATE,k,t,1.),dye)
 Edge.scuff(b,body,-dir,r*.291,age+.047,.491,dye*.39)
 print_at(b,body,r*.282,age+.046,.52,dye,.41)
 cut(b,point,dir,age,r*.43,i,dye,not own)
 Edge.spray(b,point,dir+UP*.076,age,.53,.52,dye,b.salt+11*i)

# Launch tangentially. Bank around the chest, then unwind into the measured strike frame.
static func attack(p:Vector3,stance:Transform3D,dir:Vector3,i:int,u:float,back:float,age:float,own:bool)->Transform3D:
 var body:=stance.origin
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
 var centre:=(UP-tilt.y)*1.057
 if stance.basis!=Basis.IDENTITY:
  var amount:=smoothstep(.43,1.,u)*(1.-smoothstep(.0,.53,back))
  var aim:=Basis.IDENTITY.slerp(stance.basis,amount)
  tilt=aim*tilt
  centre=aim*centre
 var here:=approach(p,body,dir,i,u)+dir*advance(age)*u+centre
 return Transform3D(tilt*Basis(UP,yaw),here)

static func wake(b,p:Vector3,stance:Transform3D,dir:Vector3,i:int,u:float,start:float,hit:float,t:float,
 travel:Transform3D,k:float,r:float)->void:
 var dye:Color=INK[i]
 var sample:=t-.059
 var earlier:=smoothstep(start,hit-.078,sample)
 var own:bool=b.image_set.is_empty()
 var old:=attack(p,stance,dir,i,earlier,.0,(sample-hit)*RATE,own)
 var last:=old.origin+old.basis.y*.98
 var focus:=travel.origin+travel.basis.y*.98
 var glow:=k*(1.-smoothstep(.926,1.,u))
 flash(b,last,focus,glow*1.316,t,r*.145,dye,i*.73)
 if not own or b.distant or t>=0.:return
 var weight:=glow*smoothstep(.0,.17,earlier)*(1.-smoothstep(-.124,.0,t))
 var pose:=old.basis*Basis(UP,-b.doubles[""].angle)
 Reflections.duplicate_at(b,old.origin,.0,strike((sample-hit)*RATE),sample,weight,2,dye,pose)

static func approach(p:Vector3,body:Vector3,dir:Vector3,i:int,u:float)->Vector3:
 var bend:=sin(PI*u)
 var hook:=Motion.direction(p,body).cross(UP)
 var flank:float=-1. if i!=1 else 1.
 return p.lerp(body,u)+(hook*flank*(1.494-.232*i)+UP*FLIGHT[i])*bend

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
