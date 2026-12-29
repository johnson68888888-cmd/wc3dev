# A sustained bind slides down the opposing edge before a rising return stroke.
extends "res://skills/arts.gd"
const Edge=preload("res://skills/edge_track.gd")
const LAND=.776
const GOLDEN=Color(2.36,.982,.19)

static func setup(b)->void:
 Edge.setup(b)
 dye_mesh(b,"foe_sword","verdictBlade",preload("res://skills/duel.gdshader"),48,0,true)

static func meet(hilt:Vector3,edge:Vector3,t:float)->Vector3:
 return hilt.lerp(edge,.639-.31*smoothstep(.0,Book.ROWS.riposte.after[0],t))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.riposte
 var axis:=Motion.direction(p,q)
 var lock:float=t-row.after[0]
 var end:float=t-row.after[-1]
 var brace:=smoothstep(-.536,-.038,t)-smoothstep(.051,.243,lock)
 var drive:=smoothstep(-.166,.121,end)
 var hilt:=palm(grip,p,q)
 if not grip.is_finite():hilt+=UP*(-.371+.431*brace+.753*drive)
 var free:=axis.rotated(UP,.53-.98*drive)+UP*(-.58+1.72*drive)
 var edge:=free.lerp(axis*.379+UP*.818+axis.cross(UP)*.58,brace).normalized()
 var point:=tip if tip.is_finite() else hilt+edge*1.364
 var contact:=meet(hilt,point,t)
 var hand:=points[1] if points.size()>1 else q-axis*.48+UP*1.14
 blade(b,hand,axis,contact,t,lock,end)
 var power:=smoothstep(-.303,-.037,t)*(1.-smoothstep(.086,.652,end))
 var k:=exp(-absf(t)*19.)+.81*exp(-absf(lock)*21.)
 if hilt.distance_squared_to(point)>.001 and power>.001:
  var mat:=Motion.along(point-hilt,r*.061)
  colour(b,"parry_heat",hilt,mat,Color(t,k,power,end),GOLDEN)
 if t>=0. and lock<.12:
  var strength:=1.-smoothstep(.0,.079,lock)
  spark(b,contact,r*.51,strength*(.33+2.46*k),GOLDEN,.751)
  Glow.shine(b,contact,r*.31,strength*(.41+1.62*k),GOLDEN)
  b.lamp(contact-UP*.81,Color("#ffbb63")*b.tint,r*1.23,(1.41+3.87*k)*strength)
  if lock<.061:filings(b,contact,r*.261,r*.329,t,GOLDEN,b.salt,row.after[0]+.061)
 var mark:=points[2] if points.size()>2 else p+axis*.89+UP*1.531
 Edge.spray(b,mark,-axis+UP*.21,t,.798,1.01,GOLDEN,b.salt)
 Edge.spray(b,mark,axis+UP*.44,t,.739,.64,GOLDEN,b.salt+9)
 Edge.scuff(b,p-axis*.21,-axis,r*.64,t-.041,.83,Color(.49,.293,.147))
 var last:=points[3] if points.size()>3 else p+axis*.87+UP*1.468
 Edge.spray(b,last,axis+UP*.69,lock,.61,.71,STEEL,b.salt+31)
 print_at(b,p,r*.54,t,.93,GOLDEN,.458,1)
 counter(b,p,q,axis,r,end,receiver(points,q,0),hilt,point)

static func counter(b,p:Vector3,q:Vector3,dir:Vector3,r:float,t:float,chest:Vector3,
 hilt:Vector3,tip:Vector3)->void:
 if t<-.227:return
 var aim:=Motion.direction(p,chest)
 var lift:=smoothstep(-.193,-.019,t)*(1.-smoothstep(.087,.337,t))
 Edge.trail(b,hilt,tip,dir.cross(UP),t,1.36*lift,BRASS,b.blade_path)
 Edge.scuff(b,p+aim*.59,-dir,r*.781,t+.095,.617,BRASS*.61)
 if t<0.:return
 var burst:=exp(-t*15.1)
 spark(b,chest,r*.843,2.63*burst,BRASS,1.077)
 Glow.shine(b,chest,r*.64,1.61*burst,BRASS)
 b.lamp(chest-UP*.71,Color("#ff9640")*b.tint,2.*r,7.43*burst)
 Edge.spray(b,chest,aim+UP*.88,t,.91,1.07,BRASS,b.salt+21)
 Edge.spray(b,chest,aim+UP*.09,t,.61,.68,STEEL,b.salt+7)
 Impact.radial(b,chest,r*.94,r*.64,t,Impact.SUN,.269,b.salt)
 print_at(b,q,r*.82,t,.894,BRASS,.59,1)
 Impact.smoke(b,q,r*.57,r*.23,t,Impact.SUN,.727,b.salt)
 var floor_hit:Vector3=b.on_ground(q+dir*3.39+dir.cross(UP)*.521)
 var late:=t-LAND
 Edge.scuff(b,floor_hit,dir,2.01,late,.89,Color(.652,.447,.302))
 Edge.scuff(b,floor_hit,-dir,1.26,late,.74,Color(.592,.53,.413))
 Impact.scatter(b,floor_hit,1.62,late,Impact.SUN,.82,b.salt,.441,.497)
 print_at(b,floor_hit,1.32,late,1.24,Color(.651,.372,.14),.51,1)

static func blade(b,hand:Vector3,dir:Vector3,contact:Vector3,t:float,lock:float,end:float)->void:
 var load:=smoothstep(-.776,-.252,t)
 var wind:=smoothstep(-.153,.0,t)
 var away:=smoothstep(.0,.161,lock)
 var flip:=smoothstep(.004,LAND,end)
 var pose:=UP*1.041+dir*(1.53*load-.343)+dir.cross(UP)*.264
 var towards:=contact-hand
 if towards.length_squared()<.0001:towards=-dir
 var path:=pose.normalized().slerp(towards.normalized(),wind)
 path=path.slerp((UP+1.37*dir+dir.cross(UP)*.62).normalized(),away)
 var rest:=(dir*.91+dir.cross(UP)*.69-UP*.17).normalized()
 path=path.slerp(rest,flip).normalized()
 var length:=maxf(1.731,towards.length()+.022) if t>=0. and lock<=.0 else 1.731
 var ground:Vector3=b.on_ground(hand+path*length)
 if hand.y+path.y*length<ground.y+.021:
  var y:=clampf((ground.y+.021-hand.y)/length,-.999,.999)
  path=Vector3(path.x,0.,path.z).normalized()*sqrt(1.-y*y)+UP*y
 var f:=sleeve(-path).scaled_local(Vector3(1.21,length/.902,1.21))
 b.emit("foe_sword",hand-f.y*.402,f,Color(t,lock,end,wind-away))
 if load>.03 and t<.136:
  var k:=load*(1.-smoothstep(.0,.136,t))
  colour(b,"parry_heat",hand,Motion.along(path*length,.094),Color(t,.091,k,t),SCARLET)
