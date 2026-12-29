# Read baked attachment poses and place the shared mantle layers.
extends Node3D

const Hearth=preload("res://fire/hearth.gd")
const Prefs=preload("res://ui/prefs.gd")
const UP=Vector3.UP
## Seconds of the rite before the form breaks out, and how long it takes to stand (src/hero/vow.rs).
const BLOW=.8
const RISE=.7
const HUE=[Vector3(1.5,.86,.3),Vector3(2.,.46,.05),Vector3(1.8,.05,.05),Vector3(.12,.72,1.8)]
const KEYS=[["ranger","ranger-bow"],["iron-guard","iron-hammer","iron-shield"],["blademaster","blade-sword"],
 ["frost-knight","frost-sword"]]
## The swords behind the blademaster: how far they fan out, how far off they hang, how long they are.
const FAN=[[.34,.3,1.05],[.78,.36,.95],[1.24,.42,.82]]
## The light of gear at each tier of the smith: a weapon gleams from the first, armour and helmet from the second.
const TIER=[0.,.26,.68,1.]
const TIER_SUIT=[0.,0.,.68,1.]
## Between the eyes, metres from the head joint.
const EYES=[Vector3(0.,.082,.16),Vector3(0.,.141,.193),Vector3(0.,.094,.122),Vector3(0.,.102,.17)]
enum {FLAME,WING,SHARD,VEIL,GHOST,VEIL_ARM,GHOST_ARM,VEIL_BLOOD,GHOST_BLOOD,ARC,PLUME,HEAT,LINK,SPIKE,BEAD}
## The knight's armour goes violet, his sword stays ice.
const VIOLET=Vector3(.4,.17,1.5)
const DYE=Color(.74,.56,1.42,.72)
## The guardian: how much greater than the knight, how far behind him.
const GREAT=2.05
const BEHIND=-1.02
## From the tip of a raven wing to its wrist, in metres.
const SPAN=1.55
## Links in one of his chains.
const LINKS=30
var world
var tracks:=[]
var layers:=[]
var inks:Array[ShaderMaterial]=[]
var bodies:=[[],[],[],[]]
var rows:=[]
var shown:=false
var gleams:=[]
var known:=-1
var spin
## Where awakened watchers stand.
static var ravens:=PackedVector2Array()
## How far each watcher has laid his wings back, so that they glide from one stance to the next.
var laid:=PackedFloat32Array()
## Where the bone of a wing leaves the back: to the side, down from the chest, behind it.
const HINGE=Vector3(.07,-.02,-.14)

func prepare(host,fibre:Texture2D)->void:
 world=host
 for one in JSON.parse_string(FileAccess.get_file_as_string("res://hero/form/mantle.json")):
  var t:={"ends":[at(one.ends[0]),at(one.ends[1])]}
  for key in ["chest","head","arm"]:t[key]=one[key].map(func(v):return Transform3D(Basis(Quaternion(v[3],v[4],v[5], \
   v[6]).normalized()),at(v)))
  tracks.append(t)
 var rock:=SphereMesh.new()
 rock.radius=1.
 rock.height=2.
 rock.radial_segments=9
 rock.rings=5
 add(Hearth.strips(16,7),preload("res://hero/form/flame.gdshader"),3,Hearth.weave())
 var raven:=add(world.mesh_for("ravenWing"),preload("res://hero/form/wing.gdshader"),0,fibre)
 raven.set_shader_parameter("paint",world.picture("ravenWing"))
 raven.set_shader_parameter("bump",world.picture("ravenWing-normal"))
 layers[-1].cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON
 add(rock,preload("res://hero/form/shard.gdshader"),0,fibre)
 for key in ["frost-knight","frost-sword","blade-sword"]:
  var baked:ShaderMaterial=world.material_for(key,false,Vector3.ONE)
  var mesh:Mesh=world.mesh_for(key)
  for i in 2:
   var m:=add(mesh,preload("res://hero/form/ghost.gdshader") if i else preload("res://hero/form/depth.gdshader"),i+1,
    fibre)
   for name_of in ["poses","paint","rows","width"]:m.set_shader_parameter(name_of,baked.get_shader_parameter(name_of))
 add(Hearth.strips(7,33),preload("res://hero/form/arc.gdshader"),4,fibre)
 add(leaves(9),preload("res://hero/form/plume.gdshader"),4,fibre)
 add(QuadMesh.new(),preload("res://hero/form/heat.gdshader"),-2,fibre)
 var ring:=TorusMesh.new()
 ring.inner_radius=.62
 ring.outer_radius=1.
 ring.rings=14
 ring.ring_segments=7
 var spike:=CylinderMesh.new()
 spike.top_radius=0.
 spike.bottom_radius=1.
 spike.height=1.
 spike.radial_segments=5
 spike.rings=1
 var bead:=SphereMesh.new()
 bead.radial_segments=4
 bead.rings=1
 for mesh:Mesh in [ring,spike,bead]:add(mesh,preload("res://hero/form/frost.gdshader"),4,fibre)

static func leaves(n:int)->ArrayMesh:
 return preload("res://hero/pool.gd").new().parts(n)

static func at(v:Array)->Vector3:return Vector3(v[0],v[1],v[2])

func add(mesh:Mesh,shader:Shader,order:int,fibre:Texture2D)->ShaderMaterial:
 var m:=ShaderMaterial.new()
 m.shader=shader
 m.render_priority=order
 m.set_shader_parameter("fibre",fibre)
 inks.append(m)
 layers.append(world.batch(mesh,m,false))
 return m

func put(layer:int,t:Transform3D,a:float,b:float,c:float,d:float)->void:
 var x:=t.basis.x
 var y:=t.basis.y
 var z:=t.basis.z
 var o:=t.origin
 rows[layer].append_array([x.x,y.x,z.x,o.x,x.y,y.y,z.y,o.y,x.z,y.z,z.z,o.z,a,b,c,d])

func find(k:int,p:Vector2)->PackedFloat32Array:return row_at(world,k,p)

## The row of the body of kind k that stands at p.
static func row_at(host,k:int,p:Vector2)->PackedFloat32Array:
 if not host.sim.active_batches().has(k):return PackedFloat32Array()
 var all:PackedFloat32Array=host.sim.batch(k)
 for i in range(0,all.size(),16):
  if p.distance_squared_to(Vector2(all[i+3],all[i+11]))<.05:return all.slice(i,i+16)
 return PackedFloat32Array()

## The materials of the bodies and weapons of hero j, each with its place in KEYS.
func worn(j:int)->Array:
 if known!=world.squads.size():
  known=world.squads.size()
  bodies=[[],[],[],[]]
 if bodies[j].is_empty():
  for id in world.squads:
   var part:int=KEYS[j].find(str(id).get_slice("|",1).trim_suffix("-mass").trim_suffix("-horizon"))
   if part>=0:
    var m:ShaderMaterial=world.squads[id].material_override
    var armour:=str(id).contains("frost-knight")
    bodies[j].append([m,part])
    m.set_shader_parameter("visor",(tracks[j].head[60]*Transform3D(Basis(),EYES[j])).affine_inverse())
    m.set_shader_parameter("risen_hue",VIOLET if armour else HUE[j])
    m.set_shader_parameter("risen_dye",DYE if armour else Color(0.,0.,0.,0.))
 return bodies[j]

## Tells the shader of the living bodies which of them are awake.
func glow(j:int,marks:Array)->void:
 var four:=PackedVector4Array()
 for i in 4:four.append(marks[i] if i<marks.size() else Vector4.ZERO)
 for one in worn(j):
  var m:ShaderMaterial=one[0]
  m.set_shader_parameter("rises",not marks.is_empty())
  if not marks.is_empty():m.set_shader_parameter("risen",four)

## Lights weapon, armour and helmet as far as the smith has brought each of them.
func gleam(list:Array)->void:
 if list==gleams and known==world.squads.size():return
 gleams=list
 for j in 4:
  var lights:=[PackedVector4Array(),PackedVector4Array(),PackedVector4Array()]
  var most:=0
  for one in list:
   if one[0]!=j or lights[0].size()>3:continue
   var suit:float=TIER_SUIT[one[3][1]]
   most=maxi(most,one[3][1])
   lights[0].append(Vector4(one[1],one[2],suit,TIER_SUIT[one[3][2]]))
   lights[1].append(Vector4(one[1],one[2],TIER[one[3][0]],0.))
   lights[2].append(Vector4(one[1],one[2],suit*.4,0.))
  for one in worn(j):
   var four:PackedVector4Array=lights[one[1]].duplicate()
   while four.size()<4:four.append(Vector4.ZERO)
   one[0].set_shader_parameter("gleams",not lights[0].is_empty())
   one[0].set_shader_parameter("forged",four)
   one[0].set_shader_parameter("blade",one[1]>0)
   # The knight's armour turns violet with its last tier only.
   one[0].set_shader_parameter("gleam_hue",VIOLET if j==3 and one[1]==0 and most==3 else HUE[j])

## The same reading of a row as in actor.gdshader: where the body stands between two steps,
## and its chest, head and weapon.
func stand(j:int,row:PackedFloat32Array,back:float)->Dictionary:
 var size:float=row[5]
 var pace:=floorf(row[15]/512.)
 if pace>=64.:pace=64.-pace
 var first:=floorf(row[12]/20.)*20.
 var key:float=row[12]-pace*.0625*back
 var turns:bool=j==2 and first==100.
 if key<first:key=key+19. if first==0. or first==60. or turns else first
 var yaw:=atan2(row[2],row[0])-row[1]*1e3*back
 if turns and spin!=null:yaw=spin.own if spin.place.distance_to(Vector2(row[3],row[11]))<.6 else spin.clock
 var o:=Vector3(row[3]+row[13]*back,row[7],row[11]+row[14]*back)
 var place:=Transform3D(Basis(UP,yaw).scaled_local(Vector3.ONE*size),o)
 var note:=int(roundf(row[6]*1e7))
 var fade:=note&7
 var left:=0.
 if fade>0 and fade<7:
  var f:Vector2=[Vector2.ZERO,Vector2(3.,3.),Vector2(0.,3.),Vector2(4.5,1.5),Vector2(3.,1.5),Vector2(1.5,1.5),
   Vector2(0.,1.5)][fade]
  left=(f.x+f.y*back)/6.
 var out:={"place":place,"key":key,"yaw":yaw,"size":size,"way":-Vector3(row[13],0.,row[14])*20.}
 for name_of in ["chest","head","arm"]:
  var t:=sample(tracks[j][name_of],key)
  if left>0.:t=t.interpolate_with(sample(tracks[j][name_of],float(note>>4)*.125),left)
  out[name_of]=place*t
 out.ends=tracks[j].ends.map(func(e):return out.arm*e)
 return out

static func sample(track:Array,key:float)->Transform3D:
 var i:=clampi(int(key),0,track.size()-1)
 return track[i].interpolate_with(track[mini(i+1,track.size()-1)],key-i) if key-i>.001 else track[i]

func fire(p:Vector3,line:Vector3,up:Vector3,b:Dictionary,kind:int,k:float,seed:int,wide:=.13)->void:
 put(FLAME,Transform3D(Basis(line,up,-b.way*.06*up.length()),p),kind,k,seed,wide)

func shards(b:Dictionary,now:float,k:float,kind:int,n:int,far:float)->void:
 for i in n:
  var u:=fposmod(i*.618,1.)
  var v:=fposmod(i*.367+.2,1.)
  var turn:=TAU*(i+.4*v)/n+now*(.1+.07*u)
  var o:Vector3=b.place.origin+Vector3(sin(turn),0.,cos(turn))*far*(.62+.5*v)
  o.y=world.elevation(Vector2(o.x,o.z))+(.18+.75*u*u+.06*sin(now*1.3+i*2.1))*k
  var size:=(.13+.2*v*v)*k
  put(SHARD,Transform3D(Basis(Vector3(u-.5,.7,v-.5).normalized(),now*(.25+.3*u)+i).scaled_local(Vector3(size,
   size*(.7+.5*u),size)),o),i*1.7,.8*k,kind,0.)

## Wings flung open for 破晓 and beaten down at the release `t`=0: how far they are open, where the stroke stands.
static func fling(t:float)->Vector2:
 var open:=smoothstep(-.34,-.12,t)*(1.-smoothstep(.42,.95,t))
 return Vector2(open,lerpf(2.6,-2.4,smoothstep(-.08,.17,t))*open)
