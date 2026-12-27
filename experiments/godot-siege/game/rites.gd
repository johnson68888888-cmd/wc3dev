# Five distinct native attack sequences. Origins, scales and deadlines come from the common combat events.
extends "res://cache.gd"
const up=Vector3.UP
const flat=Basis(Vector3.RIGHT,-PI/2)
const billboard=Basis(Vector3.RIGHT,-.81)
const amber=Vector3(1.,.225,.021)
const garnet=Vector3(1.,.026,.094)
const blue=Vector3(.25,.18,1.)
const jade=Vector3(.065,1.,.62)
const venom=Vector3(.9,.19,.043)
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
  shape(model,point,turn,Vector3(size,size*.9,size*1.3),hue,2.4*(1.-f))
  if i<18 and f<1.:
   sheet(point,billboard,.71,.78,hue*(1.-f),2)

func ash(pos:Vector3,age:float,radius:float,tone:Vector3)->void:
 if age<0. or age>2.1:return
 for i in 22:
  var d:Vector4=debris[i+12]
  var t:=age-.16*d.w
  var u:=clampf(t/(1.1+d.z),0.,1.)
  var p:=pos+Vector3(d.x,.35,d.y)*radius*(.4+d.z)*sqrt(u)+up*u*1.9
  var k:=radius*(.34+.85*u)*smoothstep(1.,.74,u)
  sheet(p,billboard,k,k*1.14,tone*(1.-u),2)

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
 flash("bones",core,jade,wind*(5.+2.6*h+49.*pulse)*fresh,10.)
 sheet(core,billboard,5.+h,4.+h,jade*wind*(.4+1.65*pulse+.1*h)*fresh,2)
 if t<0.:return
 var slab:=b*Basis(Vector3.BACK,rot)
 for j in 12:
  var d:Vector4=debris[j]
  var pos:=o+up*h+slab*Vector3((j%2-.5)*2.87,-.38,(floorf(j/2.)-2.5)*1.84)
  shape("slab",pos,slab,Vector3(5.17,8.+d.w*4.,4.65),jade,(.4+d.z)*fresh)
 for i in 10:curl(i,o,b,t,h,pulse)
 for j in 27:
  var d:Vector4=debris[j]
  var size:=fresh*(h*.91+4.8*pulse+.6)*(.49+.68*d.z)
  var p:=o+b*Vector3(d.x*2.78,.5*size,d.y*4.96)
  sheet(p,billboard,1.5,size,jade*(.66+.36*d.w),0)
 burst("bone_rise",o,t-1.2,jade,7.,true)
 burst("bone_blast",o,t-2.35,jade,8.4)
 debris_at(o,t-1.46,5.5,jade,34)
 debris_at(o,t-2.35,8.6,jade,68)
 ash(o,t-2.35,6.5,Vector3(.32,.4,.32))

func curl(i:int,o:Vector3,b:Basis,t:float,h:float,hit:float)->void:
 var side:=1. if i<5 else -1.
 var seed:Vector4=debris[i]
 var u:=smoothstep(.035*seed.w,.42,t)
 var gone:=smoothstep(3.52,4.44,t)
 var at:=o+b*Vector3(3.23*side,-7.4*(1.-u)-1.7+.48*h-7.*gone,(i%5-2)*2.16)
 var curl_in:=smoothstep(.25,.7,t)+.35*hit-.47*smoothstep(1.4,1.58,t)+.32*smoothstep(2.04,2.31,t)
 var m:=b*Basis(Vector3.BACK,side*(-.36+.16*seed.z))
 for j in 4:
  m=m*Basis(Vector3.BACK,side*(.14+.55*curl_in if j>0 else .03))
  var len:=(2.17-.24*j)*(.91+.13*seed.z)
  shape("bone"+str(j),at,m,Vector3(len*1.47,len,len*1.48),jade,.39+.6*hit)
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
   var size:=3.93*(.7+.49*d.w)*u
   if size<.01:continue
   var pos:=o+b*Vector3(side*(.53+.7*d.z),-.2,.96+j*.34)
   var turn:=lean*Basis(Vector3.UP,d.z*1.145)*Basis(Vector3.RIGHT,.22*d.x)
   shape("crag",pos+turn.y*size*.48,turn,Vector3(1.35,size,1.24),blue,(.16+d.z*.43+pulse)*u)
   if j%2==0:sheet(pos+turn.y*size*.44,turn,.26,size*1.6,blue*1.6,3)
  var wall:=mid+b.x*side*2.52
  debris_at(wall,t-1.32,4.4,blue,32,"crag")
  ash(wall,t-1.32,3.6,Vector3(.25,.18,.39))
 sheet(mid+up*2.28,billboard,3.8,6.*rise,blue*glow,2)
 burst("shear",mid,t,blue,5.6,true)
 burst("shatter",mid,t-1.32,blue,7.3)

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
 sheet(drop,billboard,1.66,2.5,garnet*(1.-form)*2.,2)
 sheet(o+up*.14,flat,9.1,9.1,garnet*power*smoothstep(3.9,2.35,t),1)
 flash("rose",top,garnet,form*(21.+47.*flash_k)*(1.-gone),9.)
 if form>0. and gone<1.:
  for j in 49:
   var ring:=1. if j>16 else .47
   var a:=TAU*float(j)/float(32 if j>16 else 16)
   var d:Vector4=debris[j]
   var r:=ring*3.*form if j else 0.
   var h:=(1.9+2.5*d.w if j else 7.6)*form
   var p:=fall+b*Vector3(cos(a)*r,3.25+(1.-ring)*.3+d.x*.49,sin(a)*r)
   var axis:=b*Basis(up, -a)*Basis(Vector3.RIGHT,PI+.16*d.x)
   shape("blood",p,axis,Vector3(1.71,h,1.51),garnet,.52+flash_k+.89*d.z)
   if j%4==0:sheet(p,billboard,.49,h*1.61,garnet*1.67,3)
 burst("blood_rise",o,t,garnet,6.4,true)
 burst("blood_impact",o,t-2.02,garnet,6.9)
 debris_at(o,t-2.22,6.1,garnet,57,"blood")
 sheet(o+up*2.,billboard,8.,10.,garnet*flash_k*.49,2)
 ash(o,t-2.12,5.,garnet*.34)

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
 sheet(o+up*2.,billboard,5.,6.,hue*(.21+1.1*bright)*hunger,2)
 debris_at(o,t-1.92,6.,venom,39)
 ash(o,t-1.92,4.3,Vector3(.46,.13,.045))

func beats(t:float,o:Vector3,b:Basis)->void:
 var shot:float=t-events.slug
 var ret:float=t-events.echo
 var f:=clampf(shot/.36,0.,1.)
 var echo:=clampf(ret/.5,0.,1.)
 var pulse:=exp(-abs(t-.7)*11.)+exp(-abs(t-1.3)*12.)+exp(-abs(shot)*9.)
 var load:=smoothstep(0.,2.,t)*smoothstep(2.31,2.,t)
 var chest:=o+up*3.27+b.z
 flash("core",chest,amber,22.*(load+pulse),7.1)
 sheet(chest,billboard,5.,5.,amber*(load+2.4*pulse),2)
 if t<1.3:return
 var lane:=o+b.z*18.35
 sheet(lane+up*.28,b*flat,3.64,34.,amber*smoothstep(1.3,2.,t)*smoothstep(3.13,1.95,t),3)
 if shot<0.:return
 var head:=o+b.z*(2.72+31.28*(f-echo))+up*1.74
 flash("shot",head,amber,59.*(1.-echo),10.)
 if f<1.:
  shape("heart",head,b,Vector3(3.,4.,5.),amber,5.)
  sheet(head,billboard,6.,6.,amber*3.,2)
 trench(b,o,shot,ret)
 burst("out",o+b.z*33.,shot-.36,amber,8.)
 burst("back",o+b.z*3.,ret-.46,amber,7.)
 debris_at(o+b.z*33.,shot-.36,5.8,amber,47)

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
  if hot>.13:sheet(p+up*1.3,billboard,3.22,4.,amber*hot,2)
