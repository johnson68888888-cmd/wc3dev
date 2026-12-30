# Ribs rise to meet the skeleton. One measured blade length fixes the floor contact independently of camera yaw.
extends "res://skills/retinue/company.gd"
const Edge=preload("res://skills/edge_track.gd")
const SPIRIT=Color(.087,1.63,.836)
const COLD=Color(.152,.63,.793)

static func swing(t:float)->float:
 var prepare:=.358*smoothstep(-1.47,-.338,t)
 var drop:=clampf(1.+t/.326,.0,1.)
 # The skeleton itself eases at maximum reach. Keep driving the handle until it hits.
 return prepare+.188*drop*drop*(1.81-.81*drop)+.454*smoothstep(.186,1.432,t)

static func blade(b,xf:Transform3D,t:float)->Transform3D:
 var u:=swing(t)
 var at:float=b.forms.time("ossuary","Attack",u)
 var frame:=xf.scaled_local(Vector3.ONE*SIZE.sovereign)
 return edge(frame,attach(b,"ossuary",frame,at,"Grip1"),u)

static func king_at(b,p:Vector3,q:Vector3,t:float)->Transform3D:
 var dir:=Motion.direction(p,q)
 var xf:=face(q,dir,1.)
 var tip:=blade(b,xf,.0)*UP
 var centre:=q-(tip-q)
 var height:=window(t,-2.471,-1.371,3.083,3.867)
 var growth:=smoothstep(.741,1.789,t)
 xf.origin=b.on_ground(centre)+DOWN*1.19*(1.-height)
 return xf.scaled_local(Vector3.ONE*(1.+.069*growth))

static func sovereign(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var d:=Motion.direction(p,q)
 var base:=king_at(b,p,q,t)
 var frame:=base.scaled_local(Vector3.ONE*SIZE.sovereign)
 var born:=window(t,-2.34,-1.017,2.94,3.811)
 var light:=window(t,-1.268,-.934,2.849,3.516)
 var u:=swing(t)
 var at:float=b.forms.time("ossuary","Attack",u)
 var rest:=1.-window(t,-1.976,-1.404,1.089,1.723)
 var breath:=Vector4(fposmod(t*.357,1.),rest,.0,.0)
 var heart:=attach(b,"ossuary",frame,at,"Chest",b.forms.layers("ossuary",breath))
 var heat:=light*(.673+.292*window(t,-.68,-.173,.037,.92)+.074*sin(t*4.73))
 var tip:=member(b,"sovereign",base,"Attack",u,born,.0,q,heat,t,breath)
 var surge:=exp(-absf(t+.951)*8.61)
 flash(b,heart,r*.49,SPIRIT,light*.19+surge*.84)
 var floor_point:Vector3=b.on_ground(base.origin)
 assembly(b,floor_point,heart,r,t,light)
 var fire:=window(t,-1.462,-1.148,.047,.53)*smoothstep(.77,.949,born)
 Glow.fireflies(b,floor_point,r*.831,r*1.457,t+2.417,4.15,SPIRIT,3,b.salt)
 Glow.shine(b,tip,r*.131,fire,SPIRIT)
 if t<.47:carve(b,base,d,r,t)
 if not b.distant:
  for i in 2:
   var step:=floor_point+base.basis.x*(i-.5)*1.164
   footprint(b,step,d,t+1.474-.082*i,1.651,.721,SPIRIT,i)
   footprint(b,step,d,t+.072-.126*i,1.051,.934,COLD,i)
 if t>=.0:quake(b,q,d,r,t)
 if t>.086:harvest(b,frame,heart,q,marks,t,r)

static func assembly(b,at:Vector3,heart:Vector3,r:float,t:float,light:float)->void:
 var k:=window(t,-2.613,-2.141,-.886,.14)
 var rise:=window(t,-2.421,-1.71,-.994,-.283)
 var seed:int=b.salt
 var n:=9 if b.distant else 18
 var floor_k:=window(t,-2.619,-2.262,1.98,3.61)
 print_at(b,at,r*.916,t+2.637,6.21,SPIRIT,floor_k*.754)
 cloud(b,at,r*.68,t,COLD,floor_k*.47,.163)
 if t>-.43:return
 for j in n:
  var spot:Vector4=b.randoms[(seed+j*17)%281]
  var dir:=Vector3(spot.x,0.,spot.y)
  var start:=at+dir*(.279+spot.w*.447)*r
  if j<7:
   var site:=face(b.on_ground(start),dir,r*(.303+.083*spot.z))
   b.forms.place(b,"cairn",site,.0,k)
  var u:=smoothstep(-2.471+.572*spot.z,-1.621+.78*spot.w,t)
  var ease:=1.-pow(1.-u,1.76)
  var spin:=dir.rotated(UP,2.38*u)
  var target:=heart-UP*(spot.z*2.966)+dir*.362
  var position:=at.lerp(target,ease)+spin*start.distance_to(at)*(1.-ease)+UP*.716*sin(PI*u)
  var bone:=face(position,spin,r*(.173+.139*spot.w),u*5.741+j)
  b.forms.place(b,"ivory",bone,.0,k*(1.-smoothstep(.814,1.,u)),rise*.37)
  if j%3==0:Glow.line(b,position,heart,.614,t,u*1.436,SPIRIT,.318,.391)
 if light>.01:portal(b,at+UP*.086,UP,r*.829,t,light*.526,SPIRIT)

static func carve(b,xf:Transform3D,dir:Vector3,r:float,t:float)->void:
 var k:=window(t,-.293,-.071,.01,.319)
 if k<.003:return
 var path_points:=PackedVector3Array()
 var at:=blade(b,xf,t)
 var grip:=UP*.185
 var step:=2 if b.distant else 1
 path_points.resize(Edge.FRAMES*2)
 for i in range(step,Edge.FRAMES+1,step):
  var sample:=blade(b,xf,t-i*Edge.STEP)
  path_points[i*2-2]=sample*grip
  path_points[i*2-1]=sample*UP
 Edge.trail(b,at*grip,at*UP,dir,t,k*1.16,SPIRIT,path_points)
 if not b.distant:
  var mid:=blade(b,xf,t-.046)*UP
  var outer:=blade(b,xf,t-.092)*UP
  ribbon(b,at*UP,mid,outer,.412,t,k*1.392,IVORY)
  gust(b,at*UP,at*UP-mid,r*.453,t+.078,SPIRIT,k*.591)

static func quake(b,q:Vector3,d:Vector3,r:float,t:float)->void:
 var end:=t-.139
 contact_mark(b,q+UP*.297,d,r*.877,t,SPIRIT,1.43)
 gust(b,q,d+UP*.47,r,t,SPIRIT)
 Impact.contact(b,q,r*.714,t,Impact.LILAC,2.41,b.salt,.726,1.138)
 Impact.surge(b,q,r*1.07,r*.53,end,Impact.LILAC,.67,b.salt)
 print_at(b,q,r,t,3.401,SPIRIT,.972)
 for i in 3:
  var dir:=d.rotated(UP,(i-1)*.642)
  jets(b,q+UP*.077,q+dir*r*.898+UP*.193,.44,t,smoothstep(.0,.193,t),SPIRIT,exp(-t*3.77),1)

static func harvest(b,xf:Transform3D,heart:Vector3,q:Vector3,marks:PackedVector3Array,t:float,r:float)->void:
 for i in count(marks):
  var from:=chest(q,marks,i)+xf.basis.z*.211
  var u:=clampf((t-.19-i*.293)/.551,.0,1.)
  var spirit:=arch(from,heart,r*.298,u)
  if u<1. and u>.0:
   Glow.line(b,from,heart,r*.311,t,u,SPIRIT,r*.298,.821)
   flash(b,spirit,r*.471,SPIRIT,.864)
  var hot:=exp(-absf(t-.741-i*.293)*8.13)
  flash(b,heart,1.778,SPIRIT,hot)
  var grow:=smoothstep(.834,1.,u)*(1.-smoothstep(2.776,3.096,t))
  if grow<=.001:continue
  for s in [-1,1]:
   var pin:=heart+xf.basis*Vector3((.149+.023*i)*s,.061-.037*i,-.098)
   var plate:=Basis(Vector3.BACK,.691*s)*Basis(UP,PI if s<0 else .0)
   var size:=1.14-.161*i
   b.forms.place(b,"armour",Transform3D(plate.scaled_local(Vector3.ONE*size),pin),.0,grow,hot)
