# Runtime counterpart of the isolated five-cast viewer. Each effect has its own world anchor and clock.
extends "res://rites.gd"
const TITAN=preload("res://war/titan.gdshader")
var world
var rigs:={}
var hot:=false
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
  node.mesh=world.mesh_for(name_key)
  node.name=name_key
  node.material_override=world.material_for(name_key,true,Vector3.ONE)
  var ink:ShaderMaterial=node.material_override
  ink.shader=TITAN
  ink.set_shader_parameter("kind",["K24","N01","V12","M33","R01","N02","V13"].find(form.id))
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
 var u:float=t/clip.seconds
 u=fposmod(u,1.) if a.clip<2 else clampf(u,0.,1.)
 var frame:float=clip.start+u*(clip.frames-1.)
 var p:=ground(a.p).lerp(ground(a.prev),back)
 var turn:=lerp_angle(a.yaw,a.turn,back)-PI*.5
 var glow:=0.
 if a.hurt>0:glow=maxf(0.,1.-(step-a.hurt)*.25)
 # Below the ground there is nothing to see.
 if clip.key=="Under":return
 for node in rigs[f.id]:
  node.visible=true
  node.position=p
  node.rotation.y=turn
  node.scale=Vector3.ONE*f.scale
  node.material_override.set_shader_parameter("pose",frame)
  node.material_override.set_shader_parameter("hurt",glow)
  node.material_override.set_shader_parameter("clock",step*.05)
  node.material_override.set_shader_parameter("flare",charge(a,clip,t)+a.rage)

# The light in a body rises towards its blow, breaks out with it and dies down again.
func charge(a:Dictionary,clip:Dictionary,t:float)->float:
 if a.clip<3 or clip.hits.is_empty():return .3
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
 for items in rigs.values():
  for node in items:node.visible=false
 for a in war.actors:actor(a,t,back)
 if not hot and war.rites.is_empty():return
 hot=not war.rites.is_empty()
 now=t*.05
 start(now)
 for a in war.rites:play(a,maxf(0.,(t-a.start)*.05))
 finish()
 markers=int(amounts.air)
