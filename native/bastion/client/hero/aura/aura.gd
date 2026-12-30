# The standing aura of every hero on the field: what it does to the ground, what rises from it and the light it throws.
# It is there from the first day, faint, and full once its skill is learned.
extends Node3D
const Hearth=preload("res://fire/hearth.gd")
## Metres round the hero, and how high its fires stand.
const REACH=[1.9,1.85,1.9,2.05]
const HIGH=[1.55,.62,.85,.95]
const LIGHT=[Color("#ffd58a"),Color("#ff8a35"),Color("#ff5a2a"),Color("#ff2f2f")]
const GLOW=[.75,.95,.8,.85]
## The row of a hero's five skills that is an aura.
const SKILL=[2,2,3,3]
const FAINT=.42
## How high the air is moved, metres.
const TALL=[3.4,2.1,2.3,1.5]
## Soldiers that carry the light of an aura they stand in, and how many are shown.
const SQUAD=["ranger-unit","guardsman","sniper","firebearer","mortar","priest","ghoul"]
const MOST=48
var form:=preload("res://hero/form/form.gd").new()
var world
var layers:=[]
var inks:Array[ShaderMaterial]=[]
var lamps:Array[OmniLight3D]=[]
# For each hero kind: where each of them was drawn, its way, its strength and how long it has stood.
var seen:=[[],[],[],[]]

func prepare(host,fibre:Texture2D,terrain:Texture2D)->void:
 world=host
 var plane:=PlaneMesh.new()
 plane.size=Vector2(2.,2.)
 plane.subdivide_width=20
 plane.subdivide_depth=20
 var rows:=[[plane,preload("res://hero/aura/floor.gdshader"),-5],[Hearth.strips(64,6),
  preload("res://hero/aura/tongues.gdshader"),2],[specks(64),preload("res://hero/aura/motes.gdshader"),3],
  [specks(7),preload("res://hero/aura/motes.gdshader"),3]]
 for i in 4:
  var m:=ShaderMaterial.new()
  m.shader=rows[i][1]
  m.render_priority=rows[i][2]
  m.set_shader_parameter("fibre",Hearth.weave() if i==1 else fibre)
  m.set_shader_parameter("terrain",terrain)
  inks.append(m)
  layers.append(world.batch(rows[i][0],m,false))
  await host.breathe()
 var box:=BoxMesh.new()
 box.size=Vector3(2.,1.05,2.)
 var air:=ShaderMaterial.new()
 air.shader=preload("res://hero/aura/volume.gdshader")
 air.render_priority=1
 air.set_shader_parameter("fibre",fibre)
 inks.append(air)
 layers.append(world.batch(shifted(box),air,false))
 add_child(form)
 await host.breathe()
 form.prepare(host,fibre)
 await host.breathe()
 for i in 4:
  var l:=OmniLight3D.new()
  l.omni_attenuation=1.3
  l.light_specular=.4
  l.hide()
  add_child(l)
  lamps.append(l)

static func specks(n:int)->ArrayMesh:
 return preload("res://hero/pool.gd").parts(n)

## A box that stands on its foot.
static func shifted(box:BoxMesh)->ArrayMesh:
 var data:=box.get_mesh_arrays()
 var at:PackedVector3Array=data[Mesh.ARRAY_VERTEX]
 for i in at.size():at[i].y+=.475
 data[Mesh.ARRAY_VERTEX]=at
 return preload("res://world/batches.gd").triangles(data)

func present(state:Dictionary,back:float)->void:
 var risen:=form.present(state,back)
 var clouds:PackedFloat32Array=[]
 var h=state.leader
 var dt:=clampf(get_process_delta_time(),0.,.1)
 var now:float=(state.step-back)*.05
 var rows:PackedFloat32Array=[]
 var lit:=0
 var blessed:PackedFloat32Array=[]
 for j in 4:
  var k:int=world.Ids.heroes[j]
  var own:bool=h!=null and h.id>0 and int(h.k)==k
  var here:=aura_sources(j,k,h,back,own)
  var kept:=[]
  for one in here:
   var p:Vector2=one[0]
   var was=null
   for old in seen[j]:
    if old[0].distance_squared_to(p)<9.:
     was=old
     break
   var way:=Vector2.ZERO
   var k_now:=0.
   var calm:=1.
   if was!=null:
    seen[j].erase(was)
    # The others are only known at whole steps.
    if not one[2]:p=was[0].lerp(p,1.-exp(-dt*14.))
    way=was[1].lerp((p-was[0])/dt if dt>.0001 else Vector2.ZERO,1.-exp(-dt*7.))
    k_now=was[2]
    calm=was[3]
   k_now=move_toward(k_now,one[1],dt*1.6)
   if one[1]<=0. and k_now<=0.:continue
   calm=move_toward(calm,1. if way.length()<.4 else 0.,dt*2.)
   kept.append([p,way,k_now,calm])
   if world.focus.distance_squared_to(p)>pow(world.zoom*1.25+12.,2.):continue
   var y:float=world.elevation(p)
   var up:=awakening(risen,j,p)
   var r:float=REACH[j]*(.75+.25*k_now)*(1.+.22*up)
   # The shafts of the watcher thin out before his dark wings.
   var wide:=r*1.18
   clouds.append_array([wide,0.,0.,p.x,0.,TALL[j]*(.55+.45*k_now)*(1.+.3*up),0.,y,0.,0.,wide,p.y,j,
    .3+.6*k_now+(.3 if j else -.45)*up,up,0.])
   rows.append_array([r,0.,0.,p.x,0.,HIGH[j]*(.6+.4*k_now),0.,y,0.,0.,r,p.y,j+(.45*up if j==3 else 0.),k_now,way.x,
    way.y])
   if own and here.size()>0 and kept.size()==1 and int(state.matchup)==0:bless(blessed,j,p,maxf(h.radius[SKILL[j]],
    0.),k_now)
   lit=aura_light(lit,p,y,j,up,k_now,now)
  seen[j]=kept
 show_auras(lit,now,clouds,rows,blessed)

func aura_sources(j:int,k:int,h,back:float,own:bool)->Array:
 var here:=[]
 var fallen:=[]
 if own:here.append([Vector2(h.x,h.z).lerp(Vector2(h.prev[0],h.prev[1]),back),1. if h.learned[SKILL[j]]>0 else FAINT,
  true])
 if world.sim.active_batches().has(k):
  var all:PackedFloat32Array=world.sim.batch(k)
  for i in range(0,mini(all.size(),16*8),16):
   var p:=Vector2(all[i+3],all[i+11])
   # The poses 40 to 59 are those of dying.
   if all[i+12]>=40. and all[i+12]<60.:
    fallen.append(p)
    here.append([p,0.,false])
    continue
   if not own or p.distance_squared_to(Vector2(h.x,h.z))>.05:here.append([p,1.,false])
 if own and fallen.any(func(p):return p.distance_squared_to(Vector2(h.x,h.z))<.05):here.remove_at(0)
 return here

func awakening(risen:Array,j:int,p:Vector2)->float:
 var up:=0.
 for one_up in risen:
  if one_up[0]==j and p.distance_squared_to(one_up[1])<.3:up=one_up[2]
 return up

func aura_light(lit:int,p:Vector2,y:float,j:int,up:float,k_now:float,now:float)->int:
 if lit<lamps.size():
  var l:=lamps[lit]
  l.position=Vector3(p.x,y+.7,p.y)
  l.light_color=LIGHT[j]
  l.omni_range=4.2+1.6*up
  if j==3:l.light_color=LIGHT[3].lerp(Color("#4fb4ff"),up)
  l.light_energy=GLOW[j]*(k_now+.9*up)*(1.+.12*sin(now*5.3+j)+.07*sin(now*11.7))
  # The glow of an awakened hero throws the shadows of his legs and of the stones that hang round him.
  l.shadow_enabled=up>.5
  l.show()
  lit+=1
 return lit

func show_auras(lit:int,now:float,clouds:PackedFloat32Array,rows:PackedFloat32Array,blessed:PackedFloat32Array)->void:
 for i in range(lit,lamps.size()):lamps[i].hide()
 for m in inks:m.set_shader_parameter("clock",now)
 world.upload(layers[4],clouds)
 for i in 4:
  var mine:=rows if i<3 else blessed
  if i==0:
   # The floor tells still from walking instead of the way.
   mine=rows.duplicate()
   var n:=0
   for list in seen:
    for one in list:
     if world.focus.distance_squared_to(one[0])>pow(world.zoom*1.25+12.,2.):continue
     mine[n*16+14]=one[1].length()
     mine[n*16+15]=one[3]
     n+=1
  world.upload(layers[i],mine)

## Specks of the hero's light at the feet of the soldiers his aura reaches.
func bless(out:PackedFloat32Array,j:int,p:Vector2,r:float,k:float)->void:
 if k<=FAINT or r<=0. or world.zoom>46.:return
 for key in SQUAD:
  var kind:int=world.Ids.unit(key)
  if not world.sim.active_batches().has(kind):continue
  var near:PackedFloat32Array=world.sim.nearby(kind,p,r,world.cam.position,Vector2(0.,1e5))
  for i in range(0,near.size(),16):
   if out.size()>=MOST*16:return
   out.append_array([.46,0.,0.,near[i+3],0.,1.15,0.,near[i+7],0.,0.,.46,near[i+11],j,k*.8,0.,0.])
