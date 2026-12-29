# Three cuts from the same wrist break a displaced view of the world. The pieces retain their own pivots.
extends "res://skills/sequence.gd"
const ANGLES=Vector3(-.653,.183,.829)
const OFFSET=Vector3(.074,-.043,.039)
const CUT=[Color(.174,1.95,3.7),Color(2.71,.149,1.24),Color(.639,.493,3.81)]
const LAMP=Color("#b8a2ff")

static func setup(b)->void:
 var broken:=preload("res://skills/shards.gd").new()
 b.layer("mirror",broken.make(389),preload("res://skills/mirror.gdshader"),29,0,broken.make(129))
 var glass:ShaderMaterial=b.batches.mirror.material_override
 glass.set_shader_parameter("angle",ANGLES)
 glass.set_shader_parameter("offset",OFFSET)
 b.layer("incision",b.bands(1,91,5),preload("res://skills/incision.gdshader"),97,2,b.bands(1,34,3))
 surface(b,"razor",preload("res://skills/razor.gdshader"),32)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.rift
 var end:float=t-row.after[2]
 var hand:=palm(grip,p,q)
 var d:=Motion.direction(p,q)
 var point:=tip if tip.is_finite() else hand+d*1.39+UP*.32
 var normal:=(d.cross(UP)*.743-d*.669).normalized()
 var frame:=Basis(UP.cross(normal),UP,normal)
 var at:=q+UP*.352*r
 var flash:=.0
 for i in 3:
  var age:=t-beat(row,i)
  if age<-.34:continue
  var axis:=frame*Basis(Vector3.BACK,ANGLES[i])
  var center:=at+axis.y*OFFSET[i]*r
  stroke(b,center,axis,point,r,age,end,i)
  var pulse:=exp(-absf(age)*12.1)
  flash=maxf(flash,pulse)
 if end<.21:
  var k:=smoothstep(-.53,-.22,t)*(1.-smoothstep(.0,.21,end))
  Glow.shine(b,point,r*.19,(.43+1.63*flash)*k,CUT[0])
  if k>.01:Glow.line(b,hand,point,r*.124,t,1.-.57*fposmod(-t*3.,1.),CUT[2],.0,.98)
 if t<-.036:return
 var data:=Color(t,t-row.after[0],t-row.after[1],end)
 b.emit("mirror",at,frame.scaled_local(Vector3.ONE*r),data)
 b.emit("razor",q,frame.scaled_local(Vector3(r,1.,r)),data)
 rupture(b,q,at,r,end,flash,points)

static func stroke(b,q:Vector3,frame:Basis,sword:Vector3,r:float,t:float,end:float,i:int)->void:
 if end>.38:return
 var progress:=inverse_lerp(-.129,.0,t)
 var direction:float=-1. if i==1 else 1.
 var origin:=q-frame.x*.73*r*direction
 Glow.line(b,sword,origin,r*.23,t,progress,CUT[i],.07,.77)
 if t<-.045:return
 var scale:=Vector3(1.08,.17,1.)*r
 b.emit("incision",q+frame.z*(.013+.002*i)*r,frame.scaled_local(scale),Color(i,t,end,direction))
 var head:=q+frame.x*direction*r*lerpf(-1.,1.,smoothstep(-.047,.095,t))
 Glow.shine(b,head,.47*r,1.82*exp(-absf(t)*13.2),CUT[i],1.7)
 if not b.distant:Impact.spray(b,q,r*.884,r*.47,t,Impact.ARC,.64,b.salt+i)

static func rupture(b,q:Vector3,at:Vector3,r:float,end:float,flash:float,points:PackedVector3Array)->void:
 var power:=smoothstep(-.139,.0,end)*exp(-maxf(.0,end)*6.71)
 if end<.86:
  b.lamp(q,LAMP*b.tint,r*1.92,.62+flash*4.47+power*7.1)
  Glow.shine(b,at,r*1.61,power*1.68+flash*.134,CUT[2],1.41)
 if end<.0:return
 for j in count(points):
  var target:=receiver(points,q,j)
  Glow.shine(b,target,.57*r,power*1.23,CUT[j])
  Impact.spray(b,target,r*.57,r*.43,end,Impact.ARC,.89,b.salt+5*j)
 Impact.radial(b,at,r*1.31,r*.68,end,Impact.ICE,.463,b.salt)
 Glow.fireflies(b,q,r*1.14,r*.94,end,1.92,CUT[2],1,b.salt)
