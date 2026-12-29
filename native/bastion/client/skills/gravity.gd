# A tilted, light-bending accretion flow. Stones spiral in from their own ground positions, then fall back.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Glow=preload("res://skills/filament.gd")
const Impact=preload("res://skills/impact.gd")
const Motion=preload("res://skills/motion.gd")
const UP=Vector3.UP
const BLUE=Color("#7492ff")
const MAUVE=Color("#c794ff")

static func setup(b)->void:
 var disc:=QuadMesh.new()
 disc.subdivide_width=32
 disc.subdivide_depth=32
 b.layer("well",disc,preload("res://skills/well.gdshader"),20,0)
 b.layer("accretion",b.bands(97,103,4),preload("res://skills/accretion.gdshader"),24,1,b.bands(31,38,2))
 b.layer("sweep",b.sheet(72,72),preload("res://skills/infall.gdshader"),24,-8,b.sheet(26,26))
 var material:=ShaderMaterial.new()
 material.shader=preload("res://skills/orbiter.gdshader")
 material.set_shader_parameter("paint",b.world.picture("schist"))
 material.set_shader_parameter("fibre",b.fibre)
 b.add_layer("orbiters",b.world.mesh_for("schist"),material,1116,true)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,right:Vector3,left:Vector3)->void:
 var life:float=Book.ROWS.gravity.after[0]
 var age:=t-life
 var opening:=smoothstep(-.59,.32,t)
 var crush:=smoothstep(-.64,-.036,age)
 var scale_by:=opening*(1.-.968*pow(crush,3.))
 var at:=q+UP*r*(.11+.289*opening+.027*sin(3.9*t)*opening)
 if t<.21:
  var u:=inverse_lerp(-.84,-.16,t)
  for i in 2:
   var palm:=Motion.hand(right if i else left,p,q,1.41)
   Glow.line(b,palm,at,r*.18,t,u,Glow.NIGHT,.47,.51)
   Glow.shine(b,palm,.19*r,1.3*sin(clampf(u,0.,1.)*PI),Glow.NIGHT)
 if age<0. and scale_by>.001:
  var spin:=Basis(Vector3.BACK,.23+.181*sin(1.94*t))*Basis(Vector3.RIGHT,.19+.096*cos(2.81*t))
  var axis:=spin.scaled_local(Vector3.ONE*r*scale_by)
  var code:=Color(crush,t,b.salt%257,opening)
  b.emit("well",at,axis,code)
  b.emit("accretion",at,axis,code)
  Glow.shine(b,at,r*.92,.74*crush*crush,Glow.NIGHT,2.6)
  b.lamp(at-UP*r*.26,BLUE*b.tint,r*1.72,opening*(2.53+1.41*crush))
 if t<-.26:return
 if age<.57:
  b.emit("sweep",q,Basis.from_scale(Vector3.ONE*r),Color(crush,t,b.salt%113,opening*(1.-smoothstep(.0,.57,age))))
 Glow.fireflies(b,q,r*1.19,at.y-q.y,t+.216,life+.216,Color(.47,.78,1.91),4,b.salt)
 orbiters(b,q,r,t,life)
 if age>=.0:collapse(b,q,at,r,age)

static func orbiters(b,q:Vector3,r:float,t:float,life:float)->void:
 if t<-.16 or t>=life:return
 var n:int=b.randoms.size()
 for i in (19 if b.distant else 63):
  var v:Vector4=b.randoms[(b.salt+i*61)%n]
  var w:Vector4=b.randoms[(i*71+b.salt+31)%n]
  var u:=clampf(inverse_lerp(.67*w.w-.16,life-.241*v.z,t),0.,1.)
  var k:=smoothstep(0.,.17,u)*(1.-smoothstep(.56,.934,u))
  if k<.003:continue
  var radial:=Vector3(v.x,0.,v.y).rotated(UP,8.4*u*u+1.83*u)
  var d:=r*(.63+.58*v.z)*(1.-pow(u,1.37))
  var pos:Vector3=b.on_ground(q+radial*d)
  pos.y+=r*smoothstep(.0,.94,u)*(.46+.21*sin(u*8.7+6.*w.z))
  var turn:=Basis(radial,4.1*w.w+t*(3.39+3.81*v.w))*Basis(UP,3.84*u+w.y)
  var size:=r*k*(.012+.077*pow(w.z,3.2))
  b.emit("orbiters",pos,turn.scaled_local(Vector3(1.,1.06,.78)*size),Color(w.z,t,k,u))

static func collapse(b,q:Vector3,at:Vector3,r:float,t:float)->void:
 var centre:=q+UP*r*.391
 var seed:int=b.salt
 b.lamp(at-UP*.58,MAUVE*b.tint,r*2.14,15.2*exp(-t*7.28))
 Glow.shine(b,centre,r*.86,2.23*exp(-t*9.23),Color(.49,.79,1.98),3.1)
 Impact.radial(b,centre,r*1.34,r*.89,t,Impact.ARC,.71,seed)
 Impact.surge(b,q,r*1.14,r*.39,t,Impact.ARC,.58,seed)
 Impact.spray(b,centre,r*1.31,r*.671,t,Impact.ARC,1.28,seed)
 Impact.scatter(b,q,r,t,Impact.ARC,1.97,seed,.73,1.05)
 Impact.scorch(b,q,r,t,Impact.ARC,2.19,seed)
 Impact.smoke(b,q,r*.97,r*.63,t,Impact.ARC,1.97,seed)
