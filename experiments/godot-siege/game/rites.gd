# Five distinct native attack sequences. Origins, scales and deadlines come from the common combat events.
extends "res://cache.gd"
const up=Vector3.UP
const flat=Basis(Vector3.RIGHT,-PI/2)
const billboard=Basis(Vector3.RIGHT,-.81)
const amber=Vector3(1.,.225,.021)
const garnet=Vector3(1.,.026,.094)
const blue=Vector3(.25,.18,1.)
const violet=Vector3(.42,.16,1.)
const jade=Vector3(.065,1.,.62)
const venom=Vector3(.9,.19,.043)
const clod=Vector3(.2,.145,.1)
const chalk=Vector3(.42,.39,.33)
const night=Vector3(.13,.115,.17)
const wine=Vector3(.2,.018,.03)
var events:Dictionary={}
var centers:Dictionary={}
var turns:Dictionary={}
var debris:Array=[]
var now:float

func setup(meta:Dictionary,actors)->void:
 initialize(actors)
 for e in meta.events:
  if not events.has(e.kind):
   events[e.kind]=snappedf(e.t,.05)
   centers[e.kind]=Vector3(e.x,e.y,e.z)
   turns[e.kind]=Basis(up,e.yaw)
 for key in ["uproot","sunder","vigil","jaws","throb","lane","slug","echo"]:
  assert(centers.has(key),"Missing cast "+key)
 var random:=RandomNumberGenerator.new()
 random.seed=1743
 for i in 200:
  var a:=random.randf()*TAU
  debris.append(Vector4(cos(a),sin(a),random.randf(),random.randf()))

func detail(level:int)->void:
 deluxe=level==2

func draw_at(t:float)->void:
 now=t
 start(t)
 city(t-events.uproot,centers.uproot,turns.uproot)
 canyon(t-events.sunder,centers.sunder,turns.sunder)
 veil(t-events.vigil,centers.vigil,turns.vigil)
 mandibles(t-events.jaws,centers.jaws,turns.jaws)
 beats(t,centers.lane,turns.lane)
 finish()

func debris_at(pos:Vector3,age:float,radius:float,hue:Vector3,count:int,model:="shale")->void:
 if age<0. or age>2.4:return
 for i in count:
  var d:Vector4=debris[i]
  var life:=.32+d.w*.65
  var f:=clampf((age-.09*d.z)/life,0.,1.)
  var h:=4.*f*(1.-f)*radius*(.32+d.z)
  var sink:=maxf(0.,age-life)
  var size:=(.14+pow(d.w,4.)*.64)*smoothstep(1.36,.13,sink)
  if size<.01:continue
  var offset:=Vector3(d.x,0,d.y)*radius*(.25+.97*d.w)*f
  var point:=pos+offset+up*(h+.15-size*sink)
  var turn:=Basis(up,d.z*6.+f*5.)*Basis(Vector3.RIGHT,f*9.)
  shape(model,point,turn,Vector3(size,size*.9,size*1.3),hue,.35*(1.-f))
  if i<14 and f<1.:puff(point,.7+f,clod,.4*(1.-f))

func ash(pos:Vector3,age:float,radius:float,tone:Vector3)->void:
 if age<0. or age>2.1:return
 for i in 22:
  var d:Vector4=debris[i+12]
  var t:=age-.16*d.w
  var u:=clampf(t/(1.1+d.z),0.,1.)
  var p:=pos+Vector3(d.x,.35,d.y)*radius*(.4+d.z)*sqrt(u)+up*u*1.9
  var k:=radius*(.34+.85*u)*smoothstep(1.,.74,u)
  puff(p,k*1.5,tone,.62*pow(1.-u,1.3)*smoothstep(0.,.08,t))

# A low wall of earth thrown outwards from an ellipse. `wide` and `long` are its half sizes.
func skirt(o:Vector3,b:Basis,age:float,wide:float,long:float,reach:float,tone:Vector3,count:int)->void:
 if age<=0. or age>2.2:return
 var run:=1.-exp(-age*4.5)
 for i in count:
  var d:Vector4=debris[(i*7+3)%200]
  var a:=TAU*(i+d.z*.7)/count
  var dir:=Vector3(cos(a),0.,sin(a))
  var p:=o+b*Vector3(dir.x*(wide+reach*run*(.55+.6*d.w)),.35+d.z*d.z*3.1*run+age*.55,dir.z*(long+reach*run*(.55+.6*d.w)))
  puff(p,1.5+age*1.9+d.w,tone*(.8+.4*d.z),.72*smoothstep(2.2,.25,age)*smoothstep(0.,.05,age))

func city(t:float,o:Vector3,b:Basis)->void:
 if t<-.75 or t>4.8:return
 var wind:=smoothstep(-.7,.42,t)
 var soar:=maxf(0.,t-1.46)
 var carry:=smoothstep(0.,.8,t-.55)
 var fall:=clampf((soar-.64)/.25,0.,1.)
 var h:=(.42*carry+7.08*(1.-exp(-soar*13.)))*(1.-pow(fall,2.8))*.68
 var rot:=.12*smoothstep(0.,.60,soar)+(PI-.12)*smoothstep(.52,.84,soar)
 var fresh:=smoothstep(4.8,2.38,t)
 var pulse:=exp(-abs(t-2.35)*6.)
 var core:=o+up*(1.05+.44*h)
 sheet(o+up*.18,b*flat,9.,15.,jade*wind*(.23+fresh),1)
 flash("bones",core,jade,wind*(5.+1.2*h+34.*pulse)*fresh,10.)
 sheet(core,billboard,5.+h,4.+h,jade*wind*(.1+.5*pulse)*fresh,2)
 if t<0.:return
 var slab:=b*Basis(Vector3.BACK,rot)
 var sunk:=clampf((t-2.75)/1.5,0.,1.)
 var seat:=o+up*(h-3.*pow(sunk,1.5)+.03)
 if t>.3 and sunk<1.:
  shape("sod",seat,slab,Vector3.ONE,jade,.25+pulse)
  # Rock and old bones held in the underside go where it goes.
  for j in 26:
   var d:Vector4=debris[j+40]
   var held:=seat+slab*Vector3(d.x*2.3,-1.9-.5*d.z,(d.w-.5)*9.2)
   var turn:=slab*Basis(up,d.z*6.)*Basis(Vector3.RIGHT,PI+d.x*.8)
   if j%4==1:shape("ivory",held,turn,Vector3.ONE*(1.+d.z),jade,.05)
   else:shape("shale",held,turn,Vector3.ONE*(.7+1.3*d.z*d.z),jade,.03)
 # Earth pours off the rim while it hangs.
 if soar>0. and soar<.95:
  for i in 46:
   var d:Vector4=debris[i+60]
   var u:=fposmod(soar*(1.6+d.z)+d.w,1.)
   if soar<u*.5:continue
   var edge:=Vector3(3.1*signf(d.x),0.,(d.z-.5)*11.) if i%3 else Vector3(d.x*3.,0.,5.6*signf(d.y))
   var y:=h-.9-(h+.4)*u*u
   if y<0.:continue
   if i%2:puff(o+b*edge+up*y,.9+u*1.5,clod,.7*(1.-u))
   else:shape("shale",o+b*edge+up*y,Basis(up,u*9.+i)*Basis(Vector3.RIGHT,u*7.),Vector3.ONE*(.2+.5*d.z*d.z),jade,0.)
 for i in 10:curl(i,o,b,t,h,pulse)
 ruin(t-2.35,o,b)
 for j in 27:
  var d:Vector4=debris[j]
  var size:=fresh*(minf(h,2.6)*.7+2.2*pulse+.5)*(.49+.68*d.z)
  var p:=o+b*Vector3(d.x*2.78,.5*size,d.y*4.96)
  sheet(p,billboard,1.5,size,jade*(.66+.36*d.w),0)
 burst("bone_rise",o,t-1.2,jade,7.,true)
 burst("bone_blast",o,t-2.35,jade,8.4)
 debris_at(o,t-1.46,5.5,jade,34)
 debris_at(o,t-2.35,8.6,jade,68)
 skirt(o,b,t-1.46,3.1,5.7,1.6,clod,30)
 skirt(o,b,t-2.35,3.2,5.8,5.2,clod,56)
 skirt(o,b,t-2.38,3.4,6.2,3.6,chalk,20)
 for i in 10:
  var side:=1. if i<5 else -1.
  ash(o+b*Vector3(3.4*side,0.,(i%5-2)*2.16),t-.1-.03*i,1.25,clod)

# What the slab leaves: a pit of broken ground, a wall of green fire round it and spears of bone through its rim.
func ruin(t:float,o:Vector3,b:Basis)->void:
 if t<0. or t>2.45:return
 var gone:=smoothstep(1.75,2.45,t)
 var up_run:=smoothstep(0.,.14,t)
 for j in 44:
  var d:Vector4=debris[j+96]
  var spread:=sqrt(d.z)
  var p:=o+b*Vector3(d.x*2.9*spread,.12+.75*(1.-spread)*up_run-1.5*gone,d.y*5.5*spread)
  var turn:=b*Basis(up,d.w*6.)*Basis(Vector3.RIGHT,d.x*.7)
  shape("shale",p,turn,Vector3(2.1+1.7*d.w,1.8+1.6*d.z,2.+1.5*d.w)*up_run,jade,.5*exp(-t*1.6))
 var burn:=smoothstep(0.,.09,t)*smoothstep(1.5,.45,t)
 if burn>.01:
  for j in 56:
   var d:Vector4=debris[j+140]
   var a:=TAU*(j+.6*d.z)/56.
   var tall:=(4.1+4.2*d.w)*burn
   var p:=o+b*Vector3(cos(a)*3.35,tall*.46,sin(a)*6.)
   sheet(p,billboard,1.9+.9*d.z,tall,jade*(.5+.4*d.w),0)
 for j in 14:
  var d:Vector4=debris[j+20]
  var u:=smoothstep(.05+.012*j,.2+.012*j,t)*(1.-gone)
  if u<.01:continue
  var a:=TAU*(j+.5*d.z)/14.
  var out:=Vector3(cos(a),0.,sin(a))
  var at:=o+b*Vector3(out.x*3.5,-.5,out.z*6.2)
  var m:=b*Basis(up,atan2(out.x,out.z))*Basis(Vector3.RIGHT,.3+.25*d.w)
  for k in 3:
   var len:=(1.55-.3*k)*(.8+.45*d.z)*u
   shape("bone"+str(k+1),at,m,Vector3(len*1.05,len,len*1.05),jade,.75*exp(-t*1.1)+.12)
   at+=m.y*len
   m=m*Basis(Vector3.RIGHT,-.13)

func curl(i:int,o:Vector3,b:Basis,t:float,h:float,hit:float)->void:
 var side:=1. if i<5 else -1.
 var seed:Vector4=debris[i]
 var u:=smoothstep(.035*seed.w,.42,t)
 var gone:=smoothstep(2.42,2.95,t)
 var at:=o+b*Vector3(3.23*side,-7.4*(1.-u)-1.7+.48*h-7.*gone,(i%5-2)*2.16)
 var curl_in:=smoothstep(.25,.7,t)+.35*hit-.47*smoothstep(1.4,1.58,t)+.32*smoothstep(2.04,2.31,t)
 var m:=b*Basis(Vector3.BACK,side*(-.36+.16*seed.z))
 for j in 4:
  m=m*Basis(Vector3.BACK,side*(.14+.55*curl_in if j>0 else .03))
  var len:=(2.17-.24*j)*(.91+.13*seed.z)
  shape("bone"+str(j),at,m,Vector3(len*1.47,len,len*1.48),jade,.14+.5*hit)
  at+=m.y*len

func canyon(t:float,o:Vector3,b:Basis)->void:
 if t<-.95 or t>3.15:return
 var charge:=smoothstep(-.95,.0,t)
 var breakage:=smoothstep(1.33,2.12,t)
 var rise:=smoothstep(.0,.34,t)
 var fall:=smoothstep(1.1,1.32,t)
 var mid:=o+b.z*4.64
 var pulse:=exp(-abs(t)*10.)+exp(-abs(t-1.32)*8.)
 var glow:=charge*(1.-breakage)
 flash("cut",mid+up*2.2,blue,(13.+pulse*45.)*glow,8.8)
 sheet(mid+up*.3,b*flat,4.,9.6,blue*(.98+pulse)*glow,1)
 sheet(mid+up*.39,b*flat,.35+glow,10.,blue*(3.3+pulse)*glow,3)
 if t<0.:return
 for side:float in [-1.,1.]:
  var tilt:=.53*smoothstep(.53,1.12,t)+fall*.98
  var lean:=b*Basis(Vector3.BACK,-side*tilt)
  for j in 23:
   var d:Vector4=debris[j+int(24+side*23)]
   var u:=smoothstep(0.,.19,t-j*.006)*(1.-breakage)
   # Every third one is a pillar. The rest stand as shards about its foot.
   var pillar:=j%3==0
   var size:=(4.7+2.2*d.w if pillar else 2.1+1.5*d.w)*u
   if size<.01:continue
   var pos:=o+b*Vector3(side*(.53+.7*d.z),-.2,.96+j*.34)
   var turn:=lean*Basis(Vector3.UP,d.z*1.145)*Basis(Vector3.RIGHT,.22*d.x)
   shape("pillar",pos+turn.y*size*.45,turn,Vector3(3.9,size,3.6) if pillar else Vector3(2.5,size,2.3),violet,(1.2+.6*d.z+pulse)*u)
   if j%2==0:sheet(pos+turn.y*size*.44,turn,.26,size*1.6,blue*1.6,3)
  var wall:=mid+b.x*side*2.52
  debris_at(wall,t-1.32,4.4,blue,32,"crag")
  ash(wall,t-1.32,3.8,night)
  skirt(wall,b,t-1.32,1.,4.4,3.,night,22)
  skirt(wall,b,t,.6,4.4,1.7,clod,20)
 sheet(mid+up*2.28,billboard,3.2,5.*rise,blue*glow*.3,2)
 burst("shatter",mid,t-1.32,violet,5.2)
 # Splinters lie about until the ground closes.
 var rest:=t-1.5
 if rest>0.:
  for j in 34:
   var d:Vector4=debris[j+70]
   var p:=o+b*Vector3(d.x*(1.4+2.4*d.z),.12-.5*smoothstep(1.,1.65,rest),.8+7.8*d.w)
   shape("crag",p,b*Basis(up,d.z*6.)*Basis(Vector3.RIGHT,1.3+d.y*.3),Vector3.ONE*(.5+1.1*d.z),violet,.9*exp(-rest*1.3))

func veil(t:float,o:Vector3,b:Basis)->void:
 if t<0. or t>4.:return
 var form:=smoothstep(.34,1.37,t)
 var power:=smoothstep(0.,1.6,t)
 var plunge:=pow(clampf((t-1.6)/.42,0.,1.),2.6)
 var gone:=smoothstep(2.21,2.48,t)
 var fall:=o+up*(3.52-4.65*plunge)
 var flash_k:=exp(-abs(t-2.02)*9.)+exp(-abs(t-2.24)*7.)
 var top:=fall+up*3.21
 var drop:=o+up*(1.3+5.7*smoothstep(.13,.95,t))
 sheet(drop,billboard,1.66,2.5,garnet*(1.-form)*.8,2)
 sheet(o+up*.14,flat,9.1,9.1,garnet*power*smoothstep(3.9,2.35,t),1)
 flash("rose",top,garnet,form*(9.+30.*flash_k)*(1.-gone),9.)
 if form>0. and gone<1.:
  for j in 49:
   var ring:=1. if j>16 else .47
   var a:=TAU*float(j)/float(32 if j>16 else 16)
   var d:Vector4=debris[j]
   var r:=ring*3.*form if j else 0.
   var h:=(1.9+2.5*d.w if j else 7.6)*form
   var p:=fall+b*Vector3(cos(a)*r,3.25+(1.-ring)*.3+d.x*.49,sin(a)*r)
   var axis:=b*Basis(up, -a)*Basis(Vector3.RIGHT,PI+.16*d.x)
   shape("lance",p,axis,Vector3(1.15,h,1.05),garnet,.26+flash_k*.8+.45*d.z)
   # A short upper point closes each blade.
   var crest:=axis*Basis(Vector3.RIGHT,PI)
   shape("lance",p+crest.y*h*.62,crest,Vector3(1.1,h*.42,1.),garnet,.2+flash_k*.8)
 burst("blood_rise",o,t,garnet,6.4,true)
 burst("blood_impact",o,t-2.02,garnet,6.9)
 debris_at(o,t-2.22,6.1,garnet,57,"blood")
 sheet(o+up*2.,billboard,8.,10.,garnet*flash_k*.16,2)
 ash(o,t-2.02,5.4,wine)
 ash(o,t-2.24,6.6,wine*1.3)
 skirt(o,b,t-2.02,2.4,2.4,4.4,clod,34)
 # Blood leaves the ground drop by drop and streams together where the court hangs.
 if t<1.6:
  for i in 60:
   var d:Vector4=debris[i+90]
   var u:=clampf((t-.1-.8*d.w)/(.55+.2*d.z),0.,1.)
   if u<=0. or u>=1.:continue
   var r:=3.8*(.25+.75*d.z)*(1.-.55*u*u)
   var p:=o+Vector3(d.x*r,.15+6.6*u*u,d.y*r)
   shape("blood",p,Basis(up,d.w*6.),Vector3(.34,.3+1.5*u,.34)*(.6+d.z),garnet,.25)

func mandibles(t:float,o:Vector3,b:Basis)->void:
 if t<-.62:return
 var open:=smoothstep(.41,1.27,t)
 var fading:=smoothstep(3.24,4.4,t)
 var hunger:=smoothstep(-.6,1.23,t)*(1.-fading)
 var bright:=exp(-abs(t-1.92)*11.)
 var hue:=Vector3(.94,.32,.032)
 flash("gullet",o+up*2.3,hue,(7.+bright*26.)*hunger,9.3)
 sheet(o+up*.13,flat,10.,10.,hue*hunger,1)
 burst("teeth",o,t-.5,hue,4.8,true)
 burst("swallow",o,t-1.92,hue,6.7)
 if open<=0.:return
 preload("res://jaw.gd").render(self,o,b,t)
 sheet(o+up*2.,billboard,5.,6.,hue*(.08+.5*bright)*hunger,2)
 debris_at(o,t-1.92,6.,venom,39)
 ash(o,t-1.92,4.6,clod)
 skirt(o,b,t-.45,3.4,3.4,1.6,clod,34)
 skirt(o,b,t-1.92,2.6,2.6,4.2,clod,40)
 # Earth pours off the rising petals.
 if t<1.86:
  for i in 40:
   var d:Vector4=debris[i+120]
   var u:=fposmod(t*(1.1+.5*d.w)+d.z,1.)
   puff(o+Vector3(d.x,0.,d.y)*(3.3+1.2*d.z)+up*(3.4*open*(.4+.6*d.w)-3.*u*u),.9+1.3*u,clod,.6*(1.-u)*open)

func beats(t:float,o:Vector3,b:Basis)->void:
 var shot:float=t-events.slug
 var ret:float=t-events.echo
 var f:=clampf(shot/.36,0.,1.)
 var echo:=clampf(ret/.5,0.,1.)
 var pulse:=exp(-abs(t-.7)*11.)+exp(-abs(t-1.3)*12.)+exp(-abs(shot)*9.)
 var load:=smoothstep(0.,2.,t)*smoothstep(2.31,2.,t)
 var chest:=o+up*3.27+b.z
 flash("core",chest,amber,11.*(load+pulse),5.2)
 sheet(chest,billboard,5.,5.,amber*(load*.12+.35*pulse),2)
 if t<1.3:return
 var lane:=o+b.z*18.35
 sheet(lane+up*.28,b*flat,3.64,34.,amber*smoothstep(1.3,2.,t)*smoothstep(3.13,1.95,t),3)
 if shot<0.:return
 var head:=o+b.z*(2.72+31.28*(f-echo))+up*1.74
 flash("shot",head,amber,59.*(1.-echo),10.)
 if f<1.:
  shape("heart",head,b,Vector3(3.,4.,5.),amber,5.)
  sheet(head,billboard,3.6,3.6,amber*1.4,2)
 trench(b,o,shot,ret)
 burst("out",o+b.z*33.,shot-.36,amber,8.)
 burst("back",o+b.z*3.,ret-.46,amber,7.)
 debris_at(o+b.z*33.,shot-.36,5.8,amber,47)
 ash(o+b.z*33.,shot-.36,5.4,clod)
 ash(o+b.z*3.4,ret-.46,4.6,clod)

func trench(b:Basis,o:Vector3,shot:float,ret:float)->void:
 for j in 40:
  var d:Vector4=debris[j]
  var q:=j/39.
  var passed:=shot-.36*q
  if passed<0.:continue
  var age:=ret-.5*(1.-q)
  var hot:=exp(-absf(age)*8.)+exp(-passed*4.)
  var p:=o+b.z*(2.72+31.28*q)
  var fall:=smoothstep(.03,.61,age)
  var h:=(2.38+2.05*d.z)*(1.-fall)*smoothstep(0.,.15,passed)
  for sign_x:float in [-1.,1.]:
   var pos:=p+b.x*sign_x*(1.95+1.04*d.w)+b.x*sin(float(j)*3.4)*.32
   var wall:=b*Basis(Vector3.BACK,sign_x*(.33*d.z-1.24*fall))*Basis(up,d.x*.88)
   shape("shale",pos+wall.y*h*.43-up*(.42*fall),wall,Vector3(3.84+1.6*d.z,3.4*h+.4,2.32+1.52*d.y),amber,.42*hot)
  var flame:=(2.14+4.46*hot)*(.6+.72*d.z)*smoothstep(1.61,.25,age)
  sheet(p+up*flame*.49,billboard,2.78,flame,amber*(1.48+hot),0)
  if hot>.13:sheet(p+up*1.3,billboard,2.4,2.8,amber*hot*.4,2)
  # The shell ploughs earth up on both sides. The returning blast throws it again.
  for wave:float in [passed,age]:
   if wave<=0. or wave>1.5:continue
   var up_run:=1.-exp(-wave*5.)
   for side:float in [-1.,1.]:
    puff(p+b.x*side*(1.6+2.3*up_run*(.6+d.w))+up*(.4+3.6*up_run*(.3+d.z)),1.3+2.*wave,clod*(.8+.5*d.w),.7*smoothstep(1.5,.2,wave))
