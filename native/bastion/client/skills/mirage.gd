# A pincer attack. The three reflections travel independently, then return to the blade for its finishing stroke.
extends "res://skills/arts.gd"
const Reflections=preload("res://skills/doubles.gd")
const INK=[Color(.091,1.81,2.74),Color(.216,.49,2.46),Color(1.34,.29,2.23)]
const ANGLES=[-2.166,2.018,-.12]

static func setup(b)->void:
 Reflections.prepare(b)
 b.layer("specula",b.bands(33,7,3),preload("res://skills/specula.gdshader"),84,2,b.bands(13,5,2))
 b.layer("mirrorwake",b.bands(11,31,7),preload("res://skills/mirrorwake.gdshader"),96,4,b.bands(5,17,3))
 var mat:ShaderMaterial=b.batches.mirrorwake.material_override
 var sword:ShaderMaterial=b.batches["copy//blade-sword"].material_override
 for k in ["poses","rows","width"]:mat.set_shader_parameter(k,sword.get_shader_parameter(k))
 b.layer("silver",b.bands(26,57,3),preload("res://skills/silver.gdshader"),74,3,b.bands(9,21,2))
 b.layer("looking_glass",b.parts(178),preload("res://skills/glints.gdshader"),42,2,b.parts(53))

static func lunge(p:Vector3,q:Vector3,t:float)->Vector3:
 var end:float=Book.ROWS.mirage.after[-1]
 var dir:=Motion.direction(p,q)
 var reach:=minf(1.845,p.distance_to(q))
 var at:=q-dir*reach+dir.cross(UP)*.052
 var from:=p.lerp(at,smoothstep(end-.411,end-.012,t))
 return from.lerp(q+dir*1.631,smoothstep(end+.024,end+.308,t))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.mirage
 var end:float=t-row.after[2]
 var pos:Vector3=b.on_ground(lunge(p,q,t))
 var hilt:=palm(grip,pos,q)
 var point:=tip if tip.is_finite() else hilt+Motion.direction(p,q)*1.48
 var rise:=smoothstep(-row.hit,-.71,t)
 var k:=rise*(1.-smoothstep(.0,.64,end))
 if k>.01:
  Glow.shine(b,point,.81,k*.66,TEAL)
  Glow.line(b,hilt,point,.207,t,1.-.497*fposmod(2.*t,1.),TEAL,.0,.89)
 for i in 3:double(b,p,q,r,t,i,receiver(points,q,mini(i,count(points)-1)),row)
 var dir:=Motion.direction(p,q)
 var heart:=receiver(points,q,0)
 cut(b,heart,dir,end,2.13,3,TEAL)
 if end>=-.079 and end<.43:flash(b,p+UP,q+dir*2.27+UP,end+.079,1.11,TEAL,0.)
 if end>=0. and end<1.724:
  colour(b,"looking_glass",heart,scale_of(r),Color(end,end/1.724,b.salt,1.),STEEL)
  print_at(b,q,r,end,1.724,TEAL,.64,1)

static func double(b,p:Vector3,q:Vector3,r:float,t:float,i:int,point:Vector3,row:Dictionary)->void:
 if t<row.launch:return
 var age:=t-beat(row,i)
 var u:=smoothstep(row.launch+i*.047,-.128+i*.088,t)
 var back:=smoothstep(.707+i*.083,row.after[2]-.012,t)
 var dir:=Motion.direction(p,q).rotated(UP,ANGLES[i])
 var target:Vector3=b.on_ground(point)
 var model:Dictionary=b.doubles[b.image_set]
 var body:Vector3=b.on_ground(target-dir*model.reach)
 var here:=p.lerp(body,u)+dir.cross(UP)*sin(PI*u)*(.71+.39*i)
 var after:=smoothstep(.063,.47,age)
 here+=dir*after*.774+UP*(.271*(1.-u)+.18*i)*sin(PI*u)
 here=here.lerp(lunge(p,q,t),back)
 var k:=smoothstep(.0,.19,u)*(1.-back)
 var face:float=atan2(dir.x,dir.z)-model.angle
 var phase:=(6.7*smoothstep(-.551,-.087,age)+2.6*smoothstep(-.077,.077,age)+9.7*smoothstep(.118,.71,age))/19.
 var impact:=Reflections.STRIKE
 if phase<impact:phase=remap(phase,.0,impact,.0,model.phase)
 else:phase=remap(phase,impact,1.,model.phase,1.)
 var dye:Color=INK[i]
 Reflections.duplicate_at(b,here,face,phase,t,k,0,dye)
 if u<1.:flash(b,p+UP,here+UP,t-row.launch,r*.238,dye,i*.73)
 if back>.001 and back<1.:flash(b,body+UP,here+UP,t-.701,r*.253,dye,i)
 print_at(b,body,r*.28,t+.18,.93,dye,.67)
 var own:bool=b.image_set.is_empty()
 var frame:=Basis(UP,face)
 if k>.002 and age<.741:colour(b,"specula",here,frame,Color(age,k,i,b.salt),dye)
 if own and age>-.286 and age<.531:colour(b,"mirrorwake",here,frame,Color(age,k,t,1.),dye)
 cut(b,point,dir,age,r*.499,i,dye,not own)

static func flash(b,from:Vector3,to:Vector3,age:float,r:float,dye:Color,i:float)->void:
 if from.distance_squared_to(to)<.003:return
 var u:=1.-smoothstep(.131,.724,age)
 if u>.002:colour(b,"silver",from,Motion.along(to-from,r),Color(age,u,i,b.salt%117),dye)
