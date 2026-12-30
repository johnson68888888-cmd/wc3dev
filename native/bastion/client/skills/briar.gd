# Thornwood punches through scattered patches of soil. The large boughs close above the smaller living restraints.
extends "res://skills/sequence.gd"
const BARK=preload("res://skills/heartwood.gdshader")
const PALE=Color(.78,1.74,.34)
const LAMP=Color("#b4eb75")

static func setup(b)->void:
 dye_mesh(b,"thorn_arch","stag-thorn-arch",BARK,256,0,true)
 dye_mesh(b,"snags","stag-thorn-spire",BARK,324,0,true)
 dye_mesh(b,"runners_wood","stag-thorn-creeper",BARK,247,0,true)
 await b.rest()
 b.layer("withes",b.bands(11,69,9),preload("res://skills/withes.gdshader"),96,0,b.bands(7,29,6))
 b.layer("fronds",b.bands(193,13,4),preload("res://skills/fronds.gdshader"),31,0,b.bands(96,7,3))
 b.layer("blossoms",b.bands(264,11,4),preload("res://skills/blossoms.gdshader"),32,0,b.bands(112,7,2))
 surface(b,"mulch",preload("res://skills/mulch.gdshader"))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.briar
 var cinch:float=t-row.after[1]
 var end:float=t-row.after[2]
 var growth:=smoothstep(-.32,.18,t)
 var power:=opening("briar",t,1.741)
 var green:=growth*(1.-smoothstep(.0,.83,end))
 if t<.47:
  for i in 2:
   var pos:=palm(grip if i else tip,p,q,i==0)
   var dst:=q+Motion.direction(p,q).cross(UP)*(.43 if i else -.43)*r+UP*.09
   Glow.line(b,pos,dst,r*.24,t,inverse_lerp(-.68,.0,t),PALE,.082)
   Glow.shine(b,pos,r*.19,1.36*power*(1.-smoothstep(.0,.36,t)),PALE)
 b.emit("mulch",q,Basis.from_scale(Vector3(r,1.,r)),Color(t,cinch,b.salt%239,power))
 if t<-.273:return
 b.emit("fronds",q,scale_of(r),Color(end,t,b.salt%239,power))
 var lock:=smoothstep(-.71,.13,cinch)
 if end<1.12:roots(b,q,r,t,lock,end)
 if green>.001:
  b.emit("withes",q,scale_of(r),Color(t,lock,b.salt%239,green))
  b.emit("blossoms",q,scale_of(r),Color(t,lock,b.salt%239,green))
  for j in count(points):coil(b,q,receiver(points,q,j),r,t-row.after[0],lock,green,j)
  var flash:=exp(-absf(cinch)*7.)
  b.lamp(q,LAMP*b.tint,r*1.487,(1.39+2.7*flash)*green)
  Glow.shine(b,q+UP*.54*r,.71*r,.087*green+.42*flash,PALE)
 Glow.fireflies(b,q,r*.84,r*1.14,t+.23,4.323,PALE,0,b.salt)
 if not b.distant:
  Glow.fireflies(b,q,r,r*1.04,end,1.72,Glow.MINT,3,b.salt+13)

## `girth` thins the boughs of a wide circle. Those before the camera bend low and leave the middle in sight.
static func roots(b,q:Vector3,r:float,t:float,lock:float,end:float,girth:=1.)->void:
 var eye:=Motion.direction(q,b.world.cam.position)
 for i in 10:
  var v:Vector4=b.randoms[(b.salt+i*37)%b.randoms.size()]
  var a:=i*2.39996+.214*v.x
  var d:=Vector3(sin(a),0.,cos(a))
  var pos:Vector3=b.on_ground(q+d*r*(.831+.094*v.z))
  var age:=t-.36*v.w
  var fade:=1.-smoothstep(.073+.31*v.z,.63+.42*v.z,end)
  var length:=smoothstep(-.037,.53+.47*v.z,age)
  var wide:=smoothstep(-.114,.29,age)
  if fade<.004 or wide<.004:continue
  var front:=maxf(.0,d.dot(eye))
  var open:=smoothstep(.32,.79,front)
  var high:=r*(.573+.428*v.z)*(1.-.823*open)
  var width:=r*(.254+.267*v.w)*wide*fade*girth
  var twist:=Basis(UP,a+PI+v.y*(.22+.217*length)+sin(2.41*t+i)*.046)
  var tip:=.14+length*.71+lock*.34+.081*sin(2.7*age+v.y)*length
  var shape:=twist*Basis(Vector3.RIGHT,-.16+lock*.39)
  var base:=pos-UP*high*(.061+.27*(1.-length)+.86*(1.-fade))
  var axis:=shape.scaled_local(Vector3(width,high*tip,r*(.47+.73*lock)*length*(1.-.721*open)*sqrt(girth)+.037))
  b.emit("thorn_arch",base,axis,Color(length,t,v.z,lock*fade))
  if i%2==0 or v.z>.47:sprout(b,pos,d,twist,r*fade*(1.-.463*open)*sqrt(girth),age,v)
  if not b.distant or i%3==0:dirt(b,pos,r,age,end,b.salt+i)

static func sprout(b,pos:Vector3,way:Vector3,turn:Basis,r:float,t:float,v:Vector4)->void:
 var size:=smoothstep(.017,.376,t)
 if size<.003:return
 var where:Vector3=b.on_ground(pos+way*r*.09)
 var axis:=turn*Basis(Vector3.RIGHT,-.561-.37*v.z)
 var height:=r*(.291+.28*v.w)*size
 var sc:=Vector3(height*.69,height,height*.76)
 b.emit("snags",where,axis.scaled_local(sc),Color(size,t,v.w,.63))
 var floor_at:Vector3=b.on_ground(pos+way*r*.018)
 var path:=turn*Basis(UP,-1.56+.31*v.y)
 b.emit("runners_wood",floor_at,path.scaled_local(Vector3(.814,.68,.72)*r*size),Color(size,t,v.w,.31))

static func dirt(b,pos:Vector3,r:float,t:float,end:float,seed:int)->void:
 var age:=t if end<0. else end
 if age<.0 or age>1.07 or seed%2==0:return
 var keep:Color=b.tint
 b.tint*=Color(.47,.389,.147)
 Impact.smoke(b,pos,r*.37,r*.32,age,Impact.SUN,1.04,seed)
 if not b.distant and seed%3==1:Impact.scatter(b,pos,r*.28,age,Impact.SUN,1.034,seed,.72,.81)
 b.tint=keep

static func coil(b,q:Vector3,mark:Vector3,r:float,t:float,lock:float,k:float,j:int)->void:
 if t<-.383:return
 var source:=wrap_point(b,q,mark,r)
 var h:=clampf(mark.y-source.y,.076*r,.73*r)
 var width:=clampf(.38*h,.043*r,.214*r)
 var axis:=Basis.from_scale(Vector3(width,h*1.41,width))
 b.emit("withes",source,axis,Color(t,lock,(b.salt+19*j)%239,-k))
 var glow:=exp(-absf(t)*5.7)
 Glow.shine(b,mark,r*.327,glow*.93,Glow.MINT)
 b.lamp(source,LAMP*b.tint,r*.58,k*.69+glow*1.29)
