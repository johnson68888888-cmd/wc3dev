# The heroes' casts, composed from the skill library's parts (skills/README.md): lit rock, molten seams, rolling gas,
# forked light, water-thin blades and dry ink. Every piece is redrawn from the age and seed of its effect.
extends "res://skills/pool.gd"
const Impact=preload("res://skills/impact.gd")
const Debris=preload("res://skills/debris.gd")
const Bolt=preload("res://skills/leader.gd")
const Stroke=preload("res://skills/return_stroke.gd")
const Blade=preload("res://hero/blade/blade.gd")
const Spin=preload("res://hero/blade/spin.gd")
const Iron=preload("res://hero/iron/iron.gd")
const UP=Vector3.UP
const SUN=Impact.SUN
const ICE=Impact.ICE
const ARC=Impact.ARC
const DUSTY=6
const GOLD=Color(1.,1.12,.94)
const EMBER=Color(1.2,1.24,.3)
const FROST=Color(.52,.98,1.24)
## Seconds between two drops of the fire rain, and between two turns of the whirling blade.
const DROP=.31
const FLIGHT=.16
var spin:=Spin.new()
var iron:=Iron.new()

func prepare(host)->void:
 sea=false
 defs=host.rules.champion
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
 Iron.setup(self)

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
 if Blade.draw(self,e,p,q,t,life,at) or Iron.draw(self,e,p,q,t,life,at):return true
 match e.key:
  "focus":focus(int(r),p,q,t,life)
  "pierce":pierce(p,q,r,t)
  "flare":flare(p,q,r,t,life)
  "dawn":dawn(q,r,t)
  "meteor":meteor(q,r,t)
  "thorns","pierceBoom","burst":pop(q,r,t,SUN)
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
  "snowFront":front(p,q,t)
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
func front(p:Vector3,q:Vector3,t:float)->void:
 var a:Dictionary=world.rules.stores.awakening[3]
 var r:float=a.r
 var way:=Vector3(q.x-p.x,0.,q.z-p.z).normalized()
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
