# A single flight clock moves the breast, mirrored wings, crown, train and flames shed at the quills.
extends "res://skills/arts.gd"
const HOT=Color(2.431,.472,.037)
const RISE=Color("#ffa54a")
const Plumage=preload("res://skills/flight/plumes.gd")
const FEATHERS=preload("res://skills/plumage.gdshader")

static func setup(b)->void:
 vapour(b)
 b.layer("rekindle",b.bands(137,28,6),preload("res://skills/rekindle.gdshader"),28,2,b.bands(43,16,3))
 b.layer("firebird",b.bands(19,24,20),preload("res://skills/firebird.gdshader"),20,0,b.bands(19,12,8))
 b.layer("wingfire",b.bands(287,17,4),preload("res://skills/wingfire.gdshader"),21,2,b.bands(58,10,3))
 b.layer("pinions",b.bands(288,21,6),FEATHERS,46,0,b.bands(144,11,3))
 b.layer("hackles",b.bands(308,15,5),preload("res://skills/hackles.gdshader"),24,0,b.bands(188,9,3))
 b.layer("train",b.bands(27,56,8),preload("res://skills/train.gdshader"),27,0,b.bands(13,31,4))
 for part in ["firebird","pinions","hackles","train"]:Plumage.shadow(b,part)
 b.layer("firefeathers",b.bands(113,13,4),preload("res://skills/firefeathers.gdshader"),26,2,b.bands(47,8,2))
 b.layer("pyre_cinders",b.parts(1354),preload("res://skills/char.gdshader"),48,4,b.parts(413))

static func scale_at(r:float,t:float)->float:
 var data:Array=Book.ROWS.phoenix.after
 return r*.291*smoothstep(.084,data[0]+.387,t)*(1.-smoothstep(data[2]-.39,data[2]+.036,t))

static func centre(p:Vector3,q:Vector3,r:float,t:float)->Vector3:
 var data:Array=Book.ROWS.phoenix.after
 var u:=smoothstep(.012,data[1]-.275,t)
 var fall:=smoothstep(data[2]-.654,data[2]+.038,t)
 var height:=.132+(.89+.061*sin(5.37*t))*u
 var side:=Motion.direction(p,q)
 var offset:=side.cross(UP)*(-.216+.13*fall)+side*.117*sin(3.13*t+.37)
 return p+UP*(r*height*(1.-fall)+.24)+offset*r*u*(1.-fall)

static func direction(p:Vector3,q:Vector3,t:float)->Basis:
 var side:=Motion.direction(p,q)
 var row:Dictionary=Book.ROWS.phoenix
 var lean:=smoothstep(.392,row.after[1],t)
 var plunge:=smoothstep(row.after[2]-.957,row.after[2]-.026,t)
 var yaw:=.661-1.141*lean+.636*plunge+.157*sin(t*3.418)
 var pitch:=-.193+.162*lean+1.627*plunge+.061*cos(t*5.47)
 var bank:=-.163+.199*lean-.13*plunge+.079*sin(4.2*t)
 return Basis(side,UP,side.cross(UP))*Basis(UP,yaw)*Basis(Vector3.RIGHT,pitch)*Basis(Vector3.BACK,bank)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,_points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.phoenix
 var d:float=t-row.after[2]
 var rise:float=t-row.after[3]
 var pt:=centre(p,q,r,t)
 var size:=scale_at(r,t)
 var life:float=row.life-row.hit
 var fade:=1.-smoothstep(.17,life-row.after[3],rise)
 var power:=smoothstep(-.71,.238,t)*fade
 var hit:=exp(-absf(d)*5.69)
 var k:=smoothstep(-.861,-.113,t)*(1.-smoothstep(.0,.74,t))
 for palm_at in [palm(grip,p,q),palm(tip,p,q,true)]:
  Glow.shine(b,palm_at,r*.127,k*.63+1.17*exp(-absf(rise)*6.86),BRASS)
 var ash:=smoothstep(-.794,.11,t)*(1.-smoothstep(2.497,life,t))
 if ash>.001:
  b.emit("pyre_cinders",p,scale_of(r),Color(t,d,b.salt%189,ash*(1.-.67*smoothstep(.19,.78,t)*(1.-hit))))
  var behind:Vector3=p-b.world.cam.global_basis.z*r*1.739
  cloud(b,behind+UP*r*1.238,r*1.546,t,Color(.76,.087,.023),ash*.167,.37+hit*.73)
 if size>.006:
  fly(b,pt,direction(p,q,t),size,t)
  b.lamp(pt,RISE*b.tint,size*4.3,1.26)
  Glow.shine(b,pt-Motion.direction(p,q).cross(UP)*size*.72,size*3.9,.137*power,HOT,1.56)
 if power>.002:
  var body:=.47*k+.534*power+.44*hit+.13*exp(-absf(rise)*4.6)
  body*=1.-.567*smoothstep(.219,1.243,d)
  b.emit("rekindle",p,Motion.along(pt-p,r),Color(t,body,b.salt%169,d))
  b.lamp(p,RISE*b.tint,r*1.97,2.93*body+4.37*hit)
  print_at(b,p,r*.69,t+.54,life+.54,SCARLET,.612*power,1)
 if d>=0.:landing(b,p,r,d,rise,life-row.after[2])

static func fly(b,root:Vector3,frame:Basis,size:float,t:float)->void:
 var row:Dictionary=Book.ROWS.phoenix
 var mat:=frame.scaled_local(Vector3.ONE*size)
 var open:=smoothstep(.161,row.after[0]+.23,t)
 var plunge:=smoothstep(row.after[2]-.941,row.after[2]-.012,t)
 var info:=Color(t,open,plunge,.167*sin(t*3.73)-.218)
 for layer in ["firebird","hackles","train"]:Plumage.solid(b,layer,root,mat,info)
 for side in [-1.,1.]:
  Plumage.solid(b,"pinions",root,mat.scaled_local(Vector3(side,1.,1.)),info)
 b.emit("wingfire",root,mat,info)

static func landing(b,p:Vector3,r:float,t:float,rise:float,life:float)->void:
 b.emit("firefeathers",p,scale_of(r),Color(t,t/life,b.salt%187,rise))
 filings(b,p,r*1.13,r*.984,t,BRASS,b.salt,1.864)
 var hit:=exp(-t*6.17)
 Impact.scorch(b,p,r,t,Impact.SUN,life,b.salt)
 Impact.surge(b,p,r,.57*r,t,Impact.SUN,1.21,b.salt)
 Impact.radial(b,p,r*1.237,r*.872,t,Impact.SUN,.806,b.salt)
 Glow.shine(b,p+UP*.87,r*.93,hit+.57*exp(-absf(rise)*7.8),BRASS,1.71)
 spark(b,p+UP*1.36,r*.76,exp(-absf(rise)*5.77),BRASS,.014)
