# What strikes the ground without a hero: falling rock, a fault that opens, frost, spat acid and the fists of the wild
# lords. Built from the heroes' parts, so that stone breaks here as it breaks under them.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const Blade=preload("res://hero/blade/blade.gd")
const Ground=preload("res://hero/iron/ground.gd")
const Ice=preload("res://hero/frost/ice.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
const BILE=Color(1.1,1.9,.22)
const FUME=Color(.17,.24,.05,.8)

## The ground breaks open and its plates stand up.
static func broken(b,p:Vector3,r:float,t:float,k:float)->void:
 if t<=0.:return
 b.iron.crack(b,p,r*.95,t,2.,30.,.5*k,b.salt)
 Ground.heave(b,p,r*.95,b.salt*.69,t,44,.8*k,30.,.7,.7,.35*k)
 Ground.crumbs(b,p,r*.7,t,34,1.*k,1.4)
 Blade.dust(b,p,r*.6,t,.9,b.salt,.8,r*.36*k,.2)
 Blade.dust(b,p,r*1.05,t-.05,1.5,b.salt+13,1.,r*.16*k,.55)
 b.lamp(p,Color("#ff9a55"),r*.9,1.4*k*exp(-7.*t))

static func rime(b,p:Vector3,r:float,t:float)->void:
 var seed:int=b.salt%997
 Ice.rime(b,p,r*1.05,t,2.2,seed,.3)
 Ice.nova(b,p,r,t,.45,seed,.4)
 Ice.chips(b,p,r*.8,1.6,.14,1.,t,seed,.9)
 b.lamp(p,Ice.BLUE,r*1.7,2.6*exp(-4.*t))

## A gob of bile bursts: thrown drops, a stain that eats into the soil and reek that rolls off it.
static func acid(b,q:Vector3,r:float,t:float)->void:
 var seed:int=b.salt
 Kit.motes(b,2,q+UP*.35,r*1.5,1.5,t,.6,seed,Color(BILE,1.6))
 Kit.motes(b,5,q,r*1.5,.7,t,.45,seed+7,Color(BILE,1.2))
 Kit.sunlit(b,q,r*1.15,.8*Kit.window(t,.3,1.25),t,smoothstep(0.,.12,t),seed,BILE*.45)
 for i in 5:
  var v:=Kit.dice(b,i*11+3)
  var from:=.02+.12*v.x
  if t<=from:continue
  var turn:=TAU*(i+v.w)/5.
  var at:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*r*(.25+.5*v.y))
  Kit.blast(b,at,r*(.34+.3*v.z),0.,t-from,.65+.45*v.z,seed+i*5,FUME,.7)
 b.lamp(q,Color("#aedd40"),r*2.2,1.5*exp(-6.*t))

static func struck(b,q:Vector3,r:float,t:float,hot:bool)->void:
 b.iron.crack(b,q,r,t,1.5,30.,.8 if hot else .15,b.salt)
 Ground.heave(b,q,r,b.salt*.69,t,18,.55,30.,.5,.6,.5 if hot else 0.)
 Ground.crumbs(b,q,r*.8,t,18,.9,1.2)
 Blade.dust(b,q,r*1.2,t,.95,b.salt,.9,r*.4,.25)
 Impact.spray(b,q+UP*.2,r,r*.5,t,Impact.SUN if hot else Impact.ICE,.5,b.salt)
 b.lamp(q,Color("#ff8a3c") if hot else Ice.BLUE,r*1.6,2.2*exp(-5.*t))
