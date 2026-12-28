# The blademaster's casts. Everything hangs on his sword: its light is swept from the baked blade (steel.gdshader), and
# what the sword throws off - torn air, sparks, dust, cut ground - starts where the blade is at that moment.
extends RefCounted
const Impact=preload("res://skills/impact.gd")
const Debris=preload("res://skills/debris.gd")
const UP=Vector3.UP
const SUN=Impact.SUN
const DUSTY=6
const EMBER=Color(1.5,.4,.11)
const CRIMSON=Color(1.2,.07,.03)
const GILT=Color(1.6,.62,.15)
const WIND=Color(.5,.66,.72)
const EARTH=Color(.34,.255,.17)
const SPIN=22.
## Sword tip in shares of the storm's radius, and its bearing ahead of the body's.
const TIP=.71
const AHEAD=-.31
## Frames a second of his cast clip, and its frame when the blow falls.
const LUNGE=Vector2(9.8,21.92)
const DRAW=Vector2(2.36,13.15)

static func setup(b)->void:
 var arms:Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://hero/arms.json"))
 for key in ["blade-sword","iron-hammer"]:
  b.layer(key,b.sheet(58,10),preload("res://hero/blade/steel.gdshader"),16,4,b.sheet(26,4))
  for part in ["tip","hilt"]:
   var line:=PackedVector3Array()
   for v in arms[key][part]:line.append(Vector3(v[0],v[1],v[2]))
   for layer in [key,"far-"+key]:b.batches[layer].material_override.set_shader_parameter(part,line)
 b.layer("gust",b.sheet(64,9),preload("res://hero/blade/gust.gdshader"),96,3,b.sheet(26,4))
 b.layer("gyre",b.parts(420),preload("res://hero/blade/gyre.gdshader"),6,3,b.parts(150))
 b.layer("rend",b.sheet(90,9),preload("res://hero/blade/rend.gdshader"),16,4,b.sheet(40,4))
 b.layer("scar",b.sheet(96,4),preload("res://hero/blade/scar.gdshader"),64,-6)
 b.layer("soil",b.parts(150),preload("res://hero/blade/soil.gdshader"),64,1,b.parts(56))
 b.layer("shade",b.world.mesh_for("blademaster"),preload("res://hero/blade/shade.gdshader"),12,1)

static func draw(b,e:Dictionary,p:Vector3,q:Vector3,t:float,life:float,at:Vector3)->bool:
 var r:float=e.radius
 match e.key:
  "windwalk":vanish(b,at,p,r,t)
  "windNova":ambush(b,q,r,t)
  "mirror":thrown(b,p,q,r,t,life)
  "bladeWave":wave(b,at,q,r,t)
  "dash":dash(b,p,q,r,t)
  "bladestorm":storm(b,at,r,t,life)
  "slash":bite(b,at,r,t)
  "stormEnd":release(b,at,r,t)
  "bloodFront":front(b,p,q,r,t)
  "focus":return focus(b,int(r),at,t,life)
  _:return false
 b.tint=Color.WHITE
 return true

static func fade(t:float,a:float,z:float)->float:
 return 1.-smoothstep(a,z,t)

static func body(b)->float:
 var u:Dictionary=b.world.rules.units[b.world.Ids.unit("blademaster")]
 return u.scale[0]*u.factor

## A crescent of radius `r` whose middle points along `yaw`, `wide` metres across, tipped by `tilt` round its own chord.
static func gust(b,p:Vector3,r:float,yaw:float,half:float,wide:float,t:float,k:float,hue:Color,heat:float,seed:int,tilt:=0.,roll:=0.)->void:
 if k<.012 or t<0.:return
 b.tint=Color(hue.r,hue.g,hue.b,heat)
 var axes:=Basis(UP,yaw)*Basis(Vector3.BACK,roll)*Basis(Vector3.RIGHT,tilt)
 b.emit("gust",p,axes.scaled_local(Vector3(r,wide,r)),Color(half,t,seed%97,k))

## The sword's own light. `rate` is how fast the body turns.
static func steel(b,p:Vector3,yaw:float,pose:float,pace:float,span:float,rate:float,k:float,hue:Color)->void:
 if k<.012 or span<.004:return
 b.tint=Color(hue.r,hue.g,hue.b,rate)
 b.emit("blade-sword",p,Basis(UP,yaw).scaled_local(Vector3.ONE*body(b)),Color(pose,pace,span,k))

static func scar(b,p:Vector3,q:Vector3,wide:float,t:float,life:float,heat:float,seed:int)->void:
 if t<0. or t>=life:return
 var way:=Vector3(q.x-p.x,0.,q.z-p.z)
 b.tint=Color(1.5,.42,.07,heat)
 b.emit("scar",p,Basis(way,UP,way.normalized().cross(UP)*wide),Color(t,life,seed%61,way.length()))

## Earth thrown out from `p`, first `from` (a share of `r`) away, `high` metres up.
static func dust(b,p:Vector3,r:float,t:float,life:float,seed:int,k:=1.,high:=.8,from:=.25)->void:
 if t<=0. or t>=life:return
 b.tint=Color(.27,.2,.135,k)
 b.emit("soil",p,Basis.from_scale(Vector3(r,high,r)),Color(t,life,seed%89,from))

static func focus(b,key:int,at:Vector3,t:float,life:float)->bool:
 if key<10 or key>14:return false
 var u:=clampf(t/life,0.,1.)
 if key==14:
  # The first half turn, before the storm breaks loose.
  var yaw:float=b.spin.own if b.whirls(at) else b.spin.clock
  steel(b,at,yaw,103.+t*22.,22.,minf(t,.1),SPIN*u*u,u*.8,EMBER)
  gust(b,at+UP*.15,2.6-.6*u,yaw,.8,.6,t,u*.5,EARTH,0.,b.salt,-.1)
  gust(b,at+UP*.15,2.8-.6*u,yaw+PI,.8,.6,t,u*.5,EARTH,0.,b.salt+3,-.1)
 return true

static func storm(b,at:Vector3,r:float,t:float,life:float)->void:
 var own:bool=b.whirls(at)
 var left:float=1e3
 if own:left=(b.world.current.leader.turn[2]-b.world.current.step+b.world.rewind)*.05
 else:left=life-t
 var here:Vector3=at if own else b.on_ground(b.spinner(at))
 var yaw:float=b.spin.own if own else b.spin.clock
 var lasts:=t+left
 if left< -.7:return
 if left>-.3:
  var rate:=SPIN*clampf(1.+left/.3,0.,1.)
  var pose:float=100.+fposmod((.3+(t+.12)*2.2)/1.9,1.)*19.
  var k:=smoothstep(0.,.08,t)
  steel(b,here,yaw,pose,22.,minf(t+.05,.135),rate,k*1.15,EMBER)
 # Air torn off at the blade every third of a turn. It goes on round, falls behind and breaks over the rim.
 var stride:=.115
 var last:=floori(minf(t,lasts)/stride)
 for i in range(maxi(0,last-5),last+1):
  var born:=i*stride
  var a:=t-born
  var v:Vector4=b.randoms[(b.salt+i*17)%b.randoms.size()]
  var span:=.26+.2*v.z
  if a>=span:continue
  var ago:=(minf(t,lasts)-born)*SPIN
  var turn:float=yaw+AHEAD-ago+SPIN*.5*(1.-exp(-5.*a))/5.-.35
  var u:=a/span
  var far:=r*lerpf(TIP*.97,.84+.16*v.w,1.-square(1.-u))
  var hot:=i%3!=1
  gust(b,here+UP*(1.05+.9*(v.w-.5)-.3*u),far,turn,.3+.3*v.w,r*(.16+.2*v.z),a,pow(1.-u,1.4)*(1.05 if hot else .8),
   EMBER if i%3 else CRIMSON if hot else WIND,.8 if hot else .35,b.salt+i*7,.16*v.x,.2*v.y)
 # Dust on the ground is dragged after it.
 stride=.13
 last=floori(minf(t,lasts)/stride)
 for i in range(maxi(0,last-5),last+1):
  var born:=i*stride
  var a:=t-born
  var v:Vector4=b.randoms[(b.salt+i*29+5)%b.randoms.size()]
  var span:=.5+.24*v.w
  if a>=span:continue
  var u:=a/span
  var turn:float=yaw+AHEAD-(minf(t,lasts)-born)*SPIN+SPIN*.36*(1.-exp(-3.*a))/3.
  gust(b,here+UP*(.1+.25*u),r*(.62+.36*sqrt(u)),turn,.5+.35*v.z,r*(.2+.16*u),a,windowed(u)*.8,EARTH,0.,b.salt+i*11,-.1)
 b.tint=Color(.36,.27,.18)
 b.emit("gyre",here+UP*.1,Basis(UP,yaw).scaled_local(Vector3.ONE*r),Color(t,lasts,b.salt%211,SPIN))
 b.tint=Color.WHITE
 var glow:=here+Basis(UP,yaw+AHEAD)*Vector3(0.,0.,r*.45)
 b.lamp(glow,Color("#ff8a40"),r*1.25,2.3*smoothstep(0.,.15,t)*fade(-left,-.02,.25))

static func square(x:float)->float:return x*x
static func windowed(u:float)->float:return smoothstep(0.,.25,u)*(1.-smoothstep(.4,1.,u))

## Each time the storm wounds, one full cut breaks out to the rim.
static func bite(b,at:Vector3,r:float,t:float)->void:
 if t>.34:return
 var own:bool=b.whirls(at)
 var here:Vector3=at if own else b.on_ground(b.spinner(at))
 var yaw:float=(b.spin.own if own else b.spin.clock)+AHEAD-SPIN*t
 var u:=t/.34
 gust(b,here+UP*1.05,r*lerpf(.74,1.,1.-square(1.-u)),yaw+3.4*(1.-exp(-4.*t)),.7,r*.4,t,(1.-u)*1.3,
  GILT if b.salt%2 else CRIMSON,1.,b.salt,.09 if b.salt%3 else -.09)
 for i in 2:
  var rim:Vector3=b.on_ground(here+Basis(UP,yaw+i*PI*.86+.5)*Vector3(0.,0.,r*.86))
  Impact.spray(b,rim+UP*.5,1.2,.7,t,SUN,.34,b.salt+i*13)

static func release(b,q:Vector3,r:float,t:float)->void:
 var own:bool=b.whirls(q)
 var yaw:float=b.spin.own if own else b.spin.clock
 # The bearing at which the sword let go.
 var from:float=yaw if not own else b.spin.base+SPIN*(float(b.world.current.leader.turn[2]-b.world.current.leader.turn[1])*.05)+.88
 if t<.3 and own:steel(b,q,yaw,108.+t*22.,22.,.1*(1.-t/.3)+.02,SPIN*(1.-t/.3),1.2*(1.-t/.36),GILT)
 var u:=clampf(t/.52,0.,1.)
 var out:=1.-pow(1.-u,3.)
 if u<1.:
  for i in 5:
   var v:Vector4=b.randoms[(b.salt+i*7)%b.randoms.size()]
   gust(b,q+UP*(.75+.55*v.w),r*lerpf(.55,1.04,out)*(.9+.1*v.z),from+AHEAD+TAU*i/5.+1.9*out,.52+.12*v.z,r*(.24+.1*out),t,
    (1.-u)*1.35,[GILT,CRIMSON,EMBER][i%3],1.,b.salt+i*9,-.05-.16*v.w)
  for i in 3:
   gust(b,q+UP*.5,r*lerpf(.4,1.05,out),from+TAU*i/3.+1.2*out,.8,r*.34,t,(1.-u)*.6,WIND,.35,b.salt+i*19,-.2)
 for i in 7:
  var a:float=from+TAU*(i+.35*b.randoms[(b.salt+i*3)%b.randoms.size()].z)/7.
  var way:=Basis(UP,a)*Vector3.BACK
  var turned:=Basis(UP,a+.42)*Vector3.BACK
  scar(b,b.on_ground(q+way*r*.36),b.on_ground(q+turned*r*(.78+.2*b.randoms[(b.salt+i)%b.randoms.size()].w)),.2,t-.03,1.75,1.,b.salt+i*11)
 dust(b,q,r*1.05,t,.95,b.salt)
 Impact.smoke(b,q,r*.95,r*.3,t-.03,DUSTY,1.3,b.salt)
 Impact.spray(b,q+UP*.5,r*1.05,r*.55,t,SUN,.75,b.salt)
 b.stones(q,r*.95,t,SUN,34,.75,.8)
 b.lamp(q,Color("#ff8a40"),r*1.7,6.5*exp(-7.*t))

static func dash(b,p:Vector3,q:Vector3,r:float,t:float)->void:
 var long:=p.distance_to(q)
 if long<.3:return
 var way:=Vector3(q.x-p.x,0.,q.z-p.z).normalized()
 var side:=way.cross(UP)
 var yaw:=atan2(way.x,way.z)
 var from:=p-way*.3
 var end:=q+way*1.5
 var run:=Vector3(end.x-from.x,end.y-from.y,end.z-from.z)
 if t<.5:
  for i in 3:
   var lean:Vector3=side*[1.,-.8,.25][i]*r*.42
   b.tint=[CRIMSON,EMBER,GILT][i]
   b.emit("rend",from+UP*[.95,.7,1.3][i]+side*[.16,-.2,0.][i],Basis(run,UP*[1.,.7,.45][i],lean),Color(t-.018*i,long+1.8,(b.salt+i*23)%71,[1.15,.85,.9][i]))
  # He stands at the end already. The eye still finds him on the way.
  b.outline()
  var n:=3 if b.distant else 5
  for i in n:
   var f:=(i+.35)/n
   var u:=clampf((t+.02)/(.13+.27*f),0.,1.)
   if u>=1.:continue
   b.tint=Color(1.35,.34,.12,1.2) if i%2 else Color(1.1,.55,.25,1.2)
   var foot:Vector3=b.on_ground(p.lerp(q,f))
   b.emit("shade",foot,Basis(UP,yaw).scaled_local(Vector3.ONE*body(b)),Color(80.+lerpf(6.5,9.6,f),u,.5+.5*f,b.salt%53+i))
 # The sword comes down with the last step.
 var pose:=80.+LUNGE.x+LUNGE.y*t
 steel(b,q,yaw,minf(pose,99.),LUNGE.y,.14,0.,fade(t,.02,.14)*.7,GILT)
 var u2:=t/.34
 if u2<1.:
  gust(b,q+UP*1.15-way*.7,r*1.35,yaw+.25-.5*u2,1.05,r*.44,t,(1.-u2)*1.4,GILT,1.,b.salt,.12,.62)
  gust(b,q+UP*1.-way*.7,r*(1.2+.4*u2),yaw-.3+.6*u2,.85,r*.36,t,(1.-u2)*1.05,CRIMSON,1.,b.salt+9,.05,-.44)
 scar(b,b.on_ground(p+way*.5),b.on_ground(q+way*1.9),.3,t,1.7,1.,b.salt)
 var count:=4 if b.distant else 8
 for i in count:
  var f:=(i+.5)/count
  var spot:Vector3=b.on_ground(p.lerp(q,f)+side*.15*sin(i*2.3+b.salt))
  var a:=t-.05*f
  Impact.spray(b,spot+UP*.1,r*.7,r*.42,a,SUN,.5,b.salt+i)
  b.stones(spot,r*.6,a,SUN,6,.55,.6)
  for s in [-1.,1.]:
   gust(b,spot+UP*.1+side*s*(.1+1.1*(1.-exp(-5.*maxf(a,0.)))),1.1+a,yaw+s*1.2,.7,.55+a*.6,a,.75*fade(a,.12,.62),EARTH,0.,b.salt+i*3,-.15)
 b.stones(q,r*1.05,t-.02,SUN,22,.8,.85)
 b.lamp(q+way,Color("#ff8a40"),r*2.6,6.*exp(-8.*t))
 b.lamp(p.lerp(q,.45),Color("#ff7030"),r*2.4,3.4*exp(-10.*t))

## The air shuts where he stood, and three hooks of it whip out over the ground he may strike.
static func vanish(b,at:Vector3,p:Vector3,r:float,t:float)->void:
 var h=b.world.current.leader
 var yaw:float=h.yaw if h!=null else 0.
 steel(b,at,yaw,minf(80.+DRAW.x+DRAW.y*t,99.),DRAW.y,.16,0.,fade(t,.06,.26)*.8,WIND)
 var u:=clampf(t/.5,0.,1.)
 var out:=1.-pow(1.-u,3.)
 for i in 3:
  var v:Vector4=b.randoms[(b.salt+i*13)%b.randoms.size()]
  gust(b,p+UP*(.45+.35*i),lerpf(.8,r,out)*(.86+.14*v.z),yaw+TAU*i/3.+1.7*out,.86,r*(.14+.1*out),t,(1.-u)*1.15,WIND,.7,b.salt+i*5,-.1-.08*i)
 # A thin spiral climbs him and closes over his head.
 for i in 6:
  var a:=t-.035*i
  if a<0. or a>.32:continue
  var w:=a/.32
  gust(b,at+UP*(.2+.4*i),1.25-.13*i-.25*w,yaw+i*1.25+5.*w,1.15,.34,a,windowed(w)*.85,WIND,.8,b.salt+i*3,.1)
 dust(b,p,r*.8,t,.75,b.salt,.8)
 if t<.7:
  b.tint=Color(.36,.3,.22)
  b.emit("gyre",p+UP*.1,Basis(UP,yaw+4.*minf(t,.12)).scaled_local(Vector3.ONE*r*.6),Color(t,.12,b.salt%211,9.))

## The blow out of hiding: one cut through the target, and the shock of the air over all it reaches.
static func ambush(b,q:Vector3,r:float,t:float)->void:
 var h=b.world.current.leader
 var yaw:float=h.yaw if h!=null else 0.
 var way:=Basis(UP,yaw)*Vector3.BACK
 var u:=clampf(t/.46,0.,1.)
 var out:=1.-pow(1.-u,3.)
 if u<1.:
  gust(b,q-way*r*.5+UP*1.05,r*(.62+.3*out),yaw+.3-.5*out,1.2,r*.2,t,(1.-u)*1.45,GILT,1.,b.salt,.05,.4)
  gust(b,q-way*r*.5+UP*.85,r*(.56+.34*out),yaw-.2+.4*out,1.,r*.15,t,(1.-u)*1.1,CRIMSON,1.,b.salt+8,0.,-.3)
  for i in 4:
   var v:Vector4=b.randoms[(b.salt+i*11)%b.randoms.size()]
   gust(b,q+UP*(.4+.4*v.w),r*lerpf(.3,1.,out)*(.88+.12*v.z),yaw+TAU*i/4.+1.5*out,.6,r*(.13+.09*out),t,(1.-u)*.8,WIND,.65,b.salt+i*7,-.14)
 var side:=way.cross(UP)
 scar(b,b.on_ground(q-way*.8-side*.9),b.on_ground(q+way*1.1+side*.9),.24,t,1.1,1.,b.salt)
 dust(b,q,r,t,.7,b.salt)
 Impact.spray(b,q+UP*.5,r*.62,r*.4,t,SUN,.5,b.salt)
 b.stones(q,r*.6,t,SUN,16,.8,.8)
 b.lamp(q,Color("#ffa060"),r*1.6,4.4*exp(-9.*t))

## A blade of wind that leaves the struck one for the next.
static func thrown(b,p:Vector3,q:Vector3,r:float,t:float,life:float)->void:
 var way:=Vector3(q.x-p.x,0.,q.z-p.z)
 var long:=way.length()
 if long<.2:
  var u0:=clampf(t/.34,0.,1.)
  for i in 2:gust(b,p+UP*(.8+.2*i),r*(.6+.4*u0),i*PI+3.*u0,.9,r*.3,t,(1.-u0)*1.1,WIND if i else GILT,.9,b.salt+i)
  return
 way/=long
 var yaw:=atan2(way.x,way.z)
 var fly:=clampf(t/(life*.5),0.,1.)
 var k:=fade(t,life*.5,life+.12)
 for i in 3:
  var f:=fly-.13*i
  if f<0.:continue
  gust(b,p.lerp(q,f)-way*r*.8+UP*(1.-.1*i),r*(.95-.1*i),yaw,.95-.12*i,r*.3,t,k*[1.25,.7,.4][i],WIND if i else GILT,.9,b.salt+i*5,0.,.7 if b.salt%2 else -.7)
 Impact.spray(b,q+UP*.8,r*.7,r*.45,t-life*.45,SUN,.34,b.salt)

## A cut so hard that it goes on through the struck one.
static func wave(b,at:Vector3,q:Vector3,r:float,t:float)->void:
 var way:=Vector3(q.x-at.x,0.,q.z-at.z).normalized()
 if way==Vector3.ZERO:way=Vector3.BACK
 var yaw:=atan2(way.x,way.z)
 var u:=clampf(t/.38,0.,1.)
 var out:=1.-pow(1.-u,2.4)
 if u<1.:
  gust(b,q-way*r*.75+UP*.95,r*lerpf(.7,1.7,out),yaw,.6,r*.25,t,(1.-u)*1.4,CRIMSON,1.,b.salt,0.,.16 if b.salt%2 else -.16)
  gust(b,q-way*r*.75+UP*.8,r*lerpf(.6,1.45,out),yaw,.5,r*.22,t,(1.-u)*.9,GILT,1.,b.salt+4,0.,.1)
 Impact.spray(b,q+UP*.7,r*.6,r*.35,t,SUN,.42,b.salt)
 for i in 3:gust(b,q-way*r*.75+UP*.1,r*lerpf(.7,1.6,out),yaw+(i-1)*.4,.24,r*.26,t,.7*fade(t,.15,.55),EARTH,0.,b.salt+i,-.1)

## The awakened weapon: a moon of blood drives out over the whole fan at the pace of the rule and marks where it ends.
static func front(b,p:Vector3,q:Vector3,start:float,t:float)->void:
 var a:Dictionary=b.world.rules.stores.awakening[2]
 var half:float=b.world.rules.stores.wave.half
 var reach:=minf(start+t*a.speed,a.r)
 var land:=maxf(.03,(a.r-start)/a.speed)
 var way:=Vector3(q.x-p.x,0.,q.z-p.z).normalized()
 var yaw:=atan2(way.x,way.z)
 var k:=smoothstep(-.01,.03,t)*fade(t,land*.6,land+.26)
 var grow:=minf(1.,.4+t*6.)
 gust(b,p+UP*.85,reach,yaw,half*1.08,.95*grow,t,k*1.5,CRIMSON,1.,b.salt,0.,.06)
 gust(b,p+UP*.62,reach*.84,yaw,half*.86,.6*grow,t,k*.85,EMBER,.9,b.salt+5,0.,-.05)
 for i in 5:
  var turn:=yaw+(i-2)*half*.4
  var rim:Vector3=b.on_ground(p+Basis(UP,turn)*Vector3(0.,0.,a.r*.95))
  gust(b,p+UP*.1,reach*.95,turn,.3,.95,t,.75*fade(t,.2,.62),EARTH,0.,b.salt+i,-.1)
  if i%2==0:b.stones(rim,1.1,t-land,SUN,7,.6,.6)
  var from:Vector3=p+Basis(UP,turn-.17)*Vector3(0.,0.,a.r*.96)
  var to:Vector3=p+Basis(UP,turn+.2)*Vector3(0.,0.,a.r*.96)
  scar(b,b.on_ground(from),b.on_ground(to),.17,t-land,.85,1.,b.salt+i*3)
 b.lamp(p+way*reach,Color("#ff4028"),4.,3.*k)
