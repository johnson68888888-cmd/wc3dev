# Three cuts from the same wrist break a displaced view of the world. The pieces retain their own pivots.
extends "res://skills/sequence.gd"
const Edge=preload("res://skills/edge_track.gd")
const WINDOW=8
const ANGLES=Vector3(-.653,.183,.829)
const OFFSET=Vector3(.074,-.043,.039)
const CUT=[Color(.174,1.95,3.7),Color(2.71,.149,1.24),Color(.639,.493,3.81)]
const LAMP=Color("#b8a2ff")

static func setup(b)->void:
 Edge.setup(b)
 var glasswork=preload("res://skills/shards.gd")
 var near:Mesh=glasswork.new().make(364,ANGLES,OFFSET,true)
 var far:Mesh=glasswork.new().make(119,ANGLES,OFFSET,false)
 b.layer("mirror",near,preload("res://skills/mirror.gdshader"),29,0,far)
 var glass:ShaderMaterial=b.batches.mirror.material_override
 glass.set_shader_parameter("angle",ANGLES)
 glass.set_shader_parameter("offset",OFFSET)
 b.layer("incision",b.bands(1,91,5),preload("res://skills/incision.gdshader"),97,2,b.bands(1,34,3))
 surface(b,"razor",preload("res://skills/razor.gdshader"),32)

static func plane(d:Vector3)->Basis:
 var normal:=(d.cross(UP)*.743-d*.669).normalized()
 return Basis(UP.cross(normal),UP,normal)

static func recoil(p:Vector3,q:Vector3,target:Vector3)->Vector3:
 var d:=Motion.direction(p,q)
 var side:=plane(d).x
 var away:=(target-q).dot(side)
 return (d*.879+side*clampf(away,-1.47,1.47)).normalized()

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.rift
 var end:float=t-row.after[2]
 var hand:=palm(grip,p,q)
 var d:=Motion.direction(p,q)
 var point:=tip if tip.is_finite() else hand+d*1.39+UP*.32
 var frame:=plane(d)
 var at:=q+UP*.352*r
 var flash:=.0
 var hue:=0
 for i in 3:
  var age:=t-beat(row,i)
  if age<-.34:continue
  var axis:=frame*Basis(Vector3.BACK,ANGLES[i])
  var center:=at+axis.y*OFFSET[i]*r
  stroke(b,center,axis,point,r,age,end,i)
  var pulse:=exp(-absf(age)*18.51)
  if pulse>flash:
   hue=i
   flash=pulse
 if end<.21:
  var k:=smoothstep(-.293,-.071,t)*(1.-smoothstep(.0,.16,end))
  var weight:=maxf(flash,exp(-absf(end)*21.1))
  Edge.trail(b,hand,point,frame.z,t,1.13*weight*k,CUT[hue],b.blade_path,WINDOW)
  Glow.shine(b,point,r*.116,(.37+1.33*flash)*k,CUT[hue])
  if k>.01:Glow.line(b,hand,point,r*.083,t,1.-.29*fposmod(-t*4.,1.),CUT[hue],.0,.98)
 if t<-.034:return
 var data:=Color(t,t-row.after[0],t-row.after[1],end)
 b.emit("mirror",at,frame.scaled_local(Vector3.ONE*r),data)
 b.emit("razor",q,frame.scaled_local(Vector3(r,1.,r)),data)
 rupture(b,p,q,at,r,end,flash,points)

static func stroke(b,q:Vector3,frame:Basis,sword:Vector3,r:float,t:float,end:float,i:int)->void:
 if end>.38:return
 var progress:=inverse_lerp(-.072,-.022,t)
 var direction:float=-1. if i==1 else 1.
 var origin:=q-frame.x*.921*r*direction
 Glow.line(b,sword,origin,r*.181,t,progress,CUT[i],.036,.91)
 if t<-.034:return
 var scale:=Vector3(1.094,.133,1.)*r
 b.emit("incision",q+frame.z*(.013+.002*i)*r,frame.scaled_local(scale),Color(i,t,end,direction))
 var head:=q+frame.x*direction*scale.x*lerpf(-1.,1.,smoothstep(-.034,.034,t))
 Glow.shine(b,head,.351*r,1.952*exp(-absf(t)*23.1),CUT[i],1.7)
 if not b.distant:Impact.spray(b,q,r*.884,r*.47,t,Impact.ARC,.64,b.salt+i)

static func rupture(b,p:Vector3,q:Vector3,at:Vector3,r:float,end:float,flash:float,points:PackedVector3Array)->void:
 var power:=smoothstep(-.032,.0,end)*exp(-maxf(.0,end)*13.9)
 if end<.86:
  b.lamp(q,LAMP*b.tint,r*1.92,.62+flash*4.47+power*7.1)
  Glow.shine(b,at,r*.986,power*1.326+flash*.118,CUT[2],1.41)
 if end<.0:return
 for j in count(points):
  var target:=receiver(points,q,j)
  Glow.shine(b,target,.57*r,power*1.23,CUT[j])
  Impact.spray(b,target,r*.578,r*.43,end,Impact.ARC,.68,b.salt+5*j)
  var outward:=recoil(p,q,target)+UP*.26
  Edge.spray(b,target,outward,end,.482,1.06,CUT[j],b.salt+j)
  Edge.puncture(b,target,outward,r*.614,end,CUT[j])
 Impact.radial(b,at,r*1.31,r*.68,end,Impact.ICE,.463,b.salt)
 Glow.fireflies(b,q,r*1.14,r*.94,end,1.92,CUT[2],1,b.salt)
