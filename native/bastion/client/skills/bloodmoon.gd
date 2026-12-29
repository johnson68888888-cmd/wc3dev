# The eclipse pulls a separate curved stream from each living target to the same moving hand.
extends "res://skills/sequence.gd"
const RUBY=Color("#ff1927")
const VEIL=Color(1.13,.041,.069)
const HOT=Color(2.97,.071,.028)

static func setup(b)->void:
 b.layer("shroud",b.parts(36),preload("res://skills/shroud.gdshader"),21,-4,b.parts(17))
 b.layer("redmoon",QuadMesh.new(),preload("res://skills/redmoon.gdshader"),19,-6)
 b.layer("nocturne",b.bands(114,16,5),preload("res://skills/nocturne.gdshader"),17,-2,b.bands(46,9,3))
 b.layer("siphon",b.bands(9,61,9),preload("res://skills/siphon.gdshader"),67,0,b.bands(4,27,6))
 b.layer("bloodfall",b.parts(217),preload("res://skills/bloodfall.gdshader"),68,3,b.parts(74))
 surface(b,"crimson",preload("res://skills/crimson.gdshader"),68)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,_tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.bloodmoon
 var end:float=t-row.after[3]
 var palm_at:=palm(grip,p,q)
 var rise:=smoothstep(-1.12,.039,t)
 var k:=rise*(1.-smoothstep(.0,1.91,end))
 var fill:=smoothstep(.04,row.after[2],t)
 var flash:=.0
 for j in count(points):
  var age:float=t-row.after[j]
  flash=maxf(flash,exp(-absf(age)*8.64))
  drink(b,receiver(points,q,j),palm_at,r,age,j)
 var shock:=exp(-absf(end)*7.83)
 var energy:=k*(.39+fill*.86+flash*.41)
 var at:=p.lerp(q,.56)
 var back:=Motion.direction(p,q).cross(UP)
 var moon:=at+UP*r*(.32+.723*rise)-back*r*1.28
 if k>.001:
  var radius:=r*(.419+.144*rise+.017*flash)
  var frame:=wings(p,q)
  b.emit("redmoon",moon,frame.scaled_local(Vector3.ONE*radius),Color(t,k,flash+shock,fill))
  b.emit("shroud",moon,frame.scaled_local(Vector3.ONE*r),Color(t,k,b.salt%181,energy))
  b.emit("nocturne",moon,frame.scaled_local(Vector3.ONE*r),Color(t,k,b.salt%181,end))
  b.lamp(at,RUBY*b.tint,r*2.41,2.61*k+energy*1.41)
 var draw:=energy*(1.-smoothstep(.04,.71,end))
 Glow.shine(b,palm_at,r*(.29+fill*.49),draw*(.392+.437*flash+shock*.749),HOT)
 b.lamp(palm_at-UP*.38,RUBY*b.tint,r*.679,draw*2.71+shock*3.1)
 if end<.0:return
 Glow.fireflies(b,p,r*.713,r*.813,end,2.31,VEIL,1,b.salt)
 var keep:Color=b.tint
 b.tint*=VEIL
 Impact.spray(b,palm_at,r*.434,r*.482,end,Impact.SUN,.863,b.salt)
 Impact.smoke(b,p,r*.39,r*.531,end,Impact.SUN,1.43,b.salt)
 b.tint=keep

static func drink(b,point:Vector3,hand:Vector3,r:float,t:float,j:int)->void:
 var launch:float=Book.ROWS.bloodmoon.draw[j]-Book.ROWS.bloodmoon.after[j]
 if t<launch-.157 or t>=.79:return
 var dir:=hand-point
 if dir.length_squared()<.00001:return
 var x:=UP.cross(dir).normalized()
 if x.length_squared()<.001:x=Vector3.RIGHT
 var y:=dir.normalized().cross(x).normalized()
 var frame:=Basis(x*r,y*r,dir)
 var head:=smoothstep(launch,.0,t)
 var tail:=smoothstep(-.069,.167,t)
 var k:=smoothstep(launch-.157,launch+.13,t)*(1.-smoothstep(-.19,.13,t))
 var data:=Color(t,head,tail,j)
 var ring:=Basis(x*r,UP,Vector3(dir.x,.0,dir.z))
 if ring.z.length()>.03:b.emit("crimson",point,ring,data)
 if t<.167 and head>.001:
  b.emit("siphon",point,frame,data)
  b.emit("bloodfall",point,frame,data)
 Glow.shine(b,point,r*.37,k*(.61+exp(-absf(t+.62)*8.)*.72),HOT)
 Glow.fireflies(b,point,r*.176,r*.143,t-launch+.12,-launch+.19,VEIL,1,b.salt+j)
