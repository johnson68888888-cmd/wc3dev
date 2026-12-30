# A radial freeze crosses each body before its individually rooted crown grows and splinters.
extends "res://skills/sequence.gd"
const LIGHT=Color("#74eaff")
const CRYSTAL=preload("res://skills/crystal.gdshader")
const PIECES=preload("res://skills/debris.gd")

static func setup(b)->void:
 group(b,"crystals","iceSpire",CRYSTAL,68,24)
 await b.rest()
 group(b,"collars","iceSpire",CRYSTAL,9,5)
 await b.rest()
 group(b,"splinters","iceShard",preload("res://skills/icefall.gdshader"),144,34)
 await b.rest()
 surface(b,"freeze_front",preload("res://skills/rime.gdshader"))
 b.layer("dusting",b.parts(1087),preload("res://skills/dusting.gdshader"),32,4,b.parts(283))

static func group(b,id:String,mesh:String,shader:Shader,n:int,low:int)->void:
 var mat:=ShaderMaterial.new()
 mat.shader=shader
 mat.set_shader_parameter("terrain",b.height_field)
 mat.set_shader_parameter("samples",b.samples)
 if shader==CRYSTAL:
  mat.set_shader_parameter("paint",b.world.picture(mesh))
  mat.set_shader_parameter("fibre",b.fibre)
 var count:=72 if id=="collars" else 24
 b.reduced[id]="far-"+id
 b.add_layer(id,PIECES.block(b.world,[mesh],n),mat,count,shader==CRYSTAL)
 b.add_layer(b.reduced[id],PIECES.block(b.world,[mesh],low),mat,count,shader==CRYSTAL)

static func submit(b,id:String,p:Vector3,r:float,t:float,end:float,extra:float)->void:
 var index:float=1+b.salt%b.randoms.size()
 if b.world.active_land<0:index=-index
 b.emit(id,p,scale_of(r),Color(t,end,index,extra))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.glacier
 var end:float=t-row.after[1]
 var power:=opening("glacier",t,1.31)
 var axis:=Basis.from_scale(Vector3(r,1.,r))
 if t<.35:
  for i in 2:
   var src:=palm(grip if i else tip,p,q,i==0)
   var to:=q+UP*.14
   var u:=inverse_lerp(-.482,.0,t)
   Glow.line(b,src,to,r*.32,t,u,ICE,.11,.68)
   Glow.shine(b,src,r*.23,1.61*power*(1.-smoothstep(-.05,.29,t)),ICE)
 b.emit("freeze_front",q,axis,Color(t/row.after[0],t,b.salt%147,power))
 b.emit("dusting",q,scale_of(r),Color(end,t,b.salt%47,power))
 if t<.0:return
 var start:=1.-smoothstep(.0,.73,t)
 var flash:=exp(-absf(end)*8.74)
 b.lamp(q,LIGHT*b.tint,r*1.41,(1.64+start*4.7+flash*3.1)*power)
 Glow.shine(b,q+UP*r*.084,r*.91,1.86*start+flash,ICE,2.36)
 if t<row.after[0]:
  var front:float=maxf(.02,t/row.after[0])
  Glow.fireflies(b,q,r*front,r*.073,t,row.after[0],ICE,3,b.salt)
 if end<.368:submit(b,"crystals",q,r,t,end,row.after[0])
 for i in count(points):
  var at:=receiver(points,q,i)
  var age:=t-frozen(q,at,r)
  if age>=0.:prison(b,at,r,age,end,i)
 if end>=.0:submit(b,"splinters",q,r,end,.0,row.life-row.hit-row.after[-1])

static func prison(b,at:Vector3,r:float,t:float,end:float,i:int)->void:
 var p:Vector3=b.on_ground(at)
 var h:=clampf((at.y-p.y)*1.59,.18*r,.68*r)
 var k:=1.-smoothstep(.0,.62,t)
 var flash:=exp(-absf(end)*9.)
 if end<.368:submit(b,"collars",p,h,t,end,-1.-i)
 Glow.shine(b,at,r*.43,k*1.51+flash*1.26,ICE,1.7)
 b.lamp(p,LIGHT*b.tint,r*.63,1.83*k+flash*3.41)
 if t<.98:Impact.spray(b,p,h*.76,h*1.72,t,Impact.ICE,.96,b.salt+i)
 if end>=0.:
  Impact.spray(b,at,h*1.26,h,end,Impact.ICE,1.04,b.salt+83*i)
  Impact.smoke(b,p,r*.428,r*.56,end,Impact.ICE,1.41,b.salt+i)
