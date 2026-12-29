# Three barbs nail an iris to living tissue. The pulse ramps with each contact, then pulls the shards inward.
extends "res://skills/arts.gd"
const PLUM=Color(1.717,.043,1.714)
const RED=Color(3.27,.057,.089)

static func setup(b)->void:
 prop(b,"soulthorn","barb",preload("res://skills/scar.gdshader"),102)
 b.layer("evil_eye",b.bands(47,48,5),preload("res://skills/iris.gdshader"),48,2,b.bands(23,29,3))
 b.layer("soulveins",b.bands(38,37,3),preload("res://skills/soulveins.gdshader"),57,3,b.bands(17,22,2))
 b.layer("wounds",b.bands(82,27,2),preload("res://skills/wounds.gdshader"),64,4,b.bands(32,15))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.brand
 var end:float=t-row.after[-1]
 var pos:=palm(grip,p,q)
 var other:=palm(tip,p,q,true)
 for j in count(points):
  var point:=receiver(points,q,j)
  var f:=passage(q,p)
  var beat_strength:=.0
  var level:=.0
  for i in 3:
   var age:=t-beat(row,i)
   var a:=pos if i!=1 else other
   if age>=row.launch and i<b.release_points.size():a=b.release_points[i]
   dart(b,a,point,f,r,age,end,i)
   beat_strength=maxf(beat_strength,exp(-absf(age)*13.))
   level+=smoothstep(-.021,.047,age)/3.
  if t<0.:continue
  var pulse:=.61+.39*cos(19.1*t)
  var blink:=(1.-smoothstep(-.156,.16,end))*(.88+.12*pulse)
  var at:=point+UP*.214
  if blink>.003:
   var state:=Color(t,level,beat_strength,blink)
   var size:=r*(.61+.38*level)*(.41+.59*blink)
   var normal:=f.z.rotated(UP,.842)
   var eye:=at+UP*(.947+size*.313)-normal*.367
   var face:=Basis(UP.cross(normal),UP,normal)
   b.emit("evil_eye",eye,face.scaled_local(Vector3.ONE*size),state)
   var tether:=Basis(face.x*size,normal*size,point-eye)
   b.emit("soulveins",eye,tether,state)
   b.emit("wounds",point,f.scaled_local(Vector3.ONE*r),state)
   Glow.shine(b,point,r*.518,(.29+.53*beat_strength)*blink,RED)
   Glow.fireflies(b,point,r*.747,r*.774,t,row.after[-1]+.317,PLUM,1,b.salt)
   print_at(b,point,r,t,3.13,PLUM,.477+.324*beat_strength,1)
   b.lamp(point,Color("#ff2963")*b.tint,r*1.748,blink*(1.7+1.91*beat_strength))
  if end>=-.184:shatter(b,point,r,end,j)

static func dart(b,hand:Vector3,to:Vector3,f:Basis,r:float,t:float,end:float,i:int)->void:
 var launch:float=Book.ROWS.brand.launch
 if t<launch-.215 or end>.21:return
 var u:=clampf(inverse_lerp(launch,.0,t),0.,1.)
 var turn:=f*Basis(Vector3.BACK,i*TAU/3.+.177)
 var side:=turn.x*r*(.84-.74*u)+UP*r*(.47-.37*u)
 var p:=arch(hand,to,0.,u)+side*sin(u*PI)
 var tangent:=to-hand+side*(PI*cos(u*PI))-(turn.x*.74+UP*.37)*r*sin(u*PI)
 var active:=smoothstep(launch-.21,launch,t)*(1.-smoothstep(-.19,.116,end))
 var axis:=sleeve(-tangent).scaled_local(Vector3.ONE*r*.421*active)
 var grip:=lerpf(-.383,.49,u)
 b.emit("soulthorn",p+axis.y*grip,axis,Color(t,i,active,end))
 if t<.27:
  var prev:=maxf(.0,u-.17)
  var offset:=turn.x*r*(.84-.74*prev)+UP*r*(.47-.37*prev)
  var last:=arch(hand,to,.0,prev)+offset*sin(prev*PI)
  Glow.line(b,last,p,r*.241,t,1.,PLUM,.047,.97)
  spark(b,p,r*.31,(.6+1.52*exp(-absf(t)*16.))*active,RED,i)
 filings(b,to,r*.64,r*.47,t,RED,b.salt+i,.57)

static func shatter(b,p:Vector3,r:float,t:float,i:int)->void:
 var k:=exp(-absf(t)*7.67)
 Glow.shine(b,p,r*1.27,k*2.04,PLUM)
 spark(b,p,r*1.13,k*2.42,RED,-.35)
 if t<0.:return
 filings(b,p,r*1.43,r*.85,t,PLUM,b.salt+i)
 Impact.smoke(b,p,r,r*.793,t,Impact.LILAC,1.534,b.salt+i)
 Impact.radial(b,p,r*1.467,r*.83,t,Impact.LILAC,.647,b.salt+i)
 print_at(b,p,r*1.19,t,2.,RED,.732,1)
