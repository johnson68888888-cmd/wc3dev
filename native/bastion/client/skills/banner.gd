# A planted spear carries an actual woven gate banner. Three answering gusts arrive at the soldiers in order.
extends "res://skills/arts.gd"
const RUST=Color(2.65,.215,.047)
const GILT=Color(2.74,1.372,.327)

static func setup(b)->void:
 prop(b,"standard","standard",preload("res://skills/standard.gdshader"),31,0,true)
 dye_mesh(b,"staff","tide-spear",preload("res://skills/standard_pole.gdshader"),31,0,true)
 b.layer("pennants",b.bands(11,62,4),preload("res://skills/pennants.gdshader"),41,2,b.bands(6,26,2))
 b.layer("answer",b.bands(32,22,3),preload("res://skills/answer.gdshader"),105,3,b.bands(14,14,2))

static func foot(b,p:Vector3,q:Vector3)->Vector3:
 return b.on_ground(p+Motion.direction(p,q)*.435)

static func plant_pose(site:Vector3,grip:Vector3,tip:Vector3,d:Vector3,t:float)->Transform3D:
 var lift:=smoothstep(-.98,-.266,t)-smoothstep(-.243,.0,t)
 var base:=site+UP*(.514*lift)
 var axis:=UP
 if t<.0 and grip.is_finite() and tip.is_finite():
  var centre:=grip.lerp(tip,.5)
  var line:=(tip-grip).normalized()
  if line.y<.0:line=-line
  var fixed:=smoothstep(-.069,.0,t)
  if line.y>.67:axis=line.slerp(UP,fixed)
  var heel:=centre+axis*((base.y-centre.y)/axis.y)
  base=heel.lerp(base,fixed)
 return Transform3D(Basis(Quaternion(UP,axis))*Basis(d,UP,d.cross(UP)),base)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.banner
 var end:float=t-row.after[-1]
 var site:=foot(b,p,q)
 var hold:=plant_pose(site,grip,tip,Motion.direction(p,q),t)
 var down:=smoothstep(.07,1.158,end)
 var out:=1.-down
 var lift:=smoothstep(-1.047,-.33,t)
 var open:=smoothstep(-.429,.62,t)
 var impulse:=exp(-maxf(.0,t)*4.7)*smoothstep(-.044,.0,t)
 var s:=r*(.819+.181*lift)
 var axis:=hold.basis.scaled_local(Vector3(s*.27,s*.569,s*.27))
 var pole:=hold.origin+axis.y*1.018
 var data:=Color(t,open,impulse,out)
 if out>.003:
  b.emit("staff",pole,axis,data)
  var at:=pole+axis.y*.537
  var cloth:=hold.basis.scaled_local(Vector3.ONE*s)
  b.emit("standard",at,cloth,data)
  b.emit("pennants",at,cloth,data)
  spark(b,pole+axis.y*1.229,s*.151,(.58+impulse)*smoothstep(.42,.76,out),GILT,-.2)
 if t<0.:return
 plant(b,site,r,t,impulse)
 for j in count(points):
  var at:=receiver(points,q,j)
  rally(b,site,at,r,t-row.after[j],j)

static func plant(b,p:Vector3,r:float,t:float,k:float)->void:
 print_at(b,p,r*.47,t,4.71,RUST,.53,1)
 filings(b,p,r*.827,r*.673,t,GILT,b.salt,1.34)
 if t<1.71:
  Impact.smoke(b,p,r*.72,r*.247,t,Impact.SUN,1.71,b.salt)
  Fracture.toss(b,p,r*.61,t,Impact.SUN,1.71,b.salt,Fracture.RIDGE,38,.641,.54)
 Impact.scorch(b,p,r*.49,t,Impact.SUN,4.97,b.salt)
 Glow.shine(b,p+UP*.358,r,k*1.47,BRASS,1.62)
 b.lamp(p,Color("#ff5623")*b.tint,r*1.29,k*5.47)

static func rally(b,from:Vector3,to:Vector3,r:float,t:float,j:int)->void:
 var u:=1.+t/.607
 var start:=from+UP*minf(3.7,.73*r)
 if u>.0 and u<1.74:Glow.line(b,start,to,r*.086,t,u,GILT,.26,.763)
 if t<0. or t>=2.1:return
 var k:=1.-smoothstep(.243,1.713,t)
 var frame:=Basis(UP,1.41*j).scaled_local(Vector3.ONE*minf(1.271,.241*r))
 colour(b,"answer",to,frame,Color(t,j,k,b.salt),GILT)
 Glow.shine(b,to,r*.216,.55*k,GILT)
 spark(b,to,r*.178,exp(-t*8.21),GILT,.74)
 print_at(b,to,r*.331,t,1.923,GILT,.561)
