# A travelling vortex with a pitched column, burning fragments and a stationary trail on the terrain.
extends "res://skills/sequence.gd"
const HOT=Color("#ff7829")
const ASH=Color(.91,.207,.024)

static func setup(b)->void:
 dye_mesh(b,"coal","schist",preload("res://skills/coal.gdshader"),392,0,true)
 b.layer("funnel",b.bands(3,94,52),preload("res://skills/funnel.gdshader"),24,0,b.bands(3,45,27))
 b.layer("flame",b.bands(84,57,7),preload("res://skills/flame.gdshader"),24,2,b.bands(29,27,4))
 b.layer("cinders",b.parts(1037),preload("res://skills/cinders.gdshader"),30,3,b.parts(347))
 b.layer("blackened",b.sheet(29,77),preload("res://skills/blackened.gdshader"),24,-6,b.sheet(12,33))
 b.layer("torch",b.bands(28,21,7),preload("res://skills/torch.gdshader"),176,2,b.bands(11,13,3))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,_pts:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.firestorm
 var u:=swept(t)
 var centre:Vector3=b.on_ground(path(p,q,u))
 var end:float=t-row.after[-1]
 if t<.33:
  for i in 2:
   var pos:=palm(grip if i else tip,p,q,i==0)
   var a:float=inverse_lerp(-row.hit,.0,t)
   Glow.shine(b,pos,r*.47,1.9*sin(PI*clampf(a,.0,1.)),Glow.GOLD)
   Glow.line(b,pos,centre+UP*r*.231,r*.51,t,a,ASH,.64)
 var growth:=smoothstep(-.53,.31,t)
 var k:=growth*(1.-smoothstep(.07,1.43,end))
 if k>.001:
  var lean:=passage(p,q)
  var size:=r*(.189+.812*growth)
  var axis:=lean.scaled_local(Vector3(size,r*(.52+1.923*k),size))
  var f:=Color(u,t,b.salt%137,k)
  b.emit("funnel",centre,axis,f)
  b.emit("flame",centre,axis,f)
  b.emit("cinders",centre,axis,f)
  b.lamp(centre,HOT*b.tint,r*2.37,k*(4.81+.46*sin(34.57*t)))
  Glow.shine(b,centre+UP*r*.46,r*2.42,k*.43,Glow.GOLD)
  if not b.distant:stones(b,p,q,t,r,k)
 if t>=0.:scorch_path(b,p,q,r,t)
 if end<0.:return
 Impact.surge(b,q,r*1.29,r*.53,end,Impact.SUN,.82,b.salt)
 Impact.spray(b,q+UP*r*.77,r*1.23,r*1.19,end,Impact.SUN,1.34,b.salt)
 Impact.smoke(b,q,r*1.41,r*1.97,end,Impact.SUN,2.7,b.salt)
 Impact.scatter(b,q,r*.87,end,Impact.SUN,1.82,b.salt,.86,.91)

static func scorch_path(b,p:Vector3,q:Vector3,r:float,t:float)->void:
 var row:Dictionary=Book.ROWS.firestorm
 var first:=path(p,q,0.)
 var d:=first.distance_to(q)
 var width:=Basis.from_scale(Vector3(r,1.,d*.5+r))
 var k:=1.-smoothstep(row.after[-1]+1.37,row.life-row.hit,t)
 b.emit("blackened",first.lerp(q,.5),passage(p,q)*width,Color(t/row.after[-1],t,d/r,k))
 for j in 9:
  var u:=j*.125
  var at:Vector3=b.on_ground(path(p,q,u))
  var age:float=t-row.after[-1]*u
  if age<0. or age>3.33:continue
  var power:float=(1.-smoothstep(.07,3.,age))*k*(.62+.36*pow(sin(j*4.67+1.),2.))
  var seed:int=b.salt+j*31
  if power>.003 and (not b.distant or j%2==0):
   b.emit("torch",at,scale_of(r*.69),Color(power,t,seed%273,age))
  if j%3==0:
   Impact.smoke(b,at,r*.63,r*.87,age-.211,Impact.SUN,2.74,seed)
   b.lamp(at,HOT*b.tint,r*1.21,1.32*power)

static func stones(b,p:Vector3,q:Vector3,t:float,r:float,power:float)->void:
 for i in 21:
  var v:Vector4=b.randoms[(i*23+b.salt)%b.randoms.size()]
  var s:=t-v.z*1.81+.294
  var u:=clampf(s/(.73+.9*v.w),0.,1.)
  if u<=0. or u>=1.:continue
  var dir:=Vector3(v.x,0.,v.y).rotated(UP,11.6*u)
  var d:=r*(.35+v.z*.49+1.16*u*u)
  var origin:=path(p,q,swept(t-maxf(.0,u-.34)*.82))
  var at:Vector3=b.on_ground(origin+dir*d)
  at.y+=r*u*(1.-u)*(1.72+4.33*v.w)
  var rot:=Basis(dir,12.*u)*Basis(UP,v.w*TAU)
  var size:=r*power*(.014+.048*v.z)*sin(PI*u)
  if size>.0001:
   b.emit("coal",at,rot.scaled_local(Vector3.ONE*size),Color(v.w,t,u,power))
