# Draw hero casts from their ages and seeds using the shared skill library.
extends "res://skills/library.gd"
const Impact=preload("res://skills/impact.gd")
const Debris=preload("res://skills/debris.gd")
const Bolt=preload("res://skills/leader.gd")
const Cold=preload("res://hero/frost/frost.gd")
const Watcher=preload("res://hero/watcher/kit.gd")
const Blade=preload("res://hero/blade/blade.gd")
const Spin=preload("res://hero/blade/spin.gd")
const Iron=preload("res://hero/iron/iron.gd")
const Vow=preload("res://hero/vow/vow.gd")
const Prefs=preload("res://ui/prefs.gd")
const UP=Vector3.UP
## The light of forged weapons. The player may switch it off; the blows themselves still land.
const FORGED=["vow","ironFront","bloodFront","snowFront","forgeHit"]
const SUN=Impact.SUN
const ICE=Impact.ICE
const ARC=Impact.ARC
var cold:=Cold.new()
var spin:=Spin.new()
var iron:=Iron.new()
var piercing:=preload("res://hero/watcher/piercing.gd").new()
var guard:=preload("res://hero/iron/guard.gd").new()
var fracture:=preload("res://hero/iron/fracture.gd").new()
var blessing:=preload("res://hero/blessing.gd").new()

func prepare(host)->void:
 sea=false
 defs=host.rules.champion
 await super.prepare(host)
 blessing.prepare(self)
 await host.breathe()
 fracture.setup(self)
 await host.breathe()
 spin.wind.setup(self)
 await host.breathe()
 # Out here the stone lies in daylight.
 batches.stones.material_override.set_shader_parameter("soil",Vector3(.21,.18,.155))
 for school in [cold,Watcher,Blade,Iron,Vow]:
  await host.breathe()
  await school.setup(self)
 await host.breathe()
 piercing.setup(self)

func begin()->void:
 super.begin()
 guard.full=0
 piercing.full=0
 piercing.blasts=0
 fracture.count=0
 spin.wind.bursts=0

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
   for key in ["poses","rows","width"]:mat.set_shader_parameter(key,
    world.squads[id].material_override.get_shader_parameter(key))

## Draws the effect if it is one of the heroes'. `at` is where its hero stands now.
func draw(e:Dictionary,p:Vector3,q:Vector3,t:float,life:float,at:Vector3)->bool:
 var r:float=e.radius
 salt=posmod(int(e.id)*37,65521)
 tint=Color.WHITE
 distant=world.cam.position.distance_to(q)>39.
 if e.key in FORGED and not Prefs.of("gearGlow"):return true
 if e.key=="vow":
  Vow.draw(self,e,p if int(r)==Vow.GUARD else at,t,life)
  return true
 if cold.draw(self,e,p,q,t,life,at) or Watcher.draw(self,e,p,q,r,t,life):return true
 if Blade.draw(self,e,p,q,t,life,at) or Iron.draw(self,e,p,q,t,life,at):return true
 match e.key:
  "forgeHit":Impact.radial(self,q+UP*.8,.8,.8,t,ICE if r==3 else SUN,.3,salt)
  "chain":chain(p,q,t,life)
  _:
   # Keep library names separate from the stag's bloom and tide.
   if not e.key.begins_with("skill/"):return false
   var key:String=e.key.trim_prefix("skill/")
   if not Book.ROWS.has(key):return false
   cast(key,p,q,r,t,int(e.id),e.get("color",Color.WHITE),e.get("impact",-1.),
    e.get("grip",Vector3.INF),e.get("tip",Vector3.INF),e.get("points",PackedVector3Array()),
    e.get("echo",""),e.get("launches",PackedVector3Array()),e.get("blade_path",PackedVector3Array()))
 return true

func fade(t:float,a:float,b:float)->float:
 return 1.-smoothstep(a,b,t)

## Rows of loose stone without the smoke and light that a whole contact brings.
func stones(p:Vector3,r:float,t:float,kind:int,count:int,power:float,size:float)->void:
 if t>0. and t<1.6:Debris.toss(self,p,r,t,kind,1.6,salt+int(p.x*31.),Debris.SCATTER,count,power,size)

func ranked(key:int)->float:
 var row:Dictionary=world.rules.champion.spells[key]
 # Another seat may cast while the player has no hero.
 var h=world.current.leader
 return row.ranks[0 if h==null else maxi(0,int(h.learned[key%5])-1)].r

func chain(p:Vector3,q:Vector3,t:float,life:float)->void:
 var k:=fade(t,life*.3,life)*1.9
 var a:=p+UP*.95
 var b:=q+UP*.95
 Bolt.strike(self,a,b,.05,t,k,salt,1.1)
 Bolt.strike(self,a,b,.022,t,k*.7,salt+3,1.6)
 Impact.glow(self,b,1.5,1.4,ARC,k*.6,.6)
 Impact.spray(self,q+UP*.5,.9,.7,t,ARC,.4,salt)
 lamp(q,Impact.LIGHT[ARC],2.6,3.4*exp(-9.*t))
