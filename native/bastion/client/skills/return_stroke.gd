# The last few strokes converge on one grounded point. Each keeps its side branches alive.
extends RefCounted
const Impact=preload("res://skills/impact.gd")
const Bolt=preload("res://skills/leader.gd")
const ARC=Impact.ARC
const UP=Vector3.UP

static func energy(a:float)->float:
 if a<-.06 or a>.64:return 0.
 var decay:=1.-smoothstep(.13,.59,a)
 var flick:=.69+.28*sin(89.*a)+.13*sin(47.*a)
 return smoothstep(-.06,.0,a)*decay*flick

static func finale(b,p:Vector3,r:float,t:float,seed:int,dir:Vector3,side:Vector3)->void:
 if t<-.284 or t>=1.77:return
 var k:=smoothstep(-.066,.0,t)*(1.-smoothstep(.41,1.18,t))
 if not b.distant:flanks(b,p,r,t,seed+371)
 if t<.32:residual(b,p,r,t,seed+317,dir,side)
 var force:float=energy(t+.023)*.539+.958*energy(t-.186)*(1.-.166*smoothstep(.181,.337,t))+.431*energy(t-.483)
 # Hold a conducting path briefly before a second strike finds a new route.
 force=lerpf(force,.381,.51*exp(-pow((t-.101)*13.1,2.)))
 force+=.208*exp(-pow((t+.039)*72.,2.))
 force=lerpf(force,.557,.376*smoothstep(.184,.264,t)*(1.-smoothstep(.287,.42,t)))
 var channel:=.065+.355*(t-.065)-.079*smoothstep(.216,.506,t)+.178*smoothstep(.463,.941,t)
 Impact.glow(b,p+UP*r*.11,r*2.19,r*1.892,ARC,k*.312,.21)
 if force>.017:
  for j in (4 if b.distant else 8):
   var v:Vector4=b.randoms[(j*16+seed)%b.randoms.size()]
   var axis:=Vector3(v.x,0.,v.y)
   var sky:=p+UP*r*(1.51+.93*v.w)+axis*r*(.36+.687*v.z)
   var foot:=p+axis*r*(.031+.097*v.w)
   var size:=r*(.0347 if j<3 else .0054)
   var time:=t+j*.24-.196*smoothstep(.173,.523,t)
   if j<4:
    var curl:=axis.rotated(UP,10.43*channel+.33*j)*r*(.104+.113*v.z)
    var joint:=p+UP*r*(.69+.14*v.z)+curl
    Bolt.strike(b,sky,joint,size,channel+j*.24,force*1.61,seed+j,.684)
    Bolt.strike(b,joint,foot,size*.91,channel+j*.24,force*1.571,seed+21+j,.863)
   else:Bolt.strike(b,sky,foot,size,time,force*1.29,seed+j,1.03)
   if j<6:
    var reach:=foot+axis*r*(.96+.703*v.z)
    Bolt.strike(b,foot,reach,r*.0082,time,force*(1.72-.587*smoothstep(.31,.43,t)),seed+43+j,1.67,true)
    if j<3:Bolt.strike(b,reach+UP*r*.59,foot,r*.0077,time,force*1.39,seed+31+j,1.37)
  Impact.glow(b,p+UP*.21,r*1.29,r*.96,ARC,force*.61,.37)
  b.lamp(p,Impact.LIGHT[ARC]*b.tint,r*1.51,force*6.12)
 if t<0.:return
 Impact.contact(b,p,r*.856,t,ARC,1.76,seed,.953,.463)
 if not b.distant:
  Impact.smoke(b,p+UP*r*.24,r*1.251,r*.819,t,ARC,1.23,seed+5)
  Impact.spray(b,p,r*1.36,r*.886,t,ARC,1.096,seed+78)
 Impact.ridge(b,p,r*.47,t,ARC,1.76,seed)

# The ground stays conductive for a fraction of a second after the distant forks go dark.
static func residual(b,p:Vector3,r:float,t:float,seed:int,dir:Vector3,across:Vector3)->void:
 var k:=smoothstep(-.291,-.229,t)*(1.-smoothstep(-.027,.306,t))
 k*=1.-.578*exp(-pow((t+.071)*36.,2.))
 var first:=p+UP*r*.031
 var after:=smoothstep(-.207,-.126,t)*(1.-smoothstep(-.102,-.051,t))
 if after>.01:
  var root:=first-dir*r*.47
  Bolt.strike(b,root+UP*r*.84+across*r*.28,root,r*.0071,t,after*.941,seed+51,1.41)
  Bolt.strike(b,root,first,r*.0084,t,after*1.641,seed+53,1.27,true)
 var j:=floori(t*8.)
 for i in 4:
  var side:float=(1. if i%2 else -1.)*(1.-.21*floori(i*.5))
  var at:=first+(dir*side+UP*(.034+.054*sin(1.73*i+t*6.))+across*.23*sin(i*2.09))*r
  Bolt.strike(b,first,at,r*.0095,t,k*1.641,seed+i+j,1.02,true)
  if i<2:
   var sky:=at+UP*r*1.19+(across*.162-dir*.641*side)*r
   var outer:=first.lerp(at,.414 if i==0 else .557)
   var fork_k:=k*(.367+1.343*exp(-pow((t+.205)*26.,2.))+.97*exp(-pow((t+.037)*35.,2.)))
   Bolt.strike(b,outer,sky,r*(.0071 if i==0 else .0141),t,fork_k*1.834,seed+i+11,1.06)
 Impact.smoke(b,p,r*1.24,r*.513,t+.284,5,.617,seed)
 Impact.spray(b,p,r*.81,r*.547,t+.284,ARC,.62,seed+3)

static func flanks(b,p:Vector3,r:float,t:float,seed:int)->void:
 var k:=smoothstep(-.05,.037,t)*(1.-smoothstep(.224,.507,t))
 if k<=.01:return
 var surge:=smoothstep(-.058,.011,t)*(1.-smoothstep(.122,.634,t))
 var channel:=.046+t*.39
 for i in 6:
  var v:Vector4=b.randoms[(seed+17*i)%b.randoms.size()]
  var across:=Vector3(v.x,0.,v.y)
  var root:Vector3=b.on_ground(p+across*r*(.661+.41*v.z+.21*surge))
  var centre:=p+UP*r*(.37+.92*v.w)+across*r*surge*.312
  var bend:=root+UP*r*(.19+.37*v.z)
  var pulse:=k*(.307+.264*cos(t*41.+5.31*i)+.39*smoothstep(-.06,.0,t)+.444*surge*(1.-smoothstep(.029,.111,t)))
  pulse*=1.-.56*smoothstep(.0,.032,t)*(1.-smoothstep(.041,.077,t))
  Bolt.strike(b,centre,bend,r*.0121,channel,pulse*1.87,seed+i,1.43)
  Bolt.strike(b,bend,root,r*.0084,channel,pulse,seed+i+11,1.31)
  if t>.0:Impact.glow(b,bend,r*.89,r*.67,ARC,pulse*.49)
