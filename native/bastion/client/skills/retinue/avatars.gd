# Match the fist, breath and paws to the same skinned points that the camera and hit reaction use.
extends "res://skills/retinue/craft.gd"
const Edge=preload("res://skills/edge_track.gd")
const FLARE=Color(2.16,.773,.101)
const MIST=Color(.434,.686,.851)

static func fist_phase(t:float)->float:
 var lean:=smoothstep(-.936,-.226,t)
 var wind:=clampf(1.+t/.218,.0,1.)
 var strike:=wind*wind*(1.718-.718*wind)
 var back:=smoothstep(.125,1.094,t)
 return .36*lean+.177*strike+.463*back

static func idol(b,p:Vector3,q:Vector3,r:float)->Transform3D:
 var d:=Motion.direction(p,q)
 var reach:=1.556*r
 var xf:=face(q,d,reach)
 var fist:Vector3=b.forms.socket("vajra","Grip1",b.forms.time("vajra","Attack",fist_phase(.0)))
 xf.origin=q+UP*1.27-xf.basis*fist
 return xf

static func golden(b,p:Vector3,q:Vector3,r:float,t:float,hand:Vector3)->void:
 var d:=Motion.direction(p,q)
 var root:=idol(b,p,q,r)
 var set_back:=window(t,-1.074,-.418,-.232,.0)+.627*smoothstep(.117,.801,t)
 root.origin-=d*.546*set_back
 var at:float=b.forms.time("vajra","Attack",fist_phase(t))
 var fist:=attach(b,"vajra",root,at,"Grip1")
 var k:=window(t,-1.038,-.564,.742,1.832)
 var attack:=window(t,-.467,-.089,.0,.343)
 var halo:=root*Vector3(.0,.81,-.238)
 b.forms.place(b,"vajra",root,at,k,attack*.51)
 portal(b,halo,d,r*.743,t,k*.582,BRASS,1)
 cloud(b,b.on_ground(root.origin),r*.72,t,IVORY,.39*k,.53)
 flash(b,fist,r*.72,FLARE,attack)
 if hand.is_finite():flash(b,hand,1.12,IVORY,attack)
 if attack>.001:
  var trail:=PackedVector3Array([fist])
  for j in [1,2]:
   var clock:float=t-.062*j
   var old:=idol(b,p,q,r)
   old.origin-=d*.546*(window(clock,-1.074,-.418,-.232,.0)+.627*smoothstep(.117,.801,clock))
   trail.append(attach(b,"vajra",old,b.forms.time("vajra","Attack",fist_phase(clock)),"Grip1"))
  for i in 4:
   var shift:=root.basis.x*(.038*i-.057)
   ribbon(b,fist+shift,trail[1]+shift,trail[2]+shift,.163,t,attack*.867,BRASS,i)
  if t<.0:pressure(b,fist,d,r*.42,t+.155,.197,FLARE,attack*.713)
 if t<.0:return
 var impact:=q+UP*1.27
 pressure(b,impact,d,r*.781,t,.241,BRASS,1.243,1.159)
 contact_mark(b,impact,d,r*.784,t,IVORY,1.271)
 gust(b,impact,d,r*1.14,t,BRASS,1.23)
 Impact.surge(b,q,r,r*.374,t,Impact.SUN,.572,b.salt)
 Impact.contact(b,q,r*.711,t-.026,Impact.SUN,1.743,b.salt,.592,.789)

static func dragon_pose(p:Vector3,q:Vector3,r:float,t:float)->Transform3D:
 var d:=Motion.direction(p,q)
 var rise:=smoothstep(-1.29,-.56,t)
 var rear:=window(t,-1.16,-.452,-.342,-.111)
 var knock:=window(t,-.211,-.094,.036,.36)
 var off:=smoothstep(1.831,2.823,t)
 var at:=p-d*(1.84+.29*knock+.874*off)+UP*(.106+1.262*rise-.71*off)
 at.y+=.093*sin(3.71*t+.34)+.029*sin(12.814*t)
 var frame:=face(at,d,r*2.673,.053*sin(t*3.16))
 frame.basis*=Basis(Vector3.RIGHT,.191-.31*rear-.061*knock-.243*off)
 return frame

static func part(x:float)->float:
 return x*x*(2.-x)

static func torrent(b,p:Vector3,q:Vector3,r:float,t:float,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.torrent
 var k:=window(t,-1.273,-.62,2.045,2.98)
 var active:=window(t,-.339,-.094,1.63,1.93)
 var age:=clampf((t+.96)/2.963,.0,1.)
 if age<.108:age=.108*part(age/.108)
 elif age>.9:age=1.-.1*part((1.-age)*10.)
 var at:float=b.forms.time("dragon","Attack",age)
 var dragon:=dragon_pose(p,q,r,t)
 var mouth:=attach(b,"dragon",dragon,at,"Skull")
 var target:=chest(q,points)
 var dir:=(target-mouth).normalized()
 var nozzle:=smoothstep(-.635,-.229,t)
 var progress:=clampf(1.-t/row.launch,.0,1.)
 b.forms.place(b,"dragon",dragon,at,k,.847*active)
 var neck:=dragon*Vector3(.0,.056,-.187)
 portal(b,neck,UP,r*1.42,t,k*.78,SEA)
 cloud(b,neck,r*1.392,t,MIST,k*.673,.58)
 cloud(b,neck-UP*.482,r*.794,t,SEA,k*.48,.14)
 flash(b,mouth,r*.95,SEA,active+.83*nozzle*(1.-progress))
 Glow.fireflies(b,mouth,r*.77,r*.89,t+.814,2.961,SEA,1,b.salt)
 if t<row.launch:return
 if active>.002:
  var flow:=Motion.along(target-mouth,r*.711)
  var water:=Color(progress,t,active*.758,b.salt%73)
  colour(b,"dragon_tide",mouth,flow,water,SEA)
  colour(b,"dragon_spray",mouth,flow,water,MOON)
  jets(b,mouth,target,r*.687,t,progress,Color(.051,.517,.981),active*.247,2)
  if progress<1.:
   var bow:=mouth.lerp(target,progress)
   flash(b,bow,.966,SEA,active*.684)
   gust(b,bow,dir,.837,t-row.launch,MOON,.638)
 if t<0.:return
 b.wash(q,r*1.541,t,3.37,true)
 var wave:=.683+.266*sin(t*16.513)
 flash(b,target,r,SEA,wave*active)
 for i in 5:
  var a:=t-beat(row,i)
  var foot:Vector3=b.on_ground(target)
  if a<.0:continue
  pressure(b,target,dir,r*.681,a,.291,MOON,.782)
  Impact.surge(b,foot,r*1.03,r*.329,a,Impact.ICE,.74,b.salt+i)
  Impact.spray(b,foot,r*1.36,r*1.47,a,Impact.ICE,1.312,b.salt+i)
  gust(b,target,dir+UP*.45,r,a,SEA,.78)
  cloud(b,foot,r,a,MIST,.413*exp(-a*2.46),.923)

# The forepaws close on either side of the chest. Carry forward velocity into a sliding landing after contact.
static func pounce(p:Vector3,q:Vector3,t:float,r:float)->Vector3:
 var d:=Motion.direction(p,q)
 var u:=clampf(1.+t/.549,.0,1.)
 var push:=u*u*(2.-u)
 var start:=p-d*.23*smoothstep(-1.146,-.57,t)
 var end:=q-d*.792*r
 var brake:=clampf(t/.433,.0,1.)
 var drift:=start.distance_to(end)*(.433/.549)*brake*(1.-.5*brake)
 var v:=clampf((t+.549)/.746,.0,1.)
 var air:=4.*v*(1.-v)*window(t,-.549,-.461,.141,.197)
 return start.lerp(end,push)+d*drift+UP*(.841+.156*r)*air

static func leap(p:Vector3,q:Vector3,t:float,r:float)->Transform3D:
 var spring:=window(t,-.549,-.281,-.213,-.028)
 var angle:=-.281*spring+.128*window(t,-.203,-.017,.054,.188)
 var root:=face(pounce(p,q,t,r),Motion.direction(p,q),r*1.394)
 root.basis*=Basis(Vector3.RIGHT,angle)
 return root

static func stride(t:float)->float:
 var load:=.279*smoothstep(-1.116,-.524,t)
 var reach:=.299*smoothstep(-.524,-.051,t)
 return load+reach+.422*smoothstep(.013,.406,t)

static func claws(b,p:Vector3,q:Vector3,t:float,r:float)->void:
 var k:=window(t,-.468,-.317,.011,.221)
 if k<.003 or b.distant:return
 var paws:=PackedVector3Array()
 for i in 3:
  var clock:=t-i*.071
  var frame:=leap(p,q,clock,r)
  var at:float=b.forms.time("tiger","Attack",stride(clock))
  for pin in ["Shoulder1Paw","Shoulder-1Paw"]:paws.append(attach(b,"tiger",frame,at,pin))
 for j in 2:
  var side:=Motion.direction(p,q).cross(UP)*(1. if j else -1.)
  for finger in [-1,0,1]:
   var bias:Vector3=side*.085*finger
   ribbon(b,paws[j]+bias,paws[j+2]+bias*1.3,paws[j+4]+bias*1.67,.099,t,k*.836,IVORY,j)
  Glow.shine(b,paws[j],.413,k*.661,IVORY)

static func tiger(b,p:Vector3,q:Vector3,r:float,t:float)->void:
 var d:=Motion.direction(p,q)
 var gain:=window(t,-1.316,-.725,.912,1.753)
 var root:=leap(p,q,t,r)
 var at:=root.origin
 var flash_in:=exp(-absf(t+.913)*5.13)
 var flash_out:=exp(-absf(t-1.329)*5.21)
 var rest:=1.-window(t,-1.177,-.674,.299,.658)
 var layers:Vector4=b.forms.layers("tiger",Vector4(fposmod(t*.413,1.),rest,.0,.0))
 b.forms.place(b,"tiger",root,b.forms.time("tiger","Attack",stride(t)),gain,flash_in+flash_out,.0,layers)
 shadow(b,at,d,r,gain*.622,.49)
 flash(b,at+UP,r,IVORY,flash_in+flash_out)
 Glow.fireflies(b,p,r*.65,r*.81,t+1.36,1.64,IVORY,2,b.salt)
 ground_dust(b,p,r*.743,t+.549)
 claws(b,p,q,t,r)
 var n:=d.cross(UP)
 for i in 3:
  var claw:=q+UP*1.09+n*(i-1)*.214
  var drop:=d*.38-UP*.98+n*.478
  jets(b,claw-drop,claw+drop,.436,t,smoothstep(-.026,.044,t),IVORY,window(t,-.026,.0,.066,.31))
 if t<0.:return
 contact_mark(b,q+UP*1.09,d,r*.638,t,IVORY,1.21)
 gust(b,q+UP,d*.76+UP*.36,r,t,BRASS)
 pressure(b,q+UP*1.09,d,r*.649,t,.208,IVORY,.82)
 Impact.contact(b,q,r*.79,t,Impact.SUN,1.48,b.salt,.693,.93)
 var plant:=leap(p,q,.197,r)
 var stamp:float=b.forms.time("tiger","Attack",stride(.197))
 for j in 2:
  var paw:=attach(b,"tiger",plant,stamp,"Shoulder1Paw" if j else "Shoulder-1Paw")
  footprint(b,paw,d,t-.197,1.193,.963,BRASS,j)
  Edge.scuff(b,paw,d,r*.68,t-.197,.932,IVORY)
