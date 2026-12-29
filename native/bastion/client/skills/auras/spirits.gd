# The ghosts share the ghoul's animated upper body. Each strip of their dissolving wake follows the same turn.
extends RefCounted
const UP=Vector3.UP
const VEIL=preload("res://skills/auras/haunting.gdshader")

static func setup(b,cap:int)->void:
 var mat:=ShaderMaterial.new()
 var body:ShaderMaterial=b.world.material_for("ghoul",true,Vector3.ONE)
 mat.shader=b.world.pose_shader("ghoul",VEIL)
 for prop in ["paint","poses","width","rows"]:
  mat.set_shader_parameter(prop,body.get_shader_parameter(prop))
 mat.set_shader_parameter("fibre",b.fibre)
 mat.render_priority=3
 b.add_layer("haunting",b.world.mesh_for("ghoul"),mat,cap*3,false)
 b.layer("mourn",b.bands(21,28,4),preload("res://skills/auras/mourn.gdshader"),cap*3,2,b.bands(7,13,2))

static func draw(b,p:Vector3,r:float,t:float,k:float)->void:
 var eye:=p.direction_to(b.world.cam.position)
 for j in (2 if b.distant else 3):
  var turn:=j*2.186+.13*(int(b.salt)%143)+t*1.39+.19*sin(2.74*t+j)
  var phase:=t*2.31+j*4.37
  var rise:=.5+.5*sin(phase)
  var amount:=k*(.64+.36*rise)
  var spoke:=Vector3(sin(turn),0.,cos(turn))
  amount*=1.-.641*smoothstep(.72,.94,spoke.dot(eye))
  var radius:=r*(.553+.171*rise)
  var centre:=p+spoke*radius+UP*r*(.041+.192*rise)
  var size:=r*(.391+.047*cos(phase))
  var axes:=Basis(UP,turn+1.57-.32)*Basis(Vector3.RIGHT,.19-.089*rise)
  var body:=axes.scaled_local(Vector3.ONE*size)
  var frame:=19.*fposmod(t*.839+j*.31,1.)
  var code:=Color(frame,t,amount,j)
  b.emit("haunting",centre,body,code)
  b.emit("mourn",centre,body,code)
