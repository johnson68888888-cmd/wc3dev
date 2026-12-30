# What blows leave behind: drops, chips and sparks, pools on the ground, the thread of a sniper's round, healing light.
# Rings of fixed size, so a siege costs no more than a skirmish. The shaders run on battle time and stand still with it.
extends Node3D
const Batches=preload("res://world/batches.gd")
const SPATTER=preload("res://world/spatter.gdshader")
const STAIN=preload("res://world/stain.gdshader")
const RAY=preload("res://world/ray.gdshader")
const BLOWS=420
const POOLS=900
const RAYS=48
const ROT=Color(.05,.03,.012)
const GORE=Color(.17,.012,.01)
const CHIP=Color(.9,.62,.3)
const PRINTS=400
const HORDE=["walker-a","walker-b","runner","fatty","plague-king","ghoul","spitter","elite","champion","bloat","ram",
 "breaker","S02","S04","calamity-bonebearer"]
# Bodies of stone, wood and metal do not bleed. By the model, so that a hired one is what the wild one is.
const HARD=["visitor-U0","visitor-J2","visitor-J3","arc-U05","arc-E03R","stone-warden","tomb-oak","caldera",
 "crown-stag","colossus","iron-stag-beetle","coffin","sky-sentry","sky-marksman","sentinel"]
var world
var drops:MultiMesh
var pools:MultiMesh
var rays:MultiMesh
var prints:MultiMesh
var seen:=-1
var inks:=[]
var next:=[0,0,0,0]
var flesh:=PackedByteArray()
var offsets:=PackedVector2Array()
var fresh:=true
var clock:=0.

func burst()->ArrayMesh:
 var st:=SurfaceTool.new()
 st.begin(Mesh.PRIMITIVE_TRIANGLES)
 for i in 14:
  for c in [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,-.5],[.5,.5],[-.5,.5]]:
   st.set_uv(Vector2(c[0]+.5,.5-c[1]))
   st.set_uv2(Vector2(i,0.))
   st.add_vertex(Vector3(c[0],c[1],0.))
 return st.commit()

func ring(mesh:Mesh,shader:Shader,limit:int,order:int)->MultiMesh:
 var ink:=ShaderMaterial.new()
 ink.shader=shader
 ink.render_priority=order
 inks.append(ink)
 var m:=Batches.instances(true)
 m.mesh=mesh
 var node:=Batches.particles(m,limit)
 node.material_override=ink
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(node)
 return m

func prepare(host)->void:
 world=host
 drops=ring(burst(),SPATTER,BLOWS,1)
 var sheet:=PlaneMesh.new()
 sheet.size=Vector2.ONE
 sheet.subdivide_width=3
 sheet.subdivide_depth=3
 pools=ring(sheet,STAIN,POOLS,-1)
 inks[1].set_shader_parameter("terrain",world.visual.height_field)
 rays=ring(QuadMesh.new(),RAY,RAYS,1)
 prints=ring(sheet,STAIN,PRINTS,-2)
 inks[3].set_shader_parameter("terrain",world.visual.height_field)
 sort_bodies()

# 0 rots, 1 bleeds, 2 is stone or steel, 3 is a calamity.
func sort_bodies()->void:
 flesh.clear()
 offsets.clear()
 for d in world.rules.units:
  var key:String=d.get("model",d.key).trim_prefix("core:")
  var own:String=d.uid.trim_prefix("core:")
  var lies:Array=world.meshes.get(key,{}).get("lies",[0.,0.])
  offsets.append(Vector2(lies[0],lies[1]))
  var kind:=1
  if own in HORDE or own.begins_with("horde-"):kind=0
  elif d.hp>25000.:kind=3
  else:
   for part in HARD:
    if key.contains(part):kind=2
  flesh.append(kind)

func clear()->void:
 world.visual.rites.blessing.count=0
 next=[0,0,0,0]
 seen=-1
 for m in [drops,pools,rays,prints]:m.visible_instance_count=0

func write(slot:int,m:MultiMesh,at:Transform3D,tint:Color,custom:Color)->void:
 var i:int=next[slot]%m.instance_count
 next[slot]+=1
 if m.visible_instance_count<mini(next[slot],m.instance_count):m.visible_instance_count=mini(next[slot],
  m.instance_count)
 m.set_instance_transform(i,at)
 m.set_instance_color(i,tint)
 m.set_instance_custom_data(i,custom)

func spatter(p:Vector3,kind:int,tint:Color,force:float,high:float)->void:
 write(0,drops,Transform3D(Basis(),p),Color(tint.r,tint.g,tint.b,force),Color(clock,kind,randf(),high))

func pool(q:Vector2,size:float,tint:Color,strength:float,soot:=false)->void:
 var turn:=Basis(Vector3.UP,randf()*TAU).scaled(Vector3(size,1.,size*(.8+randf()*.4)))
 write(1,pools,Transform3D(turn,Vector3(q.x,world.elevation(q),q.y)),Color(tint.r,tint.g,tint.b,strength),
  Color(clock,randf(),1. if soot else 0.,0.))

func near(q:Vector2)->bool:
 return q.distance_squared_to(world.focus)<pow(world.zoom*1.5+12.,2.)

func strike(rows:Array)->void:
 fresh=true
 clock=world.current.get("step",0)*.05
 for s in rows:
  var q:=Vector2(s[1],s[2])
  if not near(q) and (s[0]!=1 or not near(Vector2(s[3],s[4]))):continue
  var ground:float=world.elevation(q)
  match int(s[0]):
   0:body(q,ground,s[3],int(s[4]))
   1:round_of(q,ground+s[5],Vector2(s[3],s[4]))
   2:spatter(Vector3(q.x,ground+.9,q.y),2,Color(.5,1.5,.45),1.,.9)
   3:blast(q,ground)
   4,5:world.visual.rites.blessing.receive(world,s,Vector3(q.x,ground,q.y))
 world.visual.rites.blessing.tips.clear()

func body(q:Vector2,ground:float,force:float,k:int)->void:
 var d:Dictionary=world.rules.units[k]
 var high:=minf(d.height,5.)*.55
 var at:=Vector3(q.x,ground+high,q.y)
 var kind:int=flesh[k]
 if kind>=2:
  # Splinters of a stone skin. The great calamities answer blows with their own effects.
  if force>0. and (kind==2 or randf()<.3):spatter(at,3,CHIP,force,high)
  if force>1.5:for i in 8:world.works.spirit.puff(Vector3(q.x,ground+.2,q.y),1.7,.8)
  return
 var tint:=ROT if kind==0 else GORE
 # A scratch in a crowd is drawn now and then, a death always.
 if force>0. or randf()<.55:spatter(at,0,tint,force,high)
 if force<1.5:return
 var great:bool=d.body>.6
 pool(resting(q,k),(2.6 if d.hp<2000. else 4.) if great else .95+randf()*.55,tint*.8 if kind==0 else tint*.42,
  .6 if kind==0 else .78)
 for i in 10 if great else 2:world.works.spirit.puff(Vector3(q.x,ground+.15,q.y),1.5 if great else .7,
  .8 if great else .45)
 if great:
  spatter(at,0,tint,2.,high)
  spatter(at+Vector3.UP*.4,0,tint,2.,high+.4)

func round_of(q:Vector2,high:float,to:Vector2)->void:
 var muzzle:=Vector3(q.x,high,q.y)
 var end:=Vector3(to.x,world.elevation(to)+1.,to.y)
 var way:=end-muzzle
 if way.length_squared()<1.:return
 write(2,rays,Transform3D(Basis(way,Vector3.UP,Vector3.BACK),muzzle),Color.WHITE,Color(clock,0.,0.,0.))
 spatter(muzzle,3,Color(1.,.62,.25),0.,1.35)
 world.works.spirit.flash(muzzle)

func blast(q:Vector2,ground:float)->void:
 var p:=Vector3(q.x,ground+.2,q.y)
 for i in 10:world.works.spirit.puff(p,2.5,.75)
 spatter(p+Vector3.UP*.3,3,Color(1.,.5,.16),2.,.5)
 pool(q,2.3+randf()*.5,Color(.03,.024,.019),.42,true)

## Where the body of one that dies at `q` comes to lie.
func resting(q:Vector2,k:int)->Vector2:
 var offset:=offsets[k]
 if offset==Vector2.ZERO:return q
 if fresh:
  world.sim.start_falls(flesh.size())
  fresh=false
 var axes:Vector4=world.sim.facing_at(k,q)
 return q+Vector2(axes.x*offset.x+axes.y*offset.y,axes.z*offset.x+axes.w*offset.y)

# Snow and wet earth keep a footprint, dry earth gives a breath of dust.
func strides()->void:
 var ground:String=world.scape.surface(Vector3(world.focus.x,0.,world.focus.y))
 var marked:=ground=="snow" or ground=="wet"
 var rows:PackedFloat32Array=world.sim.treads(world.rules.units.size(),world.focus,45.,12 if marked else 6)
 for i in range(0,rows.size(),5):
  var d:Dictionary=world.rules.units[int(rows[i])]
  if d.hp>50000.:continue
  var q:=Vector2(rows[i+1],rows[i+2])
  var big:float=clampf(d.body/.3,1.,4.)
  if marked:
   var turn:=Basis(Vector3.UP,rows[i+3])
   var off:=turn*Vector3(rows[i+4]*.14*big,0.,0.)
   var at:=q+Vector2(off.x,off.z)
   var deep:=Color(.16,.2,.27,.5) if ground=="snow" else Color(.035,.028,.02,.55)
   write(3,prints,Transform3D(turn.scaled(Vector3.ONE*big)*Basis.from_scale(Vector3(.19,1.,.36)),Vector3(at.x,
    world.elevation(at),at.y)),deep,Color(clock,0.,2.,0.))
  else:world.works.spirit.puff(Vector3(q.x,world.elevation(q)+.08,q.y),.6,.35*big)

func animate(t:float)->void:
 clock=t
 if world.current.step!=seen:
  seen=world.current.step
  strides()
 for ink in inks:ink.set_shader_parameter("clock",t)
