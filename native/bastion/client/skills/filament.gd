# Luminous strands between two sockets, with a travelling head and a tapered wake.
extends RefCounted
const Motion=preload("res://skills/motion.gd")
const Impact=preload("res://skills/impact.gd")
const MINT=Color(.32,1.45,.74)
const GOLD=Color(1.6,.85,.21)
const RED=Color(1.37,.069,.014)
const NIGHT=Color(.43,.39,1.67)

static func setup(b)->void:
 b.layer("filament",b.bands(19,62,3),preload("res://skills/filament.gdshader"),80,5,b.bands(7,24))
 b.layer("fireflies",b.parts(713),preload("res://skills/fireflies.gdshader"),56,5,b.parts(179))

static func line(b,from:Vector3,to:Vector3,r:float,t:float,u:float,dye:Color,lift:=.0,tail:=.68)->void:
 if u<=0. or u>=1.+tail or from.distance_squared_to(to)<.00001:return
 var keep:Color=b.tint
 b.tint*=dye
 b.emit("filament",from,Motion.along(to-from,r),Color(u,t,lift,tail))
 b.tint=keep

static func fireflies(b,p:Vector3,r:float,h:float,t:float,life:float,dye:Color,style:int,seed:int)->void:
 if t<.0 or t>=life:return
 var keep:Color=b.tint
 b.tint*=dye
 b.emit("fireflies",p,Basis.from_scale(Vector3(r,h,r)),Color(style,t,seed%673,t/life))
 b.tint=keep

static func shine(b,p:Vector3,r:float,k:float,dye:Color,wide:=1.)->void:
 if k<.002:return
 var keep:Color=b.tint
 b.tint*=dye*Color(.407,1.04,3.18)
 Impact.glow(b,p,r*wide,r,Impact.SUN,k,.03)
 b.tint=keep
