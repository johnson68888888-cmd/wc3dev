# A swarm descends through two banks, breaks apart on impact, then returns as a single golden strike.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Impact=preload("res://skills/impact.gd")
const Bolt=preload("res://skills/leader.gd")
const UP=Vector3.UP

static func setup(b)->void:
 var steel=preload("res://skills/volley.gdshader")
 b.layer("volley",b.bands(756,35,4),steel,18,2,b.bands(261,16,2))
 b.layer("tails",b.bands(756,33),steel,18,2,b.bands(261,13))
 b.layer("billow",b.parts(117),preload("res://skills/billow.gdshader"),16,0,b.parts(64))
 b.layer("eruption",b.bands(39,36,14),preload("res://skills/eruption.gdshader"),16,1,b.bands(19,16,6))
 b.layer("coils",b.bands(197,73),preload("res://skills/return.gdshader"),16,3,b.bands(73,29))
 b.layer("brand",b.bands(2,109,8),preload("res://skills/brand.gdshader"),16,1)
 b.layer("temper",b.bands(14,77,9),preload("res://skills/temper.gdshader"),16,2,b.bands(7,33,4))
 b.layer("forge",b.bands(113,79,2),preload("res://skills/forge.gdshader"),16,3,b.bands(113,23))
 b.layer("filings",b.parts(839),preload("res://skills/filings.gdshader"),16,4,b.parts(263))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float)->void:
 var axis:=Basis(UP,atan2(p.z-q.z,q.x-p.x)).scaled_local(Vector3.ONE*r)
 var seed:int=b.salt
 if t<1.99:
  var power:=1.68 if b.distant else 1.
  b.emit("volley",q,axis,Color(0.,t,seed%511,power))
  b.emit("tails",q,axis,Color(1.,t,seed%511,power))
 if t>=0. and t<2.68:volley(b,q,r,t,seed)
 gather_light(b,q,axis,r,t,seed)

static func volley(b,q:Vector3,r:float,t:float,seed:int)->void:
 Impact.scorch(b,q,r*.716,t,Impact.ICE,2.53,seed)
 Impact.smoke(b,q,r*.424,r*.43,t,Impact.ICE,1.86,seed)
 var count:=5 if b.distant else 14
 for j in count:
  var v:Vector4=b.randoms[(j*19+seed)%b.randoms.size()]
  var time:float=t-j*Book.ROWS.rain.volley/float(count-1)
  if time<0.:continue
  var at:Vector3=b.on_ground(q+Vector3(v.x,0.,v.y)*r*v.z*.413)
  var lead:=1.-smoothstep(.019,.102,absf(j/float(count-1)-.759))
  Impact.glow(b,at+UP*r*.047,r*(.987+.41*lead),r*1.18,Impact.ICE,(.92+lead*1.77)*exp(-time*10.11),.42)
  if lead>.1:Impact.spray(b,at,r*1.23,r*1.379,time,Impact.ICE,.38,seed+13)
  Impact.radial(b,at,r*.61,r*.89,time,Impact.ICE,.52,seed+j)
  if time<.32:b.lamp(at,Impact.LIGHT[Impact.ICE]*b.tint,r*.98,5.32*exp(-time*11.3))
  if not b.distant and time<.42:spark(b,at,r,time,seed+j*7)
  if j%3==0:
   Impact.contact(b,at,r*(.39+.16*v.z),time,Impact.ICE,1.01,seed+j*7,1.07,1.05)
   Impact.spray(b,at,r*1.27,r*.937,time,Impact.SUN,.853,seed+5*j)

static func gather_light(b,q:Vector3,axis:Basis,r:float,t:float,seed:int)->void:
 var row:Dictionary=Book.ROWS.rain
 var gather:float=(t-row.gather)*1.079-1.49
 var end:float=t-row.after[0]
 if gather< -1.49:return
 var fall:=pow(smoothstep(-.192,.0,end),2.06)
 var lift:=smoothstep(-.491,-.219,end)
 var tip:=q+UP*r*(.736+.157*lift-.919*fall)
 var pivot:=tip+UP*r*.736
 var glow:=smoothstep(-1.411,-.893,gather)*(1.-smoothstep(.364,.79,end))
 if gather<-.089:
  b.emit("coils",pivot,axis,Color(1.,gather,seed%509,1.161))
 if not b.distant and end<.13:Impact.smoke(b,pivot,r*.43,r*.83,end+.68,4,1.13,seed+1)
 if glow>.001:
  var data:=Color(1.,end,seed%509,glow)
  var wide:=.057+.846*smoothstep(-1.299,-.864,gather)+.121*fall-.131*lift*(1.-fall)
  var shape:=axis.scaled_local(Vector3(wide,1.589,wide))
  b.emit("brand",tip,shape,data)
  b.emit("temper",tip,shape,Color(1.,end,seed%509,glow*.716))
  b.emit("forge",tip,shape,data)
  b.emit("filings",tip,shape,data)
  Impact.glow(b,pivot,r*1.543,r*3.08,Impact.SUN,glow*.279)
  Impact.glow(b,tip+UP*1.29*r,r*.87,r*.58,Impact.SUN,.35*glow,.61)
  b.lamp(tip,Impact.LIGHT[Impact.SUN]*b.tint,r*1.51,glow*2.43)
 if end<0.:return
 var fade:float=row.life-row.hit-row.after[0]
 Impact.contact(b,q,r*.91,end,Impact.SUN,fade,seed+97,1.44,1.18)
 Impact.glow(b,q+UP*.91*r,r*2.46,r*2.74,Impact.SUN,1.41*exp(-end*8.62))
 Impact.ridge(b,q,r*.74,end,Impact.SUN,fade-.05,seed+281,.77)
 Impact.surge(b,q,r*1.37,r*.541,end,Impact.SUN,.327,seed+51)
 if end<1.18:
  b.emit("billow",q,axis.scaled_local(Vector3(.93,1.04,.87)),Color(1.,end,seed%511,1.))
  b.emit("eruption",q,axis.scaled_local(Vector3(.88,.95,.81)),Color(1.,end,seed%511,1.))
  Impact.spray(b,q,r*1.24,r*1.589,end-.063,Impact.SUN,1.13,seed+81)

static func spark(b,p:Vector3,r:float,t:float,seed:int)->void:
 var k:=smoothstep(0.,.019,t)*(1.-smoothstep(.06,.369,t))
 var first:Vector4=b.randoms[seed%b.randoms.size()]
 var next:Vector4=b.randoms[(17+seed)%b.randoms.size()]
 var prev:Color=b.tint
 b.tint*=Color(.39,.81,1.29)
 var base:=p+UP*r*.019
 var arc:=base+Vector3(first.x,.0,first.y)*r*(.21+.39*first.w)
 Bolt.strike(b,base,b.on_ground(arc),r*.0028,t,k*1.34,seed,1.72,true)
 var air:=base+Vector3(next.x*.26,.14+.27*next.w,next.y*.31)*r
 Bolt.strike(b,base,air,r*.0021,t,k*.91,seed+1,1.35)
 b.tint=prev
