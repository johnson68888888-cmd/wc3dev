# A fist strike tips slate plates in the direction of the moving compression front.
extends RefCounted
const Motion=preload("res://skills/motion.gd")
const Book=preload("res://skills/book.gd")
const Impact=preload("res://skills/impact.gd")
const Glow=preload("res://skills/filament.gd")
const UP=Vector3.UP

static func setup(b)->void:
 b.layer("pressure",b.bands(34,54,13),preload("res://skills/pressure.gdshader"),24,1,b.bands(17,23,5))
 b.layer("faultlight",b.sheet(92,92),preload("res://skills/faultlight.gdshader"),24,-6,b.sheet(29,29))
 b.layer("plumes",b.parts(194),preload("res://skills/plumes.gdshader"),32,3,b.parts(78))
 var stone:=ShaderMaterial.new()
 stone.shader=preload("res://skills/plate.gdshader")
 stone.set_shader_parameter("paint",b.world.picture("schist"))
 stone.set_shader_parameter("fibre",b.fibre)
 b.add_layer("slate",b.world.mesh_for("schist"),stone,896,true)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,right:Vector3,left:Vector3)->void:
 var row:Dictionary=Book.ROWS.quake
 var seed:int=b.salt
 var life:float=row.life-row.hit
 var takeoff:float=t-row.launch
 if t<.13:prepare_blow(b,p,q,r,t,right,left)
 if takeoff>0. and takeoff<1.21:
  Impact.smoke(b,p,r*.34,r*.19,takeoff,6,1.21,seed)
  Impact.spray(b,p,r*.27,r*.19,takeoff,Impact.SUN,.78,seed+51)
 if t<0.:return
 var echo:float=t-row.after[0]
 var ground:=Basis(UP,seed*.515).scaled_local(Vector3(r,1.,r))
 var args:=Color(row.after[0],t,seed%169,t/life)
 b.emit("faultlight",q,ground,args)
 if t<1.56:
  b.emit("pressure",q,Basis.from_scale(Vector3.ONE*r),args)
  b.emit("plumes",q,Basis.from_scale(Vector3.ONE*r),args)
 if t<.84:Impact.radial(b,q,r*1.18,r*.707,t,Impact.SUN,.84,seed)
 Impact.spray(b,q,r*1.24,r*.91,t,Impact.SUN,1.61,seed+13)
 Impact.scatter(b,q,r,t,Impact.SUN,2.46,seed,.85,1.06)
 Impact.heave(b,q,r,t,seed+7)
 Impact.smoke(b,q,r*.85,r*.52,t,6,1.82,seed)
 Impact.smoke(b,q,r*1.14,r*.38,echo,4,2.45,seed+1)
 Impact.spray(b,q,r*1.38,r*.58,echo,Impact.SUN,1.48,seed+35)
 Glow.shine(b,q+UP*r*.11,r*.72,2.44*exp(-t*8.3),Glow.GOLD,1.61)
 b.lamp(q,Color("#ffba62")*b.tint,r*1.67,12.4*exp(-t*6.)+1.4*exp(-t*1.63))
 plates(b,q,r,t,life)

static func prepare_blow(b,p:Vector3,q:Vector3,r:float,t:float,right:Vector3,left:Vector3)->void:
 var u:=smoothstep(-.97,-.28,t)*(1.-smoothstep(.0,.134,t))
 if u<=.001:return
 var pos:=Motion.leap(p,q,t)
 var d:=Motion.direction(p,q)
 var end:=smoothstep(-.27,.0,t)
 for i in 2:
  var hand:=right if i==0 else left
  var side:=d.cross(UP)*(1. if i==0 else -1.)
  if not hand.is_finite():hand=pos+UP*(2.04-1.89*end)+side*.216+d*(.7*end)
  var tail:=hand+UP*(.071+.4*end)*r-d*(.21+.19*end)*r
  Glow.line(b,tail,hand,r*.163,t,.98*u,Glow.GOLD*u,.084,.94)
  Glow.shine(b,hand,r*.211,u*1.52,Glow.GOLD)
  Glow.fireflies(b,hand,r*.094,r*.16,t+.79,1.17,Glow.GOLD,0,b.salt+13*i)
 b.lamp(pos+UP*.53,Color("#ff9d49")*b.tint,r*.74,u*3.7)

static func plates(b,q:Vector3,r:float,t:float,life:float)->void:
 var n:int=b.randoms.size()
 for i in (26 if b.distant else 62):
  var a:Vector4=b.randoms[(i*87+b.salt)%n]
  var v:Vector4=b.randoms[(i*29+17+b.salt)%n]
  var dist:=.314+.627*a.w
  var age:=t-Motion.wave(dist)
  if age<.0:continue
  var rise:=1.-pow(1.-clampf(age/(.14+.17*v.z),0.,1.),3.)
  var fall:=smoothstep(.31+.21*v.w,.96+.56*v.w,age)
  var into:=smoothstep(life*(.47+.27*v.z),life*.986,t)
  var k:=rise*(1.-.684*fall)*(1.-into)
  var x:=Vector3(a.x,0.,a.y)
  var place:Vector3=b.on_ground(q+x*r*dist)
  var size:=r*(.154+.168*v.w)*(.618 if i>=26 else 1.)
  var tilt:=.32+(1.11+.32*v.z)*k+.16*sin(17.*age)*exp(-3.2*age)
  var pivot:=Basis(x.cross(UP),tilt)*Basis(UP,atan2(a.x,a.y)+.39*v.x)
  var scale:=Vector3(.73+.51*a.z,.62+.26*v.z,1.42+.38*v.w)*size
  place.y+=size*(k*(.43+.31*a.z)-.24-.37*(1.-rise+into))
  b.emit("slate",place,pivot.scaled_local(scale),Color(v.w,age,k,into))
