# Match the fist, breath and paws to the same skinned points that the camera and hit reaction use.
extends "res://skills/retinue/craft.gd"
const Edge=preload("res://skills/edge_track.gd")
const FLARE=Color(2.16,.773,.101)
const MIST=Color(.434,.686,.851)

static func fist_phase(t:float)->float:
 var lean:=smoothstep(-.914,-.224,t)
 var strike:=smoothstep(-.206,.0,t)
 var back:=smoothstep(.125,1.094,t)
 return .36*lean+.177*strike+.463*back

static func idol(b,p:Vector3,q:Vector3,r:float)->Transform3D:
 var d:=Motion.direction(p,q)
 var reach:=1.556*r
 var xf:=face(q,d,reach)
 var fist:Vector3=b.forms.socket("vajra","Grip1",b.forms.time("vajra","Attack",fist_phase(.0)))
 xf.origin=q+UP*1.31-xf.basis*fist-d*.059*r-d.cross(UP)*.114
 return xf

static func golden(b,p:Vector3,q:Vector3,r:float,t:float,hand:Vector3)->void:
 var d:=Motion.direction(p,q)
 var root:=idol(b,p,q,r)
 var at:float=b.forms.time("vajra","Attack",fist_phase(t))
 var fist:=attach(b,"vajra",root,at,"Grip1")
 var k:=window(t,-1.01,-.391,.616,1.821)
 var attack:=window(t,-.467,-.089,.0,.343)
 var halo:=root*Vector3(.0,.81,-.238)
 b.forms.place(b,"vajra",root,at,k,attack*.51)
 portal(b,halo,d,r*.883,t,k*.781,BRASS,1)
 cloud(b,b.on_ground(root.origin),r*.72,t,IVORY,.39*k,.53)
 flash(b,fist,r*.72,FLARE,attack)
 if hand.is_finite():flash(b,hand,1.12,IVORY,attack)
 for i in 4:
  var base:Vector3=fist+root.basis.x*(.054*i-.081)
  var width:=r*(.213-.029*i)
  var knuckle:=attach(b,"vajra",root,b.forms.time("vajra","Attack",fist_phase(t-.084)),"Grip1")
  jets(b,knuckle,base,width,t,.98,BRASS,attack*.78,3)
 if t<.0:return
 var impact:=q+UP*1.24
 contact_mark(b,impact,d,r,t,IVORY,1.3)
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
 var frame:=face(at,d,r*2.673)
 frame.basis*=Basis(Vector3.RIGHT,.191-.31*rear-.061*knock-.243*off)
 return frame

static func torrent(b,p:Vector3,q:Vector3,r:float,t:float,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.torrent
 var k:=window(t,-1.273,-.62,2.045,2.98)
 var active:=window(t,-.339,-.094,1.63,1.93)
 var age:=clampf((t+.96)/2.963,.0,1.)
 var at:float=b.forms.time("dragon","Attack",age)
 var dragon:=dragon_pose(p,q,r,t)
 var mouth:=attach(b,"dragon",dragon,at,"Skull")
 var target:=chest(q,points)
 var dir:=(target-mouth).normalized()
 var nozzle:=smoothstep(-.635,-.229,t)
 var progress:=clampf(1.+t/.183,.0,1.)
 b.forms.place(b,"dragon",dragon,at,k,.847*active)
 var neck:=dragon*Vector3(.0,.056,-.187)
 portal(b,neck,UP,r*1.42,t,k*.78,SEA)
 cloud(b,neck,r*1.392,t,MIST,k*.673,.58)
 cloud(b,neck-UP*.482,r*.794,t,SEA,k*.48,.14)
 flash(b,mouth,r*.95,SEA,active+.83*nozzle*(1.-progress))
 Glow.fireflies(b,mouth,r*.77,r*.89,t+.814,2.961,SEA,1,b.salt)
 if t<row.launch:return
 jets(b,mouth,target+dir*r*.37,r*.791,t,progress,SEA,active*.541,2)
 jets(b,mouth,target,r*.319,t,progress,PEARL,active*.59,1)
 if t<0.:return
 b.wash(q,r*1.541,t,3.37,true)
 var wave:=.683+.266*sin(t*16.513)
 flash(b,target,r,SEA,wave*active)
 for i in 5:
  var a:=t-beat(row,i)
  var foot:Vector3=b.on_ground(target)
  if a<.0:continue
  Impact.surge(b,foot,r*1.03,r*.329,a,Impact.ICE,.74,b.salt+i)
  Impact.spray(b,foot,r*1.36,r*1.47,a,Impact.ICE,1.312,b.salt+i)
  gust(b,target,dir+UP*.45,r,a,SEA,.78)
  cloud(b,foot,r,a,MIST,.413*exp(-a*2.46),.923)

static func pounce(p:Vector3,q:Vector3,t:float)->Vector3:
 var d:=Motion.direction(p,q)
 var u:=clampf(1.+t/.549,.0,1.)
 var push:=u*(1.35-.35*u)
 var settle:=1.-exp(-maxf(.0,t-.074)*3.83)
 var end:=q-d*1.376
 return p.lerp(end,push)+d*1.922*settle+UP*(5.781*u*(1.-u)+.35*push*(1.-settle))

static func tiger(b,p:Vector3,q:Vector3,r:float,t:float)->void:
 var d:=Motion.direction(p,q)
 var at:=pounce(p,q,t)
 var launch:=t+.549
 var gain:=window(t,-1.316,-.725,.912,1.753)
 var action:=.246*smoothstep(-1.16,-.533,t)+.332*smoothstep(-.533,-.127,t)+.422*smoothstep(.137,.718,t)
 var angle:=-.29*sin(PI*clampf(launch/.536,.0,1.))+.084*window(t,-.146,-.013,.112,.391)
 var root:=face(at,d,r*1.394)
 root.basis*=Basis(Vector3.RIGHT,angle)
 var flash_in:=exp(-absf(t+.913)*5.13)
 var flash_out:=exp(-absf(t-1.329)*5.21)
 b.forms.place(b,"tiger",root,b.forms.time("tiger","Attack",action),gain,flash_in+flash_out)
 shadow(b,at,d,r,gain*.572,.49)
 flash(b,at+UP,r,IVORY,flash_in+flash_out)
 Glow.fireflies(b,p,r*.65,r*.81,t+1.36,1.64,IVORY,2,b.salt)
 ground_dust(b,p,r*.743,launch)
 for i in 3:
  var fur:=Vector3(.086*(i-1),.323,.164)
  var start:=pounce(p,q,t-.156)+root.basis*fur
  jets(b,start,root*fur,.251,t,1.,IVORY,window(t,-.56,-.432,.0,.127),3)
  var n:=d.cross(UP)
  var claw:=q+UP*1.09+n*(i-1)*.214
  var drop:=d*.38-UP*.98+n*.478
  jets(b,claw-drop,claw+drop,.521,t,smoothstep(-.061,.024,t),IVORY,window(t,-.061,.0,.066,.34))
 if t<0.:return
 contact_mark(b,q+UP,d,r*.87,t,BRASS,1.249)
 gust(b,q+UP,d*.76+UP*.36,r,t,BRASS)
 Impact.contact(b,q,r*.79,t,Impact.SUN,1.48,b.salt,.693,.93)
 Edge.scuff(b,q-d*.593,d,r,t-.073,1.11,IVORY)
