# A sustained bind slides down the opposing edge before a rising return stroke.
extends "res://skills/arts.gd"
const GOLDEN=Color(2.36,.982,.19)

static func setup(b)->void:
 dye_mesh(b,"foe_sword","verdictBlade",preload("res://skills/duel.gdshader"),48,0,true)
 b.layer("parry_heat",b.bands(11,63,3),preload("res://skills/parry_heat.gdshader"),95,4,b.bands(5,23,2))

static func meet(hilt:Vector3,edge:Vector3,t:float)->Vector3:
 return hilt.lerp(edge,.639-.31*smoothstep(.0,Book.ROWS.riposte.after[0],t))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.riposte
 var axis:=Motion.direction(p,q)
 var hilt:=palm(grip,p,q)
 var point:=tip if tip.is_finite() else hilt+axis*.49+UP*1.16
 var contact:=meet(hilt,point,t)
 var lock:float=t-row.after[0]
 var end:float=t-row.after[-1]
 var power:=smoothstep(-.72,-.07,t)*(1.-smoothstep(.13,.86,end))
 var k:=exp(-absf(t)*16.)+.67*exp(-absf(lock)*17.)
 var hand:=points[1] if points.size()>1 else q-axis*.48+UP*1.14
 blade(b,hand,axis,contact,t,lock,end,r)
 if hilt.distance_squared_to(point)>.001 and power>.001:
  var mat:=Motion.along(point-hilt,r*.114)
  colour(b,"parry_heat",hilt,mat,Color(t,k,power,end),GOLDEN)
 if t>=0. and lock<.22:
  var strength:=1.-smoothstep(-.021,.16,lock)
  spark(b,contact,r*.67,strength*(1.137+1.27*k),GOLDEN,.719)
  Glow.shine(b,contact,r*.33,strength*(1.13+k),GOLDEN)
  b.lamp(contact,Color("#ffb34a")*b.tint,r*1.8,(3.46+3.16*k)*strength)
 filings(b,contact,r*.97,r*.47,t,GOLDEN,b.salt,1.096)
 filings(b,contact,r*.76,r*.41,lock,STEEL,b.salt+7,.79)
 print_at(b,p,r*.61,t,1.081,GOLDEN,.792,1)
 if end<-.241:return
 var chest:=receiver(points,q,0)
 var aim:=Motion.direction(p,chest)
 sweep(b,chest-aim*r*.701,aim,UP-aim.cross(UP)*.39,r*.701,end,BRASS,1.176,2.08)
 if end<0.:return
 spark(b,chest,r,2.71*exp(-end*12.17),BRASS,1.04)
 filings(b,chest,r,r*.76,end,GOLDEN,b.salt+21)
 Impact.radial(b,chest,r*1.12,r*.79,end,Impact.SUN,.49,b.salt)
 print_at(b,q,r,end,1.674,BRASS,.791,1)
 Impact.smoke(b,q,r*.77,r*.31,end,Impact.SUN,1.445,b.salt)

static func blade(b,hand:Vector3,dir:Vector3,contact:Vector3,t:float,lock:float,end:float,r:float)->void:
 var wind:=smoothstep(-.34,.0,t)
 var away:=smoothstep(.0,.26,lock)
 var flip:=smoothstep(.0,.68,end)
 var pose:=UP*1.12-dir*.193
 var path:=pose.lerp(contact-hand,wind).lerp(UP*.67+dir*.53,away)
 path=path.rotated(dir.cross(UP),-flip*3.51)
 var length:=maxf(1.44,path.length()*1.24)
 var base:=hand+UP*(1.-flip)*flip*r*1.1
 # The baked verdict blade points down local Y with the grip behind its crossguard.
 var f:=sleeve(-path).scaled_local(Vector3(.957,length/.902,.957))
 b.emit("foe_sword",base-f.y*.402,f,Color(t,lock,end,wind-away))
 if wind>.04 and t<0.:sweep(b,hand,-dir,-UP,1.26,t,SCARLET,.73,.51)
