# Four cuts leave four independent footprints. The blade, glints and spray share the same moving edge.
extends RefCounted
const Book=preload("res://skills/book.gd")
const UP=Vector3.UP
const Impact=preload("res://skills/impact.gd")

static func setup(b)->void:
 b.layer("wave",b.sheet(216,24),preload("res://skills/wave.gdshader"),64,2,b.sheet(83,12))
 b.layer("spritz",b.parts(1828),preload("res://skills/spritz.gdshader"),48,3)
 b.layer("stars",b.parts(9),preload("res://skills/spritz.gdshader"),48,4)
 for key in ["wave","spritz","stars"]:
  var mat:ShaderMaterial=b.batches[key].material_override
  mat.set_shader_parameter("contact",Book.CONTACT)
  mat.set_shader_parameter("swing",Book.SWING)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float)->void:
 var yaw:=atan2(q.x-p.x,q.z-p.z)
 for i in 4:
  var a:=t-Book.stops(i)
  if a<Book.SWING.x:continue
  var here:Vector3=b.on_ground(Book.sweep_point(p,q,i))
  var rad:=r*(.952+.033*i)
  var axis:=Basis(UP,yaw).scaled_local(Vector3.ONE*rad)
  var life:=.712+.024*i
  var k:=1.-smoothstep(life,life+.417,a)
  if k>.002:
   var fx:=Color(i,a,b.salt%94,k)
   b.emit("wave",here,axis,fx)
   if not b.distant:
    b.emit("spritz",here,axis,fx)
   b.emit("stars",here,axis,Color(i,a,b.salt%94,-k))
  var light:=smoothstep(Book.SWING.x,-.008,a)*(1.-smoothstep(.035,.359,a))
  if light>.01:b.lamp(here,Color("#badfff")*b.tint,rad*1.754,light*5.79)
  b.wash(here,rad*1.19,a-Book.SWING.x,3.29-.097*i,true)
  if a>=0. and a<.281:touch(b,here,axis,i,a,rad)

static func touch(b,here:Vector3,axis:Basis,i:int,t:float,r:float)->void:
 var strike:=Book.CONTACT[i]
 var tip:=here+axis*Vector3(sin(strike),.53,cos(strike))
 Impact.glow(b,tip,r*.716,r*.52,Impact.ICE,2.45*exp(-t*15.3),.941)
 if not b.distant:
  Impact.spray(b,tip,r*.41,r*.23,t,Impact.ICE,.28,b.salt+23*i)
  Impact.smoke(b,tip,r*.413,r*.191,t,Impact.ICE,.206,b.salt+31*i)
