# A sepulchral door under a crowned guardian. Spectres use the actual walking clip as they step over the sill.
extends "res://skills/sequence.gd"
const LIGHT=Color("#4bfff0")
const TOMB=preload("res://skills/tomb.gdshader")
const VEIL=preload("res://skills/revenant.gdshader")

static func setup(b)->void:
 dye_mesh(b,"warden","K24",TOMB,20,0,true)
 door(b)

## The door without the guardian over it.
static func door(b)->void:
 if b.lists.has("lintel"):return
 dye_mesh(b,"lintel","ancient-gate",TOMB,20,0,true)
 var bone:=ShaderMaterial.new()
 bone.shader=TOMB
 bone.set_shader_parameter("paint",b.world.picture("ancient-gate"))
 bone.set_shader_parameter("fibre",b.fibre)
 for i in 2:b.add_layer("rib"+str(i),b.world.mesh_for("bone"+str(i)),bone,217,true)
 b.layer("threshold",QuadMesh.new(),preload("res://skills/threshold.gdshader"),20,-1)
 b.layer("gate_souls",b.bands(77,56,4),preload("res://skills/souls.gdshader"),28,2,b.bands(31,27,2))
 var mat:=ShaderMaterial.new()
 var skin:ShaderMaterial=b.world.material_for("ghoul",true,Vector3.ONE)
 mat.shader=b.world.pose_shader("ghoul",VEIL)
 for field in ["paint","poses","width","rows"]:mat.set_shader_parameter(field,skin.get_shader_parameter(field))
 mat.set_shader_parameter("fibre",b.fibre)
 mat.render_priority=3
 b.add_layer("revenants",b.world.mesh_for("ghoul"),mat,54,false)
 surface(b,"chasm",preload("res://skills/chasm.gdshader"))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.gate
 var end:float=t-row.after[-1]
 var arch:=passage(q,p)
 var power:=opening("gate",t,1.471)
 var lift:=smoothstep(-.876,.0,t)-smoothstep(.12,1.34,end)
 var light:=smoothstep(-.244,.219,t)*(1.-smoothstep(-.081,.48,end))
 if t<.36:
  for i in 2:
   var hand:=palm(grip if i else tip,p,q,i==0)
   var dst:=q+arch.x*(1. if i else -1.)*r*.49
   Glow.line(b,hand,dst,r*.36,t,inverse_lerp(-row.hit,-.613,t),JADE,.37,1.37)
   Glow.shine(b,hand,r*.28,smoothstep(-row.hit,-.54,t)*(1.-smoothstep(-.08,.312,t)),JADE)
 var risen:=stand(b,q,arch,r,t,end,Vector3(power,lift,light))
 if lift>.013:crown(b,risen,arch,r,t,lift,light)
 for i in 3:emerge(b,q,arch,r,t-row.after[i],i,points)
 earth(b,q,arch,r,t,end)

## `life`: how strong, how far out of the ground, how bright. Returns where its foot stands.
static func stand(b,q:Vector3,arch:Basis,r:float,t:float,end:float,life:Vector3)->Vector3:
 var power:=life.x
 var lift:=life.y
 var light:=life.z
 var risen:=q+UP*r*((lift-1.)*1.67+.026*exp(-pow(t*8.,2.)))
 var centre:=risen+UP*.364*r
 var size:=1.47*r
 b.emit("chasm",q,arch.scaled_local(Vector3(r,1.,r)),Color(lift,t,b.salt%97,power))
 if lift>.013:
  var base:=risen+arch.z*.124*size-UP*.218*size
  var turn:=arch*Basis(UP,-PI*.5)
  b.emit("lintel",base,turn.scaled_local(Vector3.ONE*size),Color(0.,t,power,light))
  ribs(b,risen,arch,r,t,lift,light)
 if light>.001:
  var axis:=arch.scaled_local(Vector3.ONE*r*.839)
  var code:=Color(t,end,b.salt%107,light)
  b.emit("threshold",centre+arch.z*.027*r,axis,code)
  b.emit("gate_souls",centre+arch.z*.042*r,axis,code)
  b.lamp(centre+arch.z*.25*r-UP*.89,LIGHT*b.tint,1.37*r,3.28*light)
  Glow.fireflies(b,q,r*.671,r*1.09,t+.5,3.87,JADE,0,b.salt)
 return risen

static func crown(b,q:Vector3,arch:Basis,r:float,t:float,lift:float,shine:float)->void:
 var turn:=arch*Basis(UP,-PI*.5)
 var body:=q-arch.z*r*.107+UP*r*(.113+.027*sin(3.31*t))
 var size:=Vector3(.101,.098,.121)*r
 b.emit("warden",body,turn.scaled_local(size),Color(1.,t,lift,shine))
 if shine<=.0:return
 for s in [-1.,1.]:
  var side:Vector3=arch.x*s
  Glow.shine(b,body+side*r*.028+UP*r*1.077+arch.z*.094*r,r*.076,2.41*shine,JADE)

static func ribs(b,q:Vector3,arch:Basis,r:float,t:float,lift:float,shine:float)->void:
 for s in [-1.,1.]:
  var side:Vector3=arch.x*s
  for i in (4 if b.distant else 8):
   var u:=i/7.
   var angle:float=s*(.96+1.14*u)
   var from:=q+UP*r*(.39+.27*u)+side*r*(.511-.161*u)+arch.z*r*.229
   var axis:Basis=arch*Basis(Vector3.BACK,angle)*Basis(UP,1.07*i+t*.21)
   var k:=r*(.22-.145*u)*lift
   b.emit("rib"+str(i%2),from,axis.scaled_local(Vector3(.67,1.21,.69)*k),Color(2.,t,lift,shine))
  if shine>.0:
   b.lamp(q+side*r*.513+arch.z*.131*r+UP*.218*r,LIGHT*b.tint,r*.73,shine*1.73)

static func emerge(b,q:Vector3,arch:Basis,r:float,t:float,i:int,points:PackedVector3Array)->void:
 if t<-.12 or t>=2.83:return
 var s:=float(i-1)
 var start:=q+arch.x*s*r*.121
 var span:=arch.z*(.86+.079*s)+arch.x*s*.48
 if i<points.size() and points[i].is_finite():
  var d:=points[i]-start
  if d.length_squared()>.01:span=d/r
 var run:=maxf(.0,t)
 var show:=smoothstep(-.12,.29,t)*(1.-smoothstep(1.85,2.82,t))
 var pos:Vector3=b.on_ground(start+span*r*run/2.33)
 pos.y+=r*(.079*exp(-run*3.84)+.061*sin(PI*smoothstep(.0,.53,t)))
 var turn:=passage(Vector3.ZERO,span)
 var scale_by:=clampf(.298*r,.44,1.81)
 var frame:=fposmod(run*1.42+.317*i,1.)*19.
 var data:=Color(frame,t,show,i)
 b.emit("revenants",pos,turn.scaled_local(Vector3.ONE*scale_by),data)
 if t>.0:
  Glow.fireflies(b,pos,r*.207,r*.436,t,2.83,JADE,0,b.salt+53*i)
  Glow.shine(b,pos+UP*.93*scale_by,r*.26,show*.18,JADE)

static func earth(b,q:Vector3,arch:Basis,r:float,t:float,end:float)->void:
 for i in 2:
  var pos:=q+arch.x*r*(.49 if i else -.49)
  var age:=t+.672
  var id:int=b.salt+137*i
  Impact.scatter(b,pos,r*.43,age,Impact.ARC,1.37,id,.92,1.16)
  Impact.smoke(b,pos,r*.57,r*.42,age,Impact.ARC,1.9,id)
  Impact.smoke(b,pos,r*.69,r*.57,end,Impact.ARC,2.29,id)
  if end>.0:Impact.spray(b,pos,r*.45,r*.74,end,Impact.ICE,1.41,id)
 if end>=.0:
  Glow.shine(b,q+UP*r*.36,r*1.47,2.17*exp(-end*6.77),JADE)
  Impact.scatter(b,q,r*.63,end,Impact.ARC,1.91,b.salt,.67,.79)
