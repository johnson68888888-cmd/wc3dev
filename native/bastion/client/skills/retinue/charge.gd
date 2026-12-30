# Run the horn through its mark, round two corners and plant the forefeet in guard. All distances are metres.
extends "res://skills/retinue/company.gd"
const BEND=1.257
const LANE=4.146
const ROLL=1.212
const TURN=PI*BEND
const END=ROLL+TURN*2.+LANE
const TOUCH=.442
const Edge=preload("res://skills/edge_track.gd")

static func travel(t:float,span:float)->float:
 if t<.0:
  var fraction:=clampf(1.+t/.823,.0,1.)
  return span*(fraction*fraction*(1.679-.679*fraction)-1.)
 var slide:=clampf(t/.263,.0,1.)
 var pivot:=smoothstep(.241,2.469,t)
 return ROLL*slide*(2.-slide)+(END-ROLL)*pivot

# Round curvature changes over a short distance to keep angular velocity continuous at a tangent.
static func bend(s:float,half:float)->float:
 if s<= -half:return .0
 if s>=half:return s
 return (s+half)*(s+half)/(4.*half)

static func ram_frame(start:Vector3,d:Vector3,s:float)->Transform3D:
 var first:=bend(s-ROLL,.526)
 var second:=bend(s-ROLL-TURN,.621)
 var third:=bend(s-ROLL-TURN-LANE,.621)
 var corner:=(first-second+third)/BEND
 var lane:=second-third
 var n:=d.cross(UP)
 var z:=s-first-lane+BEND*sin(corner)
 var x:=BEND*(1.-cos(corner))
 var lean:=-.108*absf(sin(corner))
 return face(start+d*z+n*x,d*cos(corner)+n*sin(corner),1.,lean)

static func ram(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var d:=Motion.direction(p,q)
 var horn:Vector3=b.forms.socket("rhino","Head",b.forms.time("rhino","Attack",TOUCH))*SIZE.bastion
 var anchor:=q-d*horn.z+d.cross(UP)*horn.x
 var span:=maxf(.621,p.distance_to(q)-horn.z-1.569)
 var s:=travel(t,span)
 var root:=ram_frame(anchor,d,s)
 root.origin=b.on_ground(root.origin)
 var enter:=window(t,-1.644,-1.293,-.972,-.659)
 var active:=window(t,-.331,-.014,.096,.361)
 var k:=life("bastion",t,.677)
 var stride:float=b.forms.specs.rhino.stride*SIZE.bastion
 var u:=fposmod(.124+(s+span)/stride,1.)
 var walking:=window(t,-.947,-.662,2.227,2.569)
 var phase:=TOUCH*smoothstep(-.297,.0,t)+(1.-TOUCH)*smoothstep(.019,.394,t)
 var mix:=Vector4(fposmod(t*.396,1.),(1.-walking)*(1.-active),u,walking*(1.-active))
 var tip:=member(b,"bastion",root,"Attack",phase,k,.0,q,active,t,mix)
 if enter>.003:
  var entry:=ram_frame(anchor,d,-span)
  portal(b,entry.origin+UP*1.138,d,r*.797,t,enter*.81,AMBER)
 if not b.distant:steps(b,anchor,d,t,span,stride,s)
 var brace:float=Book.ROWS.bastion.after[1]
 var ward:=window(t,brace-.239,brace+.033,2.908,3.432)
 if ward>.001:
  var guard:=ram_frame(anchor,d,END).origin
  var shield:=guard+UP*1.18+d*1.95
  portal(b,shield,d,r*.634,t,ward*.731,BRASS)
  print_at(b,guard,r*.79,t-brace+.212,2.251,IVORY,ward)
  var link:=window(t,brace-.15,brace+.021,2.016,2.448)
  if not b.distant and link>.001:Glow.line(b,tip,shield,.589,t,1.,BRASS,.47,link*.616)
 if t<.182 and t>-.341:
  Glow.shine(b,tip,.934,active,IVORY)
  jets(b,tip-d*1.527,tip,.29,t,1.,BRASS,active)
 if t<.0:return
 for j in count(marks):
  contact_mark(b,chest(q,marks,j),d,r*(.67 if j==0 else .39),t,AMBER,1.11)
 Impact.surge(b,q,r,r*.39,t,Impact.SUN,.64,b.salt)
 Impact.scatter(b,q,r,t,Impact.SUN,1.48,b.salt,.726,.841)
 gust(b,q+UP,d+UP*.243,r*.97,t,AMBER)
 ground_dust(b,anchor+d*ROLL,r*.891,t-.154)

static func steps(b,anchor:Vector3,d:Vector3,t:float,span:float,stride:float,s:float)->void:
 if t<-.827 or t>3.127:return
 var a:=.124+(s+span)/stride
 var last:=travel(t-.673,span)
 for foot in 4:
  var joint:float=b.forms.specs.rhino.steps[foot]
  var at:=(floorf(a+joint)-joint-.124)*stride-span
  if at<last or at< -span:continue
  var low:=t-.681
  var high:=t
  for i in 9:
   var mid:=(low+high)*.5
   if travel(mid,span)<at:low=mid
   else:high=mid
  var xf:=ram_frame(anchor,d,at)
  var age:=t-high
  step_dust(b,"bastion",xf,foot,age,1.123,.951,BRASS)
  if foot>=2:Edge.scuff(b,xf.origin,xf.basis.z,.936,age,.594,BRASS)
