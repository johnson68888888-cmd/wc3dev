# Runtime counterpart of the isolated five-cast viewer. Each effect has its own world anchor and clock.
extends "res://rites.gd"
const TITAN=preload("res://war/titan.gdshader")
var world
var rigs:={}
var gait:=preload("res://war/gait.gd").new()
var hot:=false
var shown:=false
var last_tick:=-1.
var markers:=0

func prepare(host)->void:
 world=host
 initialize(world)
 for batch in batches.values():batch.custom_aabb=AABB(Vector3(-114,-22,-114),Vector3(228,86,228))
 var random:=RandomNumberGenerator.new()
 random.seed=1743
 for i in 200:
  var a:=random.randf()*TAU
  debris.append(Vector4(cos(a),sin(a),random.randf(),random.randf()))

func make(form:Dictionary)->Array:
 var group:=[]
 var keys:Array=[form.id]+form.gear
 var skins:=[]
 for key in keys:skins.append_array([key+"-n",key+"-orm"])
 world.prefetch(skins)
 for name_key in keys:
  var node:=MeshInstance3D.new()
  node.hide()
  if not world.pieces.has(name_key):world.pieces[name_key]=world.mesh_for(name_key)
  node.mesh=world.pieces[name_key]
  node.name=name_key
  node.material_override=world.material_for(name_key,true,Vector3.ONE)
  var ink:ShaderMaterial=node.material_override
  ink.shader=world.pose_shader(name_key,TITAN)
  ink.set_shader_parameter("kind",7 if name_key=="W03-N02" else ["K24","N01","V12","M33","R01","N02",
   "V13"].find(form.id))
  ink.set_shader_parameter("bumps",world.picture(name_key+"-n"))
  ink.set_shader_parameter("orm",world.picture(name_key+"-orm"))
  node.custom_aabb=AABB(Vector3(-24,-20,-24),Vector3(48,60,48))
  add_child(node)
  group.append(node)
 return group

func ground(p:Array)->Vector3:
 return Vector3(p[0],world.elevation(Vector2(p[0],p[1])),p[1])

func actor(a:Dictionary,step:float,back:float)->void:
 var f:Dictionary=world.rules.war.forms[a.form]
 if not rigs.has(f.id):rigs[f.id]=make(f)
 var clip:Dictionary=f.clips[a.clip]
 var t:=maxf(0.,(step-a.start)*.05)
 var p:=ground(a.p).lerp(ground(a.prev),back)
 var turn:=lerp_angle(a.yaw,a.turn,back)-PI*.5
 var glow:=0.
 if a.hurt>0:glow=maxf(0.,1.-(step-a.hurt)*.25)
 # Below the ground there is nothing to see, nor of one who is too fast.
 if clip.key=="Under" or clip.key=="Swap" and t>.36 and t<.8 or clip.key=="Swarm" and t>.32 and t<1.36 \
  or clip.key=="Flash" and t>.56 and t<1.3 or clip.key=="Seven" and t>.55 and t<1.48:return gait.forget(a)
 # Bats and splinters of the night are all there is of these two at first.
 if clip.key=="Birth" and t<UNBORN.get(f.id,0.):return gait.forget(a)
 var great:float=f.scale*(GROWN if f.id=="N02" else 1.)*a.get("growth",1.)
 var pose:Vector3=gait.pose(a,f,p,step,great/f.scale)
 for node in rigs[f.id]:
  node.visible=true
  node.position=p
  node.rotation.y=turn
  node.scale=Vector3.ONE*great
  node.material_override.set_shader_parameter("pose",pose.x)
  node.material_override.set_shader_parameter("past",pose.y)
  node.material_override.set_shader_parameter("lag",pose.z)
  node.material_override.set_shader_parameter("hurt",glow)
  node.material_override.set_shader_parameter("clock",step*.05)
  node.material_override.set_shader_parameter("flare",kindle(a,clip,t) if a.form in [1,5] else charge(a,clip,t)+a.rage)
 if clip.key=="Birth" and SHAPED.has(f.id):
  for k in rigs[f.id].size():rigs[f.id][k].visible=t>=SHAPED[f.id][mini(k,1)]
 if f.id in ["V12","V13"]:bleed(a,f,clip,t)
 if a.form in [1,5]:waking(a,f,clip,t,step,p,turn)

# Seconds of their birth at which these two take shape, and at which what they carry does.
const UNBORN={"V12":2.05,"N01":.86}
const SHAPED={"V12":[2.05,2.3],"N01":[1.7,.86]}
# Seconds at which each of her two forms begins to run away as blood, and how long that takes.
const RUNS={"V12":2.6,"V13":4.5}
const RUNS_LASTS:=2.4
# Blood climbs her dress as she wakes, and moves in her wings and eyes before a blow.
func bleed(a:Dictionary,f:Dictionary,clip:Dictionary,t:float)->void:
 var awake:bool=f.id=="V13"
 var falls:bool=clip.key=="Death"
 var hit:float=clip.hits[0] if clip.hits.size()>0 else 0.
 var rise:=0.
 if hit>0.:rise=pow(t/hit,2.) if t<hit else exp((hit-t)*1.6)
 var lost:=clampf((t-RUNS[f.id])/RUNS_LASTS,0.,1.) if falls else 0.
 var eyes:=.8+.4*rise
 if falls:eyes=1.-clampf(t/1.4,0.,1.)
 elif clip.key=="Unfurl":eyes=clampf((t-.7)/.4,0.,1.)
 for node in rigs[f.id]:
  var ink:ShaderMaterial=node.material_override
  ink.set_shader_parameter("gone",lost)
  ink.set_shader_parameter("dye",clampf((t-.1)/1.25,0.,1.) if clip.key=="Redden" and node.name==f.id else 0.)
  ink.set_shader_parameter("stir",0. if not awake else .2 if falls else .75+1.1*rise+(.9 if clip.key=="Puppets"
   and t>hit else 0.))
  ink.set_shader_parameter("gaze",eyes if awake else 0.)
  # The bud has shut round the umbrella by then.
  if node.name!=f.id and clip.key=="Redden" and t>1.3:node.visible=false

# How much greater the eclipsed god stands than he was modelled.
const GROWN=1.32
# Where the sword goes in, in his own metres.
const CHEST=Vector3(0.67,10.47,0)
# Seconds at which a blow lets the light in the fallen emperor go.
const LOOSE={"Cleave":.74,"Rift":.92,"Quills":.94,"Starfall":1.4,"Sunder":1.98,"Reap":.6,"Flash":.5,"Pyre":.9,
 "Blades":.8,"Seven":2.}
# The light in his stone: it rises with every blow he winds up, and stays with each lit facet.
func kindle(a:Dictionary,clip:Dictionary,t:float)->float:
 var awake:bool=a.form==5
 if clip.key=="Death":return .3*exp(-t)-.35
 var calm:float=(.95 if awake else .55)+.22*a.count-.35
 var peak:=.7 if awake else 1.
 if clip.key=="Shroud":return calm+t
 if clip.key=="Arise":return calm+2.*exp(-t)
 if not LOOSE.has(clip.key):return calm
 var loose:float=LOOSE[clip.key]
 return calm+(pow(t/loose,2.)*1.4*peak if t<loose else 1.8*peak*exp((loose-t)*2.5))

# He burns from the wound outwards to a cinder. Out of the fire comes what he has become, takes the sword out of what he
# was, and that goes to ash.
func waking(a:Dictionary,f:Dictionary,clip:Dictionary,t:float,step:float,p:Vector3,turn:float)->void:
 var own:Array=rigs[f.id]
 var body:ShaderMaterial=own[0].material_override
 if a.form==1:
  body.set_shader_parameter("wound",CHEST)
  body.set_shader_parameter("burnt",clampf(t-.88,0.,1.) if clip.key=="Shroud" else 0.)
  body.set_shader_parameter("gone",0.)
  var next:Dictionary=world.rules.war.forms[5]
  if clip.key=="Shroud" and not rigs.has(next.id):
   rigs[next.id]=make(next)
  return
 var arises:bool=clip.key=="Arise"
 body.set_shader_parameter("gone",1.-clampf((t-.05)/.7,0.,1.) if arises else 0.)
 var burn:=1.
 if clip.key=="Death":burn=exp(-t*3.)
 elif arises:burn=clampf((t-1.44)/.26,0.,1.)
 elif clip.key=="Seven":burn=1.+2.2*(clampf((t-1.6)/.35,0.,1.) if t<2. else exp((2.-t)*5.))
 own[1].material_override.set_shader_parameter("burn",burn)
 if not arises:return
 own[1].visible=t>=1.6
 if t>=2.55:return
 var first:Dictionary=world.rules.war.forms[1]
 if not rigs.has(first.id):rigs[first.id]=make(first)
 var knelt:Dictionary=first.clips.filter(func(c):return c.key=="Shroud")[0]
 for k in 2:
  var node:MeshInstance3D=rigs[first.id][k]
  node.visible=k==0 or t<1.44
  node.position=p
  node.rotation.y=turn
  node.scale=Vector3.ONE*first.scale
  var ink:ShaderMaterial=node.material_override
  ink.set_shader_parameter("pose",float(knelt.start+knelt.frames-1))
  ink.set_shader_parameter("lag",0.)
  ink.set_shader_parameter("hurt",0.)
  ink.set_shader_parameter("clock",step*.05)
  ink.set_shader_parameter("flare",.2)
 var old:ShaderMaterial=rigs[first.id][0].material_override
 old.set_shader_parameter("wound",CHEST)
 old.set_shader_parameter("burnt",1.)
 old.set_shader_parameter("gone",clampf((t-1.5)/1.05,0.,1.))

# The light in a body rises towards its blow, breaks out with it and dies down again.
func charge(a:Dictionary,clip:Dictionary,t:float)->float:
 if a.clip<3 or clip.hits.is_empty():return .3
 # He is white hot in his furnace, and cools in the open.
 if clip.key=="Birth":return .3+1.9*(1. if t<1.72 else exp((1.72-t)*.7))
 var last:float=clip.hits[-1]
 if t<last:return .3+1.6*pow(t/last,2.)
 return .3+2.4*exp((last-t)*2.4)

func play(a:Dictionary,t:float)->void:
 var d:Dictionary=world.rules.war.forms[a.form]
 var c:Dictionary=d.clips[a.clip]
 if a.clip!=3:return
 var origin:=ground(a.origin)
 var goal:=ground(a.target)
 var basis:=Basis(up,a.yaw)
 var age:=t-ceilf(c.hits[0]*20.-.0001)*.05
 match int(a.form):
  0:city(age,goal,basis)
  1:canyon(age,origin,basis)
  2:veil(age,goal,basis)
  3:mandibles(age,goal,basis)
  4:
   events.slug=ceilf(c.hits[2]*20.-.0001)*.05
   events.echo=ceilf(c.hits[3]*20.-.0001)*.05
   if t<4.4:beats(t,origin,basis)

func present(s:Dictionary,back:float)->void:
 var t:float=s.step-back
 if t==last_tick:return
 last_tick=t
 var war:Dictionary=s.war
 if not shown and not hot and war.actors.is_empty() and war.rites.is_empty():return
 for id in rigs:
  for node in rigs[id]:node.visible=false
 shown=not war.actors.is_empty()
 for a in war.actors:actor(a,t,back)
 if not hot and war.rites.is_empty():return
 hot=not war.rites.is_empty()
 now=t*.05
 start(now)
 for a in war.rites:play(a,maxf(0.,(t-a.start)*.05))
 finish()
 markers=int(amounts.air)
