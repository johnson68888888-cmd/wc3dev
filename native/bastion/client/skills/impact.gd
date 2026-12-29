# Contact response only. Time, size and accent colour come from the caller.
extends RefCounted
const Faults=preload("res://skills/faults.gd")
const UP=Vector3.UP
const LILAC=0
const SUN=1
const ICE=2
const ARC=3
const LIGHT=[Color("#bf6aff"),Color("#ff8a2c"),Color("#60aaff"),Color("#a594ff")]
const Debris=preload("res://skills/debris.gd")

static func setup(b)->void:
 b.layer("fissure",Faults.new().build(),preload("res://skills/fissure.gdshader"),32,-5)
 b.layer("ground",b.sheet(68,68),preload("res://skills/ground.gdshader"),48,-8)
 b.layer("glare",QuadMesh.new(),preload("res://skills/glare.gdshader"),160,6)
 b.layer("breath",b.parts(58),preload("res://skills/breath.gdshader"),76,0)
 b.layer("ember",b.parts(683),preload("res://skills/ember.gdshader"),65,4)
 b.layer("grit",b.parts(563),preload("res://skills/grit.gdshader"),72,1)
 b.layer("surge",b.bands(24,32,18),preload("res://skills/surge.gdshader"),34,2,b.bands(24,11,6))
 b.layer("rays",b.bands(42,25),preload("res://skills/rays.gdshader"),54,3)
 Debris.setup(b)

static func glow(b,p:Vector3,r:float,h:float,kind:int,k:float,sun:=0.)->void:
 if k<.004 or minf(r,h)<.003:return
 b.emit("glare",p,Basis.from_scale(Vector3(r,h,r)),Color(kind,k,sun,1.))

static func smoke(b,p:Vector3,r:float,h:float,t:float,kind:int,life:float,seed:int)->void:
 if t<0. or t>=life:return
 b.emit("breath",p,Basis.from_scale(Vector3(r,h,r)),Color(kind,t,seed%509,t/life))

static func spray(b,p:Vector3,r:float,h:float,t:float,kind:int,life:float,seed:int)->void:
 if t<0. or t>=life or minf(r,h)<.001:return
 b.emit("ember",p,Basis.from_scale(Vector3(r,h,r)),Color(kind,t,seed%509,t/life))

static func radial(b,p:Vector3,r:float,h:float,t:float,kind:int,life:float,seed:int)->void:
 if t<0. or t>=life:return
 b.emit("rays",p,Basis.from_scale(Vector3(r,h,r)),Color(kind,t,seed%509,t/life))

static func scorch(b,p:Vector3,r:float,t:float,kind:int,life:float,seed:int)->void:
 if t<0. or t>=life:return
 var m:=Basis(UP,seed*.69).scaled_local(Vector3(r,1.,r))
 var data:=Color(kind,t,seed%509,t/life)
 b.emit("ground",p,m,data)
 if kind in [SUN,LILAC]:b.emit("fissure",p,m,data)

static func surge(b,p:Vector3,r:float,h:float,t:float,kind:int,life:float,seed:int)->void:
 if t<0. or t>=life:return
 b.emit("surge",p,Basis.from_scale(Vector3(r,h,r)),Color(kind,t,seed%509,t/life))

static func contact(b,p:Vector3,r:float,t:float,kind:int,life:float,seed:int,power:=1.,chips:=1.)->void:
 if t<0. or t>=life:return
 var hot:=kind==SUN
 var k:=1.-smoothstep(life*.42,life,t)
 var radius:=r*(1.13 if hot else 1.)
 var start:=minf(.77,life*.85)
 if kind!=LILAC:scorch(b,p,r,t,kind,life,seed)
 glow(b,p+UP*r*.07,r*2.52,r*.87,kind,k*.83*exp(-t*6.2),.4)
 if t<start:
  radial(b,p,radius,r*1.16*power,t,kind,start,seed)
  if not b.distant:
   b.emit("grit",p,Basis.from_scale(Vector3(radius,r*.89*power,radius)),Color(kind,t,seed%509,t/start))
 spray(b,p,r*1.47,r*1.29*power,t,kind,minf(life,1.47),seed)
 smoke(b,p,r*1.16,r*.91*power,t,kind,life,seed)
 scatter(b,p,r,t,kind,life,seed,power,chips)
 b.lamp(p,LIGHT[kind]*b.tint,r*2.17,k*11.7*exp(-t*4.71))

static func scatter(b,p:Vector3,r:float,t:float,kind:int,life:float,seed:int,power:float,chips:float)->void:
 if t<=0. or t>=life:return
 var far:float=b.world.cam.position.distance_to(p)/r
 var count:=16 if b.distant else roundi(lerpf(96.,25.,smoothstep(5.2,12.5,far)))
 Debris.toss(b,p,r,t,kind,life,seed,Debris.SCATTER,count,power,chips)

static func heave(b,p:Vector3,r:float,t:float,seed:int)->void:
 if t<.035 or t>1.76 or b.distant:return
 Debris.toss(b,p,r,t,SUN,1.76,seed,Debris.HEAVE,23,1.,1.)

static func ridge(b,p:Vector3,r:float,t:float,kind:int,life:float,seed:int,scale_by:=1.)->void:
 if t<0. or t>=life:return
 var far:float=b.world.cam.position.distance_to(p)/r
 var count:=24 if b.distant else (54 if far>7.7 else 105)
 Debris.toss(b,p,r,t,kind,life,seed,Debris.RIDGE,count,1.,scale_by)
