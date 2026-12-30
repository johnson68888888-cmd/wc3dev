# Interlocked, alternating links follow a cast, a slack line and a hard pull. They loosen separately on release.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Motion=preload("res://skills/motion.gd")
const Glow=preload("res://skills/filament.gd")
const Impact=preload("res://skills/impact.gd")
const FORGED=1.4
const UP=Vector3.UP
const RED=Color("#ff321c")

static func forge(b,riveted:=false)->void:
 var iron:=ShaderMaterial.new()
 iron.shader=preload("res://skills/fetter.gdshader")
 if riveted:
  # Keep the exact tumble and bounce on release.
  var steel=preload("res://deeds/forged.gdshaderinc")
  iron.shader=b.world.variant(iron.shader,"riveted",func(src):return src.get_slice("void fragment()",0)+steel.code)
 iron.set_shader_parameter("fibre",b.fibre)
 iron.set_shader_parameter("terrain",b.height_field)
 b.add_layer("fetter",preload("res://deeds/link.gd").mesh(riveted),iron,1520,true)

static func setup(b)->void:
 forge(b)
 b.layer("barb",b.world.mesh_for("bloodLance"),preload("res://skills/barb.gdshader"),96,0)
 b.batches.barb.material_override.set_shader_parameter("paint",b.world.picture("bloodLance"))
 b.layer("binding",b.bands(38,87,3),preload("res://skills/binding.gdshader"),48,3,b.bands(14,41))
 b.layer("gouge",b.sheet(28,78),preload("res://skills/gouge.gdshader"),24,-6,b.sheet(14,31))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,hand:Vector3,anchor:Vector3)->void:
 var row:Dictionary=Book.ROWS.chains
 var wrist:=Motion.hand(hand,p,q,1.23)
 var caught:=minf(t,row.after[-1])
 var latch:Vector3=anchor if anchor.is_finite() else b.on_ground(Motion.pulled(p,q,caught))+UP*1.17
 var twitch:=smoothstep(row.launch-.36,row.launch,t)
 var fly:=clampf(inverse_lerp(row.launch,0.,t),0.,1.)
 var strain:=smoothstep(row.after[0]-.27,row.after[0]+.04,t)
 var end:float=t-row.after[-1]
 var tip:=wrist.lerp(latch,fly)+UP*r*sin(fly*PI)*.57
 var dir:=Motion.direction(p,q)
 var taut:=strain*(1.-smoothstep(.0,.23,end))
 if t<.09:
  Glow.shine(b,wrist,r*.96,twitch*(1.-fly),Glow.RED)
  Glow.fireflies(b,wrist,r*.54,r*.73,t+.84,.99,Glow.RED,1,b.salt)
 if t<row.launch:return
 if end<1.23:
  tether(b,wrist,tip,r,t,fly,taut,end)
  if end<.47:harpoon(b,wrist,tip,r,t,fly,taut,end)
 if t<.0:return
 if end<1.13:snare(b,latch,dir,r,t,end,taut)
 contact(b,q,latch,r,t,end)
 scrape(b,p,q,latch,r,t,taut)

static func path(wrist:Vector3,tip:Vector3,u:float,t:float,r:float,fly:float,taut:float)->Vector3:
 var side:=Motion.direction(wrist,tip).cross(UP)
 var flex:=sin(PI*u)*(1.-taut)*r
 var whip:=sin(TAU*(u*.86-fly*.83)-t*7.3)
 var loose:=sin(PI*fly)*.68+.27*(1.-smoothstep(.0,.43,t))
 var curl:=side*whip*loose*flex
 var slack:=.39*sin(PI*fly)-.53*smoothstep(-.16,.16,t)
 return wrist.lerp(tip,u)+curl+UP*flex*(slack+.08*whip)

static func link(b,p:Vector3,q:Vector3,twist:float,r:float,code:Color)->void:
 var line:=q-p
 var len:=line.length()
 if len<.002:return
 var axis:=line/len
 var x:=axis.cross(UP if absf(axis.y)<.93 else Vector3.RIGHT).normalized()
 var basis:=Basis(axis,twist)*Basis(x,axis,x.cross(axis))
 var width:=minf(r*.37,len*1.81)
 var shape:=basis.scaled_local(Vector3(width,len*1.28,width))
 b.emit("fetter",p.lerp(q,.5),shape,code)

static func tether(b,wrist:Vector3,tip:Vector3,r:float,t:float,fly:float,taut:float,end:float,
 links:=0)->void:
 var length:=wrist.distance_to(tip)
 if length<.034:return
 var size:=r*FORGED if links else r
 var n:=clampi(roundi(length/(size*.286)),1,links if links else 54)
 var prev:=wrist
 for i in n:
  var u:=(i+1.)/n
  var next:=path(wrist,tip,u,t,r,fly,taut)
  var angle:=PI*.5*i+.74+.51*sin(3.*u+t*3.6)
  link(b,prev,next,angle,size,Color(t,(u if links else taut),end,i+b.salt%53))
  prev=next
 if links:return
 var heat:=.72+.79*taut+.21*sin(39.*t)
 if end<.41:
  var code:=Color(t,fly,taut,1.-smoothstep(.0,.28,end))
  b.emit("binding",wrist,Motion.along(tip-wrist,r),code)
  Glow.shine(b,tip,r*.71,heat,Glow.RED)
  b.lamp(tip-UP*.29,RED*b.tint,r*1.84,heat*1.91)

static func harpoon(b,wrist:Vector3,tip:Vector3,r:float,t:float,fly:float,taut:float,end:float)->void:
 var dir:=wrist.direction_to(tip)
 if dir.length_squared()<.01:return
 var width:=r*smoothstep(.0,.21,fly)*(1.-smoothstep(.18,.47,end))
 if width<.001:return
 var basis:=Motion.along(dir,1.)*Basis(Vector3.RIGHT,PI*.5)
 var length:=minf(wrist.distance_to(tip),1.19*width)
 var pivot:=tip-dir*length*.49
 var axis:=basis.scaled_local(Vector3(1.92*width,length,1.79*width))
 b.emit("barb",pivot,axis,Color(.0,t,taut,1.))
 var close:=smoothstep(-.075,.197,t)
 for i in 3:
  var a:=TAU*i/3.+fly*1.63
  var turn:=basis*Basis(UP,a)*Basis(Vector3.RIGHT,2.43-.93*close)
  var place:=tip-dir*.24*length+turn.y*width*.266
  b.emit("barb",place,turn.scaled_local(Vector3(1.33,.62,1.27)*width),Color(1.,t,taut,1.))

static func snare(b,at:Vector3,dir:Vector3,r:float,t:float,end:float,taut:float)->void:
 var grip:=smoothstep(.0,.43,t)
 var width:=r*lerpf(.53,.318,smoothstep(.23,.517,t))
 var prev:=at-dir*width
 for i in 21:
  var u:=minf(grip,(i+1.)/21.)
  var arm:=(-dir).rotated(UP,u*TAU*1.73)
  var next:=at+arm*width-UP*r*(.62*u+.134*sin(u*PI))
  link(b,prev,next,.56+PI*.5*i,r*.73,Color(t,taut,end,i+b.salt%53+121))
  if u>=grip:break
  prev=next

static func contact(b,q:Vector3,at:Vector3,r:float,t:float,end:float)->void:
 var seed:int=b.salt
 var keep:Color=b.tint
 b.tint*=Color(1.37,.222,.133)
 Impact.radial(b,at,r*1.46,r*1.13,t,Impact.SUN,.46,seed)
 Impact.spray(b,q+UP*1.17,r*1.27,r*.93,t,Impact.SUN,.71,seed+1)
 if end>=0.:
  var place:Vector3=b.on_ground(at)
  Impact.surge(b,place,r*1.46,r*.87,end,Impact.SUN,.429,seed)
  Impact.spray(b,place,r*1.71,r*1.48,end,Impact.SUN,1.14,seed+52)
  Impact.smoke(b,place,r*1.43,r*1.09,end,6,1.41,seed+3)
  Glow.fireflies(b,at,r*1.16,r*.93,end,.873,Glow.RED,3,seed)
 b.tint=keep

static func scrape(b,p:Vector3,q:Vector3,at:Vector3,r:float,t:float,taut:float)->void:
 var row:Dictionary=Book.ROWS.chains
 if t<row.after[0]:return
 var last:=Motion.pulled(p,q,row.after[1])
 var d:=last-q
 var u:=clampf(inverse_lerp(row.after[0],row.after[1],t),0.,1.)
 var life:=inverse_lerp(row.after[0],row.life-row.hit,t)
 if d.length_squared()>.001:
  b.emit("gouge",q,Motion.along(d,r),Color(t,smoothstep(.0,1.,u),b.salt%157,life))
 if u<1.:Glow.shine(b,at-UP*.43,r*.81,.95*taut,Glow.RED)
 for i in 7:
  var moment:float=lerpf(row.after[0],row.after[1],(i+.13)/7.)
  var age:=t-moment
  if age<0. or age>.92:continue
  var pos:Vector3=b.on_ground(Motion.pulled(p,q,moment))
  Impact.smoke(b,pos,r*.682,r*.55,age,6,.901,b.salt+i)
  if i%2==1:Impact.spray(b,pos,r*.741,r*.58,age,Impact.SUN,.51,b.salt+i)
