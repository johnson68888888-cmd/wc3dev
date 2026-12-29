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
 mat.set_shader_parameter("embers",b.world.picture("ghoul-lit"))
 mat.render_priority=3
 b.add_layer("haunting",b.world.mesh_for("ghoul"),mat,cap*3,false)
 b.layer("mourn",b.bands(21,28,4),preload("res://skills/auras/mourn.gdshader"),cap*3,2,b.bands(7,13,2))

static func draw(b,p:Vector3,r:float,t:float,k:float)->void:
 var eye:=p.direction_to(b.world.cam.position)
 for j in (2 if b.distant else 3):
  var turn:=j*2.111+.13*(int(b.salt)%143)+t*1.318+.268*sin(2.64*t+j)
  var phase:=t*2.31+j*4.37
  var rise:=.5+.5*sin(phase)
  var amount:=k*(.64+.36*rise)
  var spoke:=Vector3(sin(turn),0.,cos(turn))
  amount*=1.-.641*smoothstep(.72,.94,spoke.dot(eye))
  var radius:=r*(.591+.149*rise)
  var centre:=p+spoke*radius+UP*r*(.017+.219*rise)
  var size:=r*(.446+.049*cos(phase))
  var sweep:=.416*sin(phase+.87*j)
  var axes:=Basis(UP,turn+1.57-.36+sweep)*Basis(Vector3.RIGHT,.183-.157*rise)
  axes*=Basis(Vector3.BACK,-.093+.143*cos(phase))
  var body:=axes.scaled_local(Vector3.ONE*size)
  var frame:=19.*fposmod(t*.643+j*.31,1.)
  var code:=Color(frame,t,amount,j)
  b.emit("haunting",centre,body,code)
  b.emit("mourn",centre,body,code)
