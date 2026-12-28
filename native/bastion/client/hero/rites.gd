# The heroes' casts, composed from the skill library's parts (skills/README.md): lit rock, molten seams, rolling gas,
# forked light, water-thin blades and dry ink. Every piece is redrawn from the age and seed of its effect.
extends "res://skills/pool.gd"
const Impact=preload("res://skills/impact.gd")
const Debris=preload("res://skills/debris.gd")
const Bolt=preload("res://skills/leader.gd")
const Stroke=preload("res://skills/return_stroke.gd")
const Wake=preload("res://skills/wake.gd")
const Blade=preload("res://hero/blade/blade.gd")
const Spin=preload("res://hero/blade/spin.gd")
const UP=Vector3.UP
const SUN=Impact.SUN
const ICE=Impact.ICE
const ARC=Impact.ARC
const DUSTY=6
const GOLD=Color(1.,1.12,.94)
const EMBER=Color(1.2,1.24,.3)
const BLOOD=Color(1.42,.3,.12)
const CRIMSON=Color(1.12,.36,.3)
const WIND=Color(.86,.97,1.02)
const FROST=Color(.52,.98,1.24)
## Seconds between two drops of the fire rain, and between two turns of the whirling blade.
const DROP=.31
const TURN=.21
const FLIGHT=.16
const RUSH=.2
const INK=1.15
var spin:=Spin.new()

func prepare(host)->void:
 sea=false
 super.prepare(host)
 var steel=preload("res://skills/volley.gdshader")
 layer("embers",bands(756,35,4),steel,18,2,bands(261,16,2))
 layer("streaks",bands(756,33),steel,18,2,bands(261,13))
 # Out here the stone lies in daylight.
 batches.stones.material_override.set_shader_parameter("soil",Vector3(.21,.18,.155))
 layer("beam",sheet(54,143),preload("res://skills/shaft.gdshader"),24,1,sheet(17,56))
 layer("edge",sheet(127,18),preload("res://skills/draw.gdshader"),64,4)
 batches.edge.material_override.set_shader_parameter("warm",true)
 for key in ["beam","far-beam"]:batches[key].material_override.set_shader_parameter("warm",true)
 for key in ["embers","streaks"]:
  for name_of in [key,reduced[key]]:
   var mat:ShaderMaterial=batches[name_of].material_override
   mat.set_shader_parameter("warm",true)
   mat.set_shader_parameter("duration",Book.ROWS.rain.volley)
 Blade.setup(self)

## Whether the player's own hero turns with the storm at `at`.
func whirls(at:Vector3)->bool:
 return spin.place.distance_squared_to(Vector2(at.x,at.z))<.3

## Where the hero of another seat who began to turn at `at` has got to.
func spinner(at:Vector3)->Vector3:
 var best:=INF
 var found:=at
 for v in spin.others:
  var d:=v.distance_squared_to(Vector2(at.x,at.z))
  if d<best:
   best=d
   found=Vector3(v.x,at.y,v.y)
 return found

## The afterimages share the poses that the hero's own body has already loaded.
func outline()->void:
 var mat:ShaderMaterial=batches.shade.material_override
 if mat.get_shader_parameter("poses"):return
 for id in world.squads:
  if str(id).ends_with("|blademaster"):
   for key in ["poses","rows","width"]:mat.set_shader_parameter(key,world.squads[id].material_override.get_shader_parameter(key))

## Draws the effect if it is one of the heroes'. `at` is where its hero stands now.
func draw(e:Dictionary,p:Vector3,q:Vector3,t:float,life:float,at:Vector3)->bool:
 var r:float=e.radius
 salt=posmod(int(e.id)*37,65521)
 tint=Color.WHITE
 distant=world.cam.position.distance_to(q)>39.
 if Blade.draw(self,e,p,q,t,life,at):return true
 match e.key:
  "focus":focus(int(r),p,q,t,life)
  "pierce":pierce(p,q,r,t)
  "flare":flare(p,q,r,t,life)
  "dawn":dawn(q,r,t)
  "stomp":quake(q,r,t,1.)
  "echo":quake(q,r,t,.62)
  "meteor":meteor(q,r,t)
  "thorns","pierceBoom","burst":pop(q,r,t,SUN)
  "windwalk":gale(at,r,t)
  "windNova":cut(q,r,t,WIND,salt%4)
  "cleave","mirror":crescent(p,q,r,t,GOLD)
  "bladeWave":crescent(at,q,r,t,CRIMSON)
  "dash":dash(p,q,r,t)
  "bladestorm":cyclone(at,r,t,life)
  "slash":
   Impact.radial(self,at,r*.8,r*.34,t,SUN,.42,salt)
   Impact.spray(self,at,r*.95,r*.4,t,SUN,.6,salt)
  "stormEnd":release(q,r,t)
  "frostnova":frost(q,r,t)
  "frostwyrm":
   frost(q,r,t)
   tint=FROST
   Stroke.finale(self,q,r*.92,t-.12,salt,Vector3.RIGHT,Vector3.BACK)
  "breath":breath(q,r,t)
  "ghoulBurst":pop(q,r,t,ICE)
  "frostTip","frostmourne","claw":nick(q,r,t,ICE)
  "summon":grave(q,r,t)
  "raiseghoul","dismiss","soul":chill(q,r,t)
  "level","rise":ascend(q,r,t)
  "ironFront","bloodFront","snowFront":front(e.key,p,q,r,t)
  "forgeHit":Impact.radial(self,q+UP*.8,.8,.8,t,ICE if r==3 else SUN,.3,salt)
  "chain":chain(p,q,t,life)
  _:return false
 return true

func fade(t:float,a:float,b:float)->float:
 return 1.-smoothstep(a,b,t)

## Rows of loose stone without the smoke and light that a whole contact brings.
func stones(p:Vector3,r:float,t:float,kind:int,count:int,power:float,size:float)->void:
 if t>0. and t<1.6:Debris.toss(self,p,r,t,kind,1.6,salt+int(p.x*31.),Debris.SCATTER,count,power,size)

## A sheet of light `half` metres to both sides along `way`, `high` metres across, its hollow side towards `back`.
func blade(p:Vector3,way:Vector3,back:Vector3,high:Vector3,half:float,t:float,k:float,hue:Color)->void:
 if k<.01:return
 var old:=tint
 tint=hue
 emit("edge",p,Basis(back,high,way*half),Color(0.,t,salt%509,k))
 tint=old

func focus(key:int,p:Vector3,q:Vector3,t:float,life:float)->void:
 var u:=clampf(t/life,0.,1.)
 var cold:=key>=15
 var kind:=ICE if cold else SUN
 if key==1:
  shower(p,q,ranked(key),t-life-.2)
  return
 var chest:=p+UP*1.25
 Impact.glow(self,chest,1.5,1.5,kind,.5*u*u,.5)
 if key in [4,9,14,19]:
  Impact.smoke(self,p,1.5,.5,t,kind,life+.02,salt)
  for i in 5:
   var v:=randoms[(salt+i*13)%randoms.size()]
   var from:=on_ground(p+Vector3(v.x,0.,v.y)*(1.9-.9*u))+UP*.1
   tint=FROST if cold else EMBER
   Bolt.strike(self,from,chest,.022,t,u*1.1,salt+i,.9)
  tint=Color.WHITE
 lamp(p,Impact.LIGHT[kind],3.4,u*2.6)

func ranked(key:int)->float:
 var row:Dictionary=world.rules.champion.spells[key]
 return row.ranks[maxi(0,int(world.current.leader.learned[key%5])-1)].r

func pierce(p:Vector3,q:Vector3,r:float,t:float)->void:
 var long:=p.distance_to(q)
 if long<.1:return
 var way:=p.direction_to(q)
 var side:=way.cross(UP).normalized()
 var u:=clampf(t/FLIGHT,0.,1.)
 var head:=p.lerp(q,u)+UP*1.05
 var tail:=minf(long*u,lerpf(9.,16.,u))*fade(t,FLIGHT,.44)+.4
 var mid:=head-way*tail*.5
 var k:=fade(t,.2,.46)*1.25
 blade(mid,way,side*.2,UP*r*1.5,tail*.62,t,k,GOLD)
 blade(mid,way,UP*.2,side*r*1.9,tail*.62,t,k*.7,GOLD)
 Impact.glow(self,head,r*2.4,r*2.,SUN,fade(t,.1,.3)*1.2,.9)
 var n:=5 if distant else 11
 for i in n:
  var f:=(i+.6)/n
  var a:=t-f*FLIGHT
  if a<=0.:continue
  var at:=on_ground(p.lerp(q,f)+side*r*.3*sin(i*2.4+salt))
  Impact.scorch(self,at,r*.62,a,SUN,1.05,salt+i*7)
  Impact.spray(self,at,r*1.3,r*1.2,a,SUN,.7,salt+i)
  Impact.smoke(self,at,r*1.1,r*.6,a,DUSTY,.8,salt+i*3)
  stones(at,r*1.1,a,SUN,10,.9,.9)
 Impact.contact(self,q,r*1.5,t-FLIGHT,SUN,1.5,salt,.9,.8)
 lamp(head,Impact.LIGHT[SUN],6.,5.*fade(t,.1,.5))

## Burning blades that pour out of the sky from behind the archer. `t` is counted from the first to land.
func shower(p:Vector3,q:Vector3,r:float,t:float)->void:
 var axis:=Basis(UP,atan2(p.z-q.z,q.x-p.x)).scaled_local(Vector3.ONE*r)
 var data:=Color(0.,t,salt%511,1.5 if distant else 1.)
 tint=Color(1.05,.74,.42)
 emit("embers",q,axis,data)
 data.r=1.
 emit("streaks",q,axis,data)
 tint=Color.WHITE

func flare(p:Vector3,q:Vector3,r:float,t:float,life:float)->void:
 var whole:=life+1.85
 for i in 5:
  var a:=t-.2-i*1.42
  if a<-.75 or a>1.99 or i*1.42+.7>life:continue
  shower(p,q,r,a)
 Impact.scorch(self,q,r*1.05,t,SUN,whole,salt)
 Impact.scorch(self,q,r*.8,t-1.6,SUN,whole-1.6,salt+11)
 var last:=mini(floori(t/DROP),floori(life/DROP)-1)
 for i in range(maxi(0,last-4),last+1):
  var a:=t-i*DROP
  var v:=randoms[(salt+i*19)%randoms.size()]
  var at:=on_ground(q+Vector3(v.x,0.,v.y)*r*.78*sqrt(v.z))
  var big:=r*(.27+.14*v.w)
  Impact.contact(self,at,big,a,SUN,1.3,salt+i*7,1.,.7)
  if a<1.18:emit("eruption",at,Basis(UP,v.w*TAU).scaled_local(Vector3(1.5,1.35,1.5)*big),Color(1.,a,(salt+i)%511,1.))
  if a<.95 and i%2==0:emit("billow",at,Basis.from_scale(Vector3.ONE*big*1.7),Color(1.,a,(salt+i)%511,1.))
 lamp(q,Impact.LIGHT[SUN],r*2.3,(3.2+.5*sin(t*21.))*smoothstep(0.,.3,t)*fade(t,life-.3,life+.7))

func dawn(q:Vector3,r:float,t:float)->void:
 var k:=smoothstep(-.02,.05,t)*fade(t,.14,.55)
 if k>.002:
  var beam:=Basis.from_scale(Vector3(2.5,13.,2.5))
  emit("beam",q,beam,Color(0.,t,salt%431,k*.8))
  emit("beam",q,beam,Color(1.,t,salt%431,k))
  Impact.glow(self,q+UP*2.,7.,8.,SUN,k*.3)
 # The light comes down as blades, nearest first.
 var n:=8 if distant else 15
 for i in n:
  var v:=randoms[(salt+i*17)%randoms.size()]
  var far:=sqrt((i+.7)/n)
  var a:=t-.06-.34*far
  if a<-.09 or a>1.9:continue
  var foot:=on_ground(q+Vector3(v.x,0.,v.y)*r*.92*far)
  var fall:=smoothstep(-.09,.0,a)
  var lit:=smoothstep(-.09,-.02,a)*fade(a,.05,.42)
  var lean:=(UP+Vector3(v.y,0.,-v.x)*.13).normalized()
  var view:Vector3=world.cam.global_basis.x
  blade(foot+lean*(4.4+7.*(1.-fall)),lean,Vector3(v.x,0.,v.y)*.2,view*1.05,4.6,a,lit*1.1,GOLD)
  Impact.contact(self,foot,1.5+.5*v.z,a,SUN,1.5,salt+i*7,1.1,.7)
 Impact.contact(self,q,4.4,t,SUN,2.1,salt,.8,.55)
 for i in 3:Impact.surge(self,q,r*(.5+.26*i),1.9-.3*i,t-.05*i,SUN,.62,salt+i*13)
 Impact.radial(self,q,r*.62,4.6,t,SUN,.6,salt)
 Impact.smoke(self,q,r*.72,2.1,t-.1,DUSTY,1.7,salt)
 lamp(q,Impact.LIGHT[SUN],r*1.7,8.*exp(-2.1*t))

func quake(q:Vector3,r:float,t:float,k:float)->void:
 Impact.contact(self,q,r*.94,t,SUN,2.3,salt,.92*k,k)
 Impact.ridge(self,q,r*.92,t,SUN,2.85,salt+5,.66*k)
 Impact.surge(self,q,r*1.12,r*.31*k,t,SUN,.5,salt)
 Impact.surge(self,q,r*.86,r*.42*k,t-.06,SUN,.44,salt+7)
 Impact.smoke(self,q,r*1.25,r*.46,t-.05,DUSTY,1.7,salt+3)
 if k==1.:Impact.heave(self,q,r*.9,t,salt+9)

func meteor(q:Vector3,r:float,t:float)->void:
 quake(q,r*.95,t,.9)
 if t<1.18:
  var axis:=Basis(UP,salt*.7).scaled_local(Vector3.ONE*r)
  emit("billow",q,axis.scaled_local(Vector3(1.1,1.2,1.1)),Color(1.,t,salt%511,1.))
  emit("eruption",q,axis,Color(1.,t,salt%511,1.))

## A short burst out of the ground.
func pop(q:Vector3,r:float,t:float,kind:int)->void:
 Impact.contact(self,q,r*.8,t,kind,1.2,salt,1.,.7)
 Impact.surge(self,q,r*1.05,r*.42,t,kind,.42,salt)
 if kind==SUN and t<1.18:emit("eruption",q,Basis.from_scale(Vector3.ONE*r*.62),Color(1.,t,salt%511,1.))

## Where a blow with frost on it lands: too frequent for smoke and stones.
func nick(q:Vector3,r:float,t:float,kind:int)->void:
 var chest:=q+UP*.7
 Impact.radial(self,chest,r*.5,r*.5,t,kind,.34,salt)
 Impact.spray(self,q,r*.7,r*.5,t,kind,.5,salt)
 Impact.smoke(self,q,r*.6,r*.3,t,kind,.62,salt)
 Impact.glow(self,chest,r*.8,r*.7,kind,.9*exp(-t*12.),.7)

## One turn of a thin blade round `q`. `plane` 0..3 picks its tilt.
func ring(q:Vector3,r:float,a:float,hue:Color,plane:int,long:=.34,high:=.6)->void:
 var k:=fade(a,long,long+.3)
 if a<Book.SWING.x or k<=.002:return
 var old:=tint
 tint=hue
 var axis:=Basis(UP,salt*.37).scaled_local(Vector3(r,r*high,r))
 emit("wave",q,axis,Color(plane,a,salt%94,k))
 if not distant:emit("spritz",q,axis,Color(plane,a,salt%94,k))
 tint=old

func cut(q:Vector3,r:float,t:float,hue:Color,plane:int)->void:
 ring(q,r*.95,t,hue,plane,.16)
 Impact.radial(self,q+UP*.4,r*.6,r*.3,t,ICE if hue==WIND else SUN,.3,salt)

# A hooked cut through whoever stands at `q`, thrown on past him.
func crescent(p:Vector3,q:Vector3,r:float,t:float,hue:Color)->void:
 var way:=Vector3(q.x-p.x,0.,q.z-p.z).normalized()
 if way==Vector3.ZERO:way=Vector3.BACK
 var side:=(way.cross(UP)+UP*(.35 if salt%2 else -.35)).normalized()
 var k:=smoothstep(-.02,.03,t)*fade(t,.08,.3)
 blade(q+UP*1.+way*r*(.2+.5*(1.-exp(-9.*t))),side,way*r*1.7,(UP+way*.4)*r*.55,r*.95,t,k,hue)
 Impact.radial(self,q+UP*.8,r*.45,r*.3,t,SUN,.28,salt)
 Impact.spray(self,q+UP*.4,r*.5,r*.35,t,SUN,.42,salt)

func gale(at:Vector3,r:float,t:float)->void:
 for i in 3:ring(at,r*(.62+.2*i),t-.07*i,WIND,i,.2)
 Impact.smoke(self,at,r*.9,r*.3,t,ICE,.8,salt)
 Impact.surge(self,at,r*.9,r*.2,t,ICE,.45,salt)
 lamp(at,Impact.LIGHT[ICE],r*1.5,2.6*exp(-5.*t))

func dash(p:Vector3,q:Vector3,r:float,t:float)->void:
 var long:=p.distance_to(q)
 if long>.3:
  # The stroke stays where the brush went, then dries out.
  var u:=clampf(t/RUSH,0.,1.)
  var wet:=fade(t,.3,.95)
  for i in 5:
   var mark:float=(i+1)*Book.RUN*.2
   var clock:=minf(u*Book.RUN,mark-.12)
   if u*Book.RUN<mark-Book.RUN*.2 or wet<.01:continue
   var way:=Vector3(q.x-p.x,0.,q.z-p.z).normalized()
   var axis:=Basis(way,UP,way.cross(UP)).scaled_local(Vector3(INK,INK*.72,INK))
   var data:=Color(1.,clock+t*.05,salt%713+i,long/INK)
   tint=Color(1.5,1.2,1.1,wet)
   for key in ["wake","flecks","spatter"]:emit(key,p,axis,data)
  tint=Color.WHITE
  for i in 6:
   var a:=t-RUSH*(i+.5)/6.
   var at:=on_ground(p.lerp(q,(i+.5)/6.))
   Impact.spray(self,at,r*.9,r*.6,a,SUN,.7,salt+i)
   Impact.smoke(self,at,r*.8,r*.3,a,DUSTY,.7,salt+i*3)
 var end:=t-RUSH*.8
 if end< -.05:return
 var way2:=p.direction_to(q)
 var side:=way2.cross(UP).normalized()
 var k:=smoothstep(-.05,.02,end)*fade(end,.08,.36)
 blade(q+UP*1.1,(side+UP*.42).normalized(),way2*1.4,(UP-side*.42)*1.3,r*2.7,end,k*1.2,CRIMSON)
 blade(q+UP*1.1,(side-UP*.3).normalized(),way2*1.4,(UP+side*.3)*.9,r*2.3,end-.05,k*.8,GOLD)
 Impact.contact(self,q,r*1.25,end,SUN,1.4,salt,.8,.7)
 lamp(q,Impact.LIGHT[SUN],r*3.,4.6*exp(-4.*maxf(end,0.)))

func cyclone(at:Vector3,r:float,t:float,life:float)->void:
 var spent:=t-life
 if spent>.5:return
 var now:=floori(minf(t,life)/TURN)
 for i in range(maxi(0,now-2),now+1):
  salt+=17
  ring(at,r*(.74+.12*(i%3)),t-i*TURN,BLOOD if i%3 else WIND,i%4,.1,.4)
 for i in 3:
  var beat:=.32*(floorf(t/.32)-i)
  if beat<0. or beat>life:continue
  var a:=beat*8.3+i
  var edge:=on_ground(at+Vector3(sin(a),0.,cos(a))*r*.86)
  Impact.spray(self,edge,1.7,1.5,t-beat,SUN,.8,salt+i*31)
  Impact.smoke(self,edge,1.5,.8,t-beat,DUSTY,.95,salt+i*17)
 lamp(at,Impact.LIGHT[SUN],r*1.7,(2.6+.8*sin(t*19.))*fade(spent,-.1,.3))

func release(q:Vector3,r:float,t:float)->void:
 var k:=smoothstep(-.01,.04,t)*fade(t,.09,.42)
 for i in 4:
  var a:=i*PI*.25+salt
  var way:=Vector3(sin(a),.16*(i%2),cos(a)).normalized()
  blade(q+UP*(.8+.2*i),way,Vector3(way.z,0.,-way.x)*.9,UP*1.5,r*(.7+1.1*(1.-exp(-t*9.))),t,k,CRIMSON if i%2 else GOLD)
 for i in 3:ring(q,r*(.8+.26*i+.5*(1.-exp(-t*6.))),t-.03*i,BLOOD,i+1,.2)
 quake(q,r*1.05,t,.7)
 Impact.radial(self,q,r*1.2,r*.9,t,SUN,.6,salt)

func frost(q:Vector3,r:float,t:float)->void:
 Impact.contact(self,q,r*.72,t,ICE,1.5,salt,1.05,.6)
 Impact.surge(self,q,r*1.12,r*.36,t,ICE,.5,salt)
 Impact.surge(self,q,r*.8,r*.5,t-.06,ICE,.46,salt+7)
 Impact.radial(self,q,r*.9,r*.95,t,ICE,.55,salt+3)
 tint=FROST
 var k:=1.3*fade(t,.05,.55)
 for i in 7:
  var v:=randoms[(salt+i*11)%randoms.size()]
  Bolt.strike(self,q+UP*.1,on_ground(q+Vector3(v.x,0.,v.y)*r*(.6+.4*v.z)),r*.006,t,k,salt+i,1.2,true)
 tint=Color.WHITE

func breath(q:Vector3,r:float,t:float)->void:
 var a:=t-.16
 Impact.contact(self,q,r*.8,a,ICE,1.9,salt,.9,.45)
 Impact.surge(self,q,r,r*.36,a,ICE,.5,salt)
 for i in 3:Impact.smoke(self,q,r*(.8+.2*i),r*.4,a-.16*i,ICE,1.5,salt+i*7)

func grave(q:Vector3,r:float,t:float)->void:
 Impact.contact(self,q,r*1.7,t-.08,ARC,1.7,salt,.85,.9)
 Impact.ridge(self,q,r*1.5,t-.05,ICE,1.9,salt,.9)
 Impact.smoke(self,q,r*2.,r*1.4,t,ICE,1.4,salt+3)

func chill(q:Vector3,r:float,t:float)->void:
 Impact.smoke(self,q,r*1.1,r*.6,t,ICE,1.2,salt)
 Impact.spray(self,q,r*.9,r*1.1,t,ICE,1.1,salt)
 Impact.surge(self,q,r,r*.2,t,ARC,.5,salt)
 lamp(q,Impact.LIGHT[ICE],r*2.4,2.4*exp(-3.*t))

func ascend(q:Vector3,r:float,t:float)->void:
 Impact.radial(self,q,r*.5,r*2.,t,SUN,.62,salt)
 for i in 2:Impact.spray(self,q,r*(.6+.4*i),r*(2.3-.7*i),t-.09*i,SUN,1.3,salt+i*7)
 Impact.surge(self,q,r*1.2,r*.24,t,SUN,.5,salt)
 lamp(q,Impact.LIGHT[SUN],r*2.6,3.6*exp(-2.4*t))

## The blow of a weapon at its last rank runs outwards at the pace the rules give it.
func front(key:String,p:Vector3,q:Vector3,start:float,t:float)->void:
 var a:Dictionary=world.rules.stores.awakening[{"ironFront":1,"bloodFront":2,"snowFront":3}[key]]
 var r:float=a.r
 var reach:=minf(start+t*a.speed,r)
 var way:=Vector3(q.x-p.x,0.,q.z-p.z).normalized()
 match key:
  "bloodFront":
   var half:float=world.rules.stores.wave.half
   var k:=smoothstep(-.01,.03,t)*fade(t,.16,.42)
   var side:=way.cross(UP)
   blade(p+way*reach+UP*.9,side,way*reach*1.5,UP*1.7,reach*sin(half)*1.1,t,k*1.2,CRIMSON)
   blade(p+way*reach*.84+UP*.7,side,way*reach*1.3,UP,reach*sin(half)*.9,t,k*.6,GOLD)
   for i in 3:
    var at:=on_ground(p+way.rotated(UP,(i-1)*half*.6)*reach)
    Impact.spray(self,at,1.1,.8,t,SUN,.6,salt+i)
    Impact.smoke(self,at,1.,.4,t,DUSTY,.6,salt+i*5)
  "ironFront":
   Impact.scorch(self,q if r<.1 else p,r*.9,t,SUN,1.,salt)
   Impact.surge(self,p,r,r*.3,t,SUN,.42,salt)
   Impact.spray(self,p,r,r*.6,t,SUN,.7,salt)
   stones(p,r*.9,t,SUN,30,.8,.9)
  _:
   for i in 4:
    var u:=(i+.7)/4.
    var lag:float=t-u*r/a.speed
    var at:=on_ground(p+way*u*r)
    nick(at,1.4+.5*i,lag,ICE)
    stones(at,1.2,lag,ICE,10,.7,.8)
   Impact.surge(self,p,r*.8,r*.2,t,ICE,.42,salt)

func chain(p:Vector3,q:Vector3,t:float,life:float)->void:
 var k:=fade(t,life*.3,life)*1.9
 var a:=p+UP*.95
 var b:=q+UP*.95
 Bolt.strike(self,a,b,.05,t,k,salt,1.1)
 Bolt.strike(self,a,b,.022,t,k*.7,salt+3,1.6)
 Impact.glow(self,b,1.5,1.4,ARC,k*.6,.6)
 Impact.spray(self,q+UP*.5,.9,.7,t,ARC,.4,salt)
 lamp(q,Impact.LIGHT[ARC],2.6,3.4*exp(-9.*t))

## The ring of shields bites into the ground.
func slam(p:Vector3,out:float,t:float,great:bool,seed:int)->void:
 salt=posmod(seed*37,65521)
 tint=Color.WHITE
 distant=world.cam.position.distance_to(p)>39.
 Impact.contact(self,p,out*1.15,t,SUN,1.6,salt,.7,.7)
 Impact.surge(self,p,out*(2.1 if great else 1.6),out*.36,t,SUN,.5,salt)
 Impact.smoke(self,p,out*1.7,out*.4,t,DUSTY,1.3,salt)
 if great:
  Impact.ridge(self,p,out*1.25,t,SUN,2.2,salt,.55)
  Impact.surge(self,p,out*1.5,out*.7,t-.05,SUN,.46,salt+7)
  Impact.radial(self,p,out*1.5,out*1.3,t,SUN,.6,salt)
