# An amber vault. Each point is a real incoming direction; hit waves stay on the curved surface.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Impact=preload("res://skills/impact.gd")
const Glow=preload("res://skills/filament.gd")
const Motion=preload("res://skills/motion.gd")
const UP=Vector3.UP
const SUN=Color("#ffce73")

static func setup(b)->void:
 var glass:=preload("res://skills/glass.gd").new()
 b.layer("vault",glass.build(41,14),preload("res://skills/vault.gdshader"),24,0,glass.build(25,9))
 b.layer("ripples",b.sheet(64,47),preload("res://skills/ripples.gdshader"),64,2,b.sheet(23,19))
 b.layer("mercy",b.sheet(48,48),preload("res://skills/mercy.gdshader"),24,-5)
 b.layer("plumes_gold",b.bands(41,47,8),preload("res://skills/plumes_gold.gdshader"),24,3,b.bands(21,19,4))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,hand:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.aegis
 var end:float=t-row.after[-1]
 var strength:=smoothstep(-.36,.2,t)*(1.-smoothstep(.0,.76,end))
 var lift:=smoothstep(-row.hit,-.12,t)
 var at:=Motion.dome(q,r)
 if t<.44:
  var src:=Motion.hand(hand,p,q,1.73)
  Glow.line(b,src,at+UP*r*.16,r*.23,t,inverse_lerp(-row.hit,.0,t),Glow.GOLD,r*.32)
  Glow.shine(b,src,r*.57,lift*(1.-smoothstep(.0,.36,t)),Glow.GOLD)
 if strength<.001 and end<0.:return
 var basis:=Basis.from_scale(Vector3.ONE*r)
 var data:=Color(b.salt%103,t,end,strength)
 b.emit("vault",at,basis,data)
 if strength>.001:
  b.emit("mercy",q,basis,data)
  b.emit("plumes_gold",at,basis,data)
  b.lamp(q,SUN*b.tint,r*1.3,strength*1.46)
 Glow.fireflies(b,q,r,r*.94,t+.28,2.46,Glow.GOLD,0,b.salt)
 for i in mini(points.size(),row.after.size()):
  if points[i].is_finite():absorb(b,q,r,t-row.after[i],points[i],i,end)
 if end>=0.:
  Impact.spray(b,at+UP*r*.48,r*1.13,r*.47,end,Impact.SUN,.78,b.salt)
  Glow.fireflies(b,at,r*1.31,r*1.036,end,1.52,Color(1.94,1.21,.43),2,b.salt+71)
  Glow.shine(b,at+UP*r*.4,r*.92,1.62*exp(-end*7.8),Glow.GOLD,1.26)

static func absorb(b,q:Vector3,r:float,t:float,source:Vector3,i:int,end:float)->void:
 if t<0. or t>=1.53:return
 var root:=Motion.dome(q,r)
 var out:=Motion.surface(q,r,source)
 var at:=root+out*r
 var seed:int=b.salt+37*i
 if end<.22:
  var basis:=Motion.along(out*r,r)
  b.emit("ripples",root,basis,Color(seed%97,t,end,i))
 Impact.radial(b,at,r*.43,r*.47,t,Impact.SUN,.31,seed)
 Impact.spray(b,at,r*.58,r*.39,t,Impact.SUN,.72,seed+3)
 Glow.shine(b,at,r*.67,2.63*exp(-t*11.37),Color(1.94,1.14,.37),1.38)
 b.lamp(at-UP*r*.19,SUN*b.tint,r*.82,5.6*exp(-t*6.39))
