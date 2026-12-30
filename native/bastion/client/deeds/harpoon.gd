# A spike with swept-back barbs in two planes, keyed to the last link at the victim's chest.
extends "res://skills/lathe.gd"
const Motion=preload("res://skills/motion.gd")
const POINT=.17
const BACK=-.77
const FLUKES=4
const LIFE=.23
const EDGE_COUNT=10
const DROPS=13

func setup(b,cap:int)->void:
 turn([Vector3(.0,BACK,BLACK),Vector3(.085,BACK,GILT),Vector3(.094,-.63,EDGE),
  Vector3(.066,-.59,BLACK),Vector3(.065,-.16,GILT),Vector3(.129,-.12,EDGE),Vector3(.0,POINT,0.)],EDGE_COUNT)
 rim(.093,.025,-.66,EDGE,EDGE_COUNT)
 for i in FLUKES:fluke(TAU*i/FLUKES)
 b.layer("harpoon",mesh(),preload("res://deeds/harpoon.gdshader"),cap)
 b.layer("puncture",b.parts(DROPS),preload("res://deeds/puncture.gdshader"),cap,2)

func fluke(a:float)->void:
 var axis:=Vector3.RIGHT.rotated(Vector3.BACK,a)
 var side:=Vector3.UP.rotated(Vector3.BACK,a)
 var shoulder:=axis*.076+Vector3.FORWARD*.072
 var root:=axis*.041+Vector3.FORWARD*.36
 var spine:=axis*.232+Vector3.FORWARD*.322
 var barb:=axis*.298+Vector3.FORWARD*.613
 for sign_ in [-1.,1.]:
  var ridge:Vector3=axis*.123+Vector3.FORWARD*.283+side*.068*sign_
  quad(shoulder,spine,ridge,ridge,EDGE)
  quad(spine,barb,ridge,ridge,GILT)
  quad(barb,root,shoulder,ridge,BLACK)

static func show(b,p:Vector3,q:Vector3,fly:float,age:float,low:bool)->void:
 var scale:=smoothstep(.0,.14,fly)
 if scale<=.01:return
 var axis:=Motion.along(p.direction_to(q),1.)*Basis(Vector3.BACK,.47)
 b.emit("harpoon",q,axis.scaled_local(Vector3.ONE*scale),Color(age,.0,.0))
 if not low and age>=.0 and age<LIFE:
  b.emit("puncture",q,axis,Color(age/LIFE,b.salt%97,.0))
