# Batch city lights, smoke and debris in three draws. Fire uses fire/hearth.gd.
extends Node3D
const Batches=preload("res://world/batches.gd")
const Ids=preload("res://identity.gd")
const Hearth=preload("res://fire/hearth.gd")
const Surface=preload("res://fire/surface.gd")
const MOTES=preload("res://city/motes.gdshader")
const CAPACITY=4096
const SMOKE=Vector3(.135,.14,.16)
const LAMP=Vector3(1.74,.72,.165)
const GLASS=Vector3(.19,1.28,1.52)
const VIOLET=Vector3(.72,.1,1.56)
const AZURE=Vector3(.045,.83,2.65)
const ICE=Vector3(.22,.95,2.3)
const MAGIC=Vector3(.015,.95,.82)
const SUN=Vector3(2.8,1.87,.67)
const FLAME=Vector3(2.1,.59,.045)
enum {MOTE,HALO,SPRAY,FUME,TETHER=6}
# Points measured on the models: place, light, halo, radius, rise, count and kind.
const SOURCES={
 "lordAltar":[[Vector3(.04,1.13,-.8),Vector3(.16,1.55,2.2),1.25,.38,.62,12,TETHER],[Vector3(.04,1.77,-.8),
  Vector3(.34,1.42,2.1),.7,0.,0.,0,TETHER],[Vector3(.04,1.12,-.8),Vector3(.3,1.55,2.8),.44,.018,.76,36,TETHER]],
 "altar":[[Vector3(0.,2.62,-.11),SUN,.82,.19,.34,8,MOTE],[Vector3(-.068,.471,.213),MAGIC,.94,.31,.96,12,MOTE],
  [Vector3(-1.25,.61,-.22),GLASS,.245,0.,0.,0,MOTE],[Vector3(1.11,.61,-.16),GLASS,.245,0.,0.,0,MOTE],[Vector3(-.92,
   .54,.36),GLASS,.245,0.,0.,0,MOTE],
  [Vector3(.72,.54,.39),GLASS,.245,0.,0.,0,MOTE],[Vector3(-.64,.74,-.24),GLASS,.245,0.,0.,0,MOTE],[Vector3(.46,.75,
   -.22),GLASS,.245,0.,0.,0,MOTE]],
 "well":[[Vector3(-.04,.88,-.155),Vector3(.72,1.,1.15),.31,.185,.105,24,SPRAY]],
 "ballista":[[Vector3(-.014,1.56,1.002),AZURE,.87,0.,0.,0,MOTE],[Vector3(-.59,.665,.949),AZURE,.36,0.,0.,0,MOTE],
  [Vector3(.56,.665,.96),AZURE,.36,0.,0.,0,MOTE]],
 "tower":[[Vector3(0.,1.7,.665),LAMP,.35,0.,0.,0,MOTE],[Vector3(0.,2.45,.63),LAMP,.35,0.,0.,0,MOTE]],
 "frost":[[Vector3(.03,3.95,0.),ICE*.5,1.9,.46,.55,8,MOTE],[Vector3(0.,.94,-.77),ICE,.34,0.,0.,0,MOTE],
  [Vector3(0.,2.9,-.44),ICE,.3,0.,0.,0,MOTE],[Vector3(0.,.94,.77),ICE,.34,0.,0.,0,MOTE],[Vector3(0.,2.9,.44),ICE,.3,
  0.,0.,0,MOTE]],
 "warehouse":[[Vector3(-.64,.85,.86),Vector3(2.1,.99,.23),.38,0.,0.,0,MOTE],[Vector3(.38,.82,.91),Vector3(2.1,.99,
  .23),.38,0.,0.,0,MOTE]],
 "house":[[Vector3(.72,2.94,.39),SMOKE,0.,.1,1.5,18,FUME]],
 "saw":[[Vector3(.54,2.14,-.45),SMOKE,0.,.16,1.75,23,FUME]],
 "saw2":[[Vector3(.54,2.68,-.45),SMOKE,0.,.16,1.75,23,FUME]],
 "saw3":[[Vector3(.54,2.68,-.45),SMOKE,0.,.16,1.75,23,FUME],[Vector3(-.32,2.94,-.71),SMOKE,0.,.13,1.55,16,FUME]],
 "shop":[[Vector3(-.51,.744,1.04),GLASS,.31,0.,0.,0,MOTE],[Vector3(-.37,.74,1.09),VIOLET,.28,0.,0.,0,MOTE]],
 "dock":[[Vector3(-.8806,1.7242,.6098),FLAME,.5476,.0666,.2072,5,MOTE]],
}
const CHIPS=[Vector3(-.08,.49,.44),Vector3(.68,.36,.1),0.,.48,.32,14,SPRAY]
# Bowls of fire the models carry, and their size.
const BOWLS={
 "gate":[Vector3(1.15,1.11,.49),.24],"cc":[Vector3(.6286,.757,2.257),.314],
 "mercenaryCamp":[Vector3(.54,.42,2.),.23],"barracks":[Vector3(.63,.7,1.61),.28],
}
const EARTH=Vector3(.3,.25,.19)
const STONE=Vector3(.2,.19,.18)
var world
var works
var motes:MultiMeshInstance3D
var sparks:MultiMeshInstance3D
# Rows for the painter of fires: bowls, and houses close to falling.
var fires:=PackedFloat32Array()
var dust:MultiMeshInstance3D
var haze:=ShaderMaterial.new()
var puffs:=[]
var embers:=[]
var stale:=true
var state:=0
var random:=RandomNumberGenerator.new()

func swarm(limit:int)->MultiMeshInstance3D:
 var m:=Batches.instances(true)
 var ink:=ShaderMaterial.new()
 ink.shader=MOTES
 var quad:=QuadMesh.new()
 quad.material=ink
 m.mesh=quad
 var node:=Batches.particles(m,limit)
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(node)
 return node

func prepare(view,town)->void:
 world=view
 works=town
 motes=swarm(CAPACITY)
 sparks=swarm(260)
 haze.shader=preload("res://dust.gdshader")
 dust=world.batch(QuadMesh.new(),haze,false)
 dust.multimesh.instance_count=240
 dust.multimesh.visible_instance_count=0

func clear()->void:
 puffs.clear()
 embers.clear()
 stale=true

# Sources stand still, so their list is written only when a building is finished, falls, grows or stops its work.
func gather()->void:
 var now:=0
 for rec in works.sites.values():
  if rec.done:now=hash([now,rec.b.id,rec.key,rec.b.trees>0,rec.b.hp<rec.b.max*.3])
 if now==state and not stale:return
 state=now
 stale=false
 var data:=PackedFloat32Array()
 var burning:=PackedFloat32Array()
 for rec in works.sites.values():
  if not rec.done:continue
  bowls(burning,rec)
  var base:String=rec.key
  if not SOURCES.has(base):base=base.rstrip("123")
  if not SOURCES.has(base) or base.begins_with("saw") and rec.b.trees==0:continue
  rec.lens=[]
  var lift:float=.65*rec.tier if base=="tower" else 0.
  for f in SOURCES[base]:source(data,rec,f,lift)
  if base.begins_with("saw"):source(data,rec,CHIPS,0.)
 var n:=mini(data.size()/20,CAPACITY)
 data.resize(CAPACITY*20)
 motes.multimesh.buffer=data
 motes.multimesh.visible_instance_count=n
 motes.visible=n>0
 fires=burning
 for rec in works.sites.values():
  if rec.has("top_part") and rec.done:follow(rec)

func spot(rec:Dictionary,p:Vector3)->Vector3:
 return rec.node.position+rec.node.basis*p

func source(data:PackedFloat32Array,rec:Dictionary,f:Array,lift:float)->void:
 var at:=spot(rec,f[0]+Vector3.UP*lift)
 if rec.has("top_part") and f[0].y>1.3:rec.lens=[data.size()/20,f[0]]
 var kind:int=f[6]
 if f[2]>0.:
  var mode:int=7 if kind==TETHER and f[5]==0 else HALO
  data.append_array([f[2],0.,0.,at.x,0.,f[2],0.,at.y,0.,0.,f[2],at.z,f[1].x,f[1].y,f[1].z,0.,0.,0.,0.,mode])
 var size:float=.65 if kind==FUME else (.027 if kind==SPRAY else .063)
 for i in range(1,f[5]+1):
  var seed:=fposmod(i*.618034,1.)
  var s:=size*(1.+seed)
  data.append_array([s,0.,0.,at.x,0.,s,0.,at.y,0.,0.,s,at.z,f[1].x,f[1].y,f[1].z,seed,f[3]*sqrt(fposmod(i*.754878,
   1.)),f[4],i*2.113,kind])

# The great lens of a ballista turns with its bow.
func follow(rec:Dictionary)->void:
 if rec.lens.is_empty():return
 var p:Vector3=rec.node.position+Vector3.UP*rec.top_part.position.y+Basis(Vector3.UP,rec.yaw)*rec.lens[1]
 motes.multimesh.set_instance_transform(rec.lens[0],Transform3D(Basis.from_scale(Vector3.ONE*.87),p))

func bowls(rows:PackedFloat32Array,rec:Dictionary)->void:
 var key:String=rec.key.rstrip("123")
 if BOWLS.has(key):
  for side in [-1.,1.]:
   var m:Array=BOWLS[key]
   tongue(rows,spot(rec,m[0]*Vector3(side,1.,1.)),m[1])
 if rec.b.hp<rec.b.max*.3 and not rec.k in Ids.walls:
  var w:float=world.rules.buildings[rec.k].width
  var spots:=Surface.points(world.works.forms,rec.pieces[0].part)
  for i in mini(spots.size(),2+int(w)):
   var q:Array=spots[(i*2+int(rec.b.id))%spots.size()]
   var size:=(.3+.07*w)*(.8+.45*fposmod(i*.618+rec.b.x,1.))
   var way:Vector3=rec.node.basis*q[1]
   Hearth.put(rows,Hearth.WALL,spot(rec,q[0]),size*.6,size*1.9,1.,1.,-9.,fposmod(rec.b.x*3.7+rec.b.z+i*5.3,97.),
    way.normalized())

# The coals in the cup of a loaded siege engine burn, and go where the arm carries them.
const COALS=Vector3(.05,1.27,-1.05)
func loads(rows:PackedFloat32Array)->void:
 for rec in works.sites.values():
  if not rec.has("load") or not rec.done or not rec.load.visible:continue
  tongue(rows,rec.load.global_transform*COALS,.46,rec.node.position)

# `root` gives the flame its own shape. One that is carried keeps it by naming a place that stays.
func tongue(rows:PackedFloat32Array,p:Vector3,size:float,root:=p)->void:
 Hearth.put(rows,Hearth.BOWL,p-Vector3.UP*.03,size*.5,size*1.75,1.,1.,-9.,fposmod(root.x*3.7+root.z*1.9,97.))

func puff(p:Vector3,speed:float,size:float,tone:=EARTH,rise:=.3,heavy:=0.)->void:
 if puffs.size()>=240:return
 var a:=random.randf()*TAU
 var v:=speed*(.4+random.randf()*.8)
 puffs.append([p,Vector3(cos(a)*v,(rise+random.randf()*.5)*(1. if heavy==0. else speed),sin(a)*v),
  size*(.6+random.randf()*.7),0.,.7+random.randf()*.7,tone*(.8+random.randf()*.4),heavy])

func spark(p:Vector3,speed:float,light:=Vector3(3.1,1.4,.34))->void:
 if embers.size()>=260:return
 var a:=random.randf()*TAU
 var v:=speed*(.35+random.randf()*.65)
 embers.append([p,Vector3(cos(a)*v,(.5+random.randf())*speed*.7,sin(a)*v),.045+random.randf()*.05,0.,
  .3+random.randf()*.45,light])

# The tongue of a barrel: a hot star for two pictures of the eye.
func flash(p:Vector3)->void:
 if embers.size()<260:embers.append([p,Vector3.UP*.3,.55,0.,.11,Vector3(2.2,1.2,.45)])

func around(b:Dictionary,share:=1.)->Vector3:
 var d:Dictionary=world.rules.buildings[b.k]
 var turned:bool=b.vertical
 var w:float=d.depth if turned else d.width
 var h:float=d.width if turned else d.depth
 var q:=Vector2(b.x+(random.randf()-.5)*w*share,b.z+(random.randf()-.5)*h*share)
 return Vector3(q.x,world.elevation(q)+.12,q.y)

func laid(b:Dictionary)->void:
 for i in 3 if b.k in Ids.walls else 14:puff(around(b),1.2,.5 if b.k in Ids.walls else .9)

func stood(rec:Dictionary)->void:
 var small:bool=rec.k in Ids.walls
 for i in 2 if small else 10:puff(around(rec.b,1.15),.9,.45 if small else .8)

func improved(b:Dictionary,top:float)->void:
 for i in 16:puff(around(b,1.1),1.4,.9)
 for i in 24:spark(around(b,.7)+Vector3.UP*top*(.3+.6*random.randf()),3.4)

func struck(b:Dictionary,loss:float,top:float)->void:
 if random.randf()<.35:
  for i in 2:puff(around(b),1.,.5)
 if loss>=40.:
  for i in 3:puff(around(b,.8)+Vector3.UP*top*.4*random.randf(),2.2,.13,STONE,1.,9.)

# A building that vanishes under fire falls. One the player takes down only leaves its dust.
func gone(rec:Dictionary)->void:
 var b:Dictionary=rec.b
 if not b.own and not b.ally and not b.fresh:return
 var broken:bool=b.fresh and b.hp<b.max*.5
 if not broken:
  for i in 3 if rec.k in Ids.walls else 9:puff(around(b),1.1,.7)
  return
 var big:bool=rec.pieces[0].part.top>1.5 and world.rules.buildings[b.k].width>=3
 for i in 40 if big else 10:puff(around(b)+Vector3.UP*rec.top*.4*random.randf(),3. if big else 1.8,1.6 if big else .8,
  EARTH,.7)
 for i in 22 if big else 6:puff(around(b,.7)+Vector3.UP*rec.top*.5*random.randf(),5. if big else 3.,
  .22 if big else .12,STONE,1.,9.)
 for i in 14 if big else 8:spark(around(b,.8)+Vector3.UP*random.randf()*rec.top*.4,2.4)

func labour(dt:float)->void:
 for rec in works.sites.values():
  var b:Dictionary=rec.b
  var small:bool=rec.k in Ids.walls
  if not rec.done:
   var rim:Vector3=Vector3.UP*rec.shown*rec.top
   if random.randf()<dt*(1.5 if small else 6.):puff(around(b),.6,.6)
   if random.randf()<dt*(1. if small else 7.):spark(around(b,.85)+rim,1.1,Vector3(.25,2.4,.5))
  elif b.repair and b.hp<b.max and random.randf()<dt*(1.5 if small else 5.):
   for i in 3:spark(around(b,.8)+Vector3.UP*rec.top*(.3+.5*random.randf()),2.5)

func animate(t:float,dt:float)->void:
 haze.set_shader_parameter("clock",t)
 var step:=0. if world.current.get("paused",false) else minf(dt,.05)
 labour(step)
 var rows:=PackedFloat32Array()
 for i in range(puffs.size()-1,-1,-1):
  var p:Array=puffs[i]
  p[3]+=step
  if p[3]>=p[4]:
   puffs.remove_at(i)
   continue
  var age:float=p[3]/p[4]
  p[0]+=p[1]*step
  if p[6]>0.:p[1].y-=p[6]*step
  else:p[1]*=exp(-step*2.2)
  var s:float=p[2]*(1.+age*(1.3 if p[6]==0. else 0.))
  var cover:=(1.-age)*smoothstep(0.,.12,age)*.55 if p[6]==0. else 1.-smoothstep(.8,1.,age)
  rows.append_array([s,0.,0.,p[0].x,0.,s,0.,p[0].y,0.,0.,1.,p[0].z,p[5].x,p[5].y,p[5].z,cover])
 fill(dust,rows,16,240)
 var lit:=PackedFloat32Array()
 for i in range(embers.size()-1,-1,-1):
  var p:Array=embers[i]
  p[3]+=step
  if p[3]>=p[4]:
   embers.remove_at(i)
   continue
  p[0]+=p[1]*step
  p[1].y-=6.*step
  var glow:Vector3=p[5]*(1.-p[3]/p[4])*6.
  lit.append_array([p[2],0.,0.,p[0].x,0.,p[2],0.,p[0].y,0.,0.,p[2],p[0].z,glow.x,glow.y,glow.z,0.,0.,0.,0.,HALO])
 fill(sparks,lit,20,260)

func fill(node:MultiMeshInstance3D,rows:PackedFloat32Array,stride:int,limit:int)->void:
 var n:=rows.size()/stride
 node.visible=n>0
 if not n:return
 rows.resize(limit*stride)
 node.multimesh.buffer=rows
 node.multimesh.visible_instance_count=n
