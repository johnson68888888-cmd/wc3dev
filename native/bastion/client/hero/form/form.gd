# 觉醒形态: what a hero wears for as long as his weapon is awake. Raven wings on the watcher, furnace fire on the iron
# guard, a fan of blood swords behind the blademaster, the guardian spirit over the frost knight. All of it hangs on the
# baked poses (mantle.json, tools/mantle.mjs), so it moves with the body.
extends Node3D
const Hearth=preload("res://fire/hearth.gd")
const UP=Vector3.UP
## Seconds of the rite before the form breaks out, and how long it takes to stand (src/hero/vow.rs).
const BLOW=.8
const RISE=.7
const HUE=[Vector3(1.5,.86,.3),Vector3(2.,.46,.05),Vector3(1.8,.05,.05),Vector3(.12,.72,1.8)]
const KEYS=[["ranger","ranger-bow"],["iron-guard","iron-hammer","iron-shield"],["blademaster","blade-sword"],["frost-knight","frost-sword"]]
## The swords behind the blademaster: how far they fan out, how far off they hang, how long they are.
const FAN=[[.34,.3,1.05],[.78,.36,.95],[1.24,.42,.82]]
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
  for key in ["chest","head","arm"]:t[key]=one[key].map(func(v):return Transform3D(Basis(Quaternion(v[3],v[4],v[5],v[6]).normalized()),at(v)))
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
   var m:=add(mesh,preload("res://hero/form/ghost.gdshader") if i else preload("res://hero/form/depth.gdshader"),i+1,fibre)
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

## How far each kind of hero at each place is awake: [place, strength], for the aura.
func present(state:Dictionary,back:float)->Array:
 var out:=[]
 var list:Array=state.get("risen",[])
 if list.is_empty() and not shown:return out
 shown=not list.is_empty()
 var now:float=(state.step-back)*.05
 rows=layers.map(func(_l):return PackedFloat32Array())
 var marks:=[[],[],[],[]]
 ravens.clear()
 for one in list:
  var j:int=one[0]
  var k:=1.
  if one[3]!=null:k=smoothstep(BLOW,BLOW+RISE,now-float(one[3])*.05)
  if k<=0.:continue
  var row:=find(world.Ids.heroes[j],Vector2(one[1],one[2]))
  if row.is_empty():continue
  marks[j].append(Vector4(row[3],row[11],k,now))
  var body:=stand(j,row,back)
  out.append([j,Vector2(body.place.origin.x,body.place.origin.z),k])
  if world.focus.distance_squared_to(out[-1][1])>pow(world.zoom*1.25+14.,2.):continue
  var foot:Vector3=body.place.origin
  if j>1:put(ARC,Transform3D(Basis(UP,body.yaw).scaled_local(Vector3(1.15,1.75,1.15)*body.size),foot),j,k,j*3.3,0.)
  if j==1 or j==2:put(HEAT,Transform3D(Basis.from_scale(Vector3(1.7,3.3,1.)),foot),k*[0.,1.,.7,0.][j],0.,0.,0.)
  match j:
   0:
    ravens.append(Vector2(foot.x,foot.z))
    watcher(body,now,k,dawning(state,back,foot))
   1:iron(body,now,k)
   2:blade(body,now,k)
   3:knight(body,now,k)
 if known!=world.squads.size():
  known=world.squads.size()
  bodies=[[],[],[],[]]
 for j in 4:glow(j,marks[j])
 for m in inks:m.set_shader_parameter("clock",now)
 for i in layers.size():world.upload(layers[i],rows[i])
 return out

func find(k:int,p:Vector2)->PackedFloat32Array:return row_at(world,k,p)

## The row of the body of kind k that stands at p.
static func row_at(host,k:int,p:Vector2)->PackedFloat32Array:
 if not host.sim.active_batches().has(k):return PackedFloat32Array()
 var all:PackedFloat32Array=host.sim.batch(k)
 for i in range(0,all.size(),16):
  if p.distance_squared_to(Vector2(all[i+3],all[i+11]))<.05:return all.slice(i,i+16)
 return PackedFloat32Array()

## Tells the shader of the living bodies which of them are awake.
func glow(j:int,marks:Array)->void:
 if bodies[j].is_empty():
  for id in world.squads:
   if str(id).get_slice("|",1).trim_suffix("-mass").trim_suffix("-horizon") in KEYS[j]:
    var m:ShaderMaterial=world.squads[id].material_override
    var armour:=str(id).contains("frost-knight")
    bodies[j].append(m)
    m.set_shader_parameter("risen_hue",VIOLET if armour else HUE[j])
    m.set_shader_parameter("risen_dye",DYE if armour else Color(0.,0.,0.,0.))
 var four:=PackedVector4Array()
 for i in 4:four.append(marks[i] if i<marks.size() else Vector4.ZERO)
 for m in bodies[j]:
  m.set_shader_parameter("rises",not marks.is_empty())
  if not marks.is_empty():m.set_shader_parameter("risen",four)

## The same reading of a row as in actor.gdshader: where the body stands between two steps, and its chest, head and weapon.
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
  var f:Vector2=[Vector2.ZERO,Vector2(3.,3.),Vector2(0.,3.),Vector2(4.5,1.5),Vector2(3.,1.5),Vector2(1.5,1.5),Vector2(0.,1.5)][fade]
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
  put(SHARD,Transform3D(Basis(Vector3(u-.5,.7,v-.5).normalized(),now*(.25+.3*u)+i).scaled_local(Vector3(size,size*(.7+.5*u),size)),o),i*1.7,.8*k,kind,0.)

## Wings flung open for 破晓 and beaten down at the release `t`=0: how far they are open, where the stroke stands.
static func fling(t:float)->Vector2:
 var open:=smoothstep(-.34,-.12,t)*(1.-smoothstep(.42,.95,t))
 return Vector2(open,lerpf(2.6,-2.4,smoothstep(-.08,.17,t))*open)

## Whether an awakened watcher stands at p. He has wings of his own to cast with.
static func winged(p:Vector3)->bool:
 for q in ravens:
  if q.distance_squared_to(Vector2(p.x,p.z))<2.:return true
 return false

## What the wings of the hero at `foot` do for 破晓 right now.
func dawning(state:Dictionary,back:float,foot:Vector3)->Vector2:
 var most:=Vector2.ZERO
 for e in state.effects:
  if e.key!="dawn" and not (e.key=="focus" and int(e.radius)==4):continue
  var spot:Array=e.q if e.key=="dawn" else e.p
  if Vector2(foot.x-spot[0],foot.z-spot[1]).length_squared()>2.:continue
  var t:float=(state.step-e.start-back)*.05-(0. if e.key=="dawn" else e.life*.05)
  if fling(t).x>most.x:most=fling(t)
 return most

func watcher(b:Dictionary,now:float,k:float,cast:Vector2)->void:
 var turn:=Basis(UP,b.yaw).slerp(b.chest.basis.orthonormalized(),.25)
 var fight:=bool(b.key>=20. and b.key<40.)
 # Half folded behind his shoulders like a cloak; running or shooting lays them back.
 var pace:=clampf(Vector2(b.way.x,b.way.z).length()/(3.*b.size),0.,1.)
 var swept:=maxf(.75*pace,.3 if fight else 0.)
 var beat:=lerpf(sin(now*lerpf(1.7,5.,pace))*lerpf(.55,.8,pace),0.,cast.x)+cast.y
 var own:=ravens.size()-1
 while laid.size()<=own:laid.append(0.)
 laid[own]=lerpf(laid[own],swept,1.-exp(-get_process_delta_time()*12.))
 swept=lerpf(laid[own],-1.,cast.x)
 for side in [-1.,1.]:
  var hold:=turn*Basis.from_scale(Vector3(side,1.,1.)*b.size*SPAN)
  put(WING,Transform3D(hold,b.chest.origin+turn*Vector3(side*HINGE.x,HINGE.y,HINGE.z)*b.size),beat,1.-k,swept,side*.7)
 put(PLUME,Transform3D(turn.scaled_local(Vector3.ONE*b.size),b.chest.origin),k,3.,0.,0.)
 for i in 2:
  var limb:Vector3=b.ends[i]-b.arm.origin
  fire(b.arm.origin+limb*.6,limb*.6,limb*.4+UP*.05,b,0,k*.7,i*5+1,.08)

func iron(b:Dictionary,now:float,k:float)->void:
 var turn:Basis=b.chest.basis
 for side in [-1.,1.]:
  var p:Vector3=b.chest*Vector3(side*.2,.03,-.1)
  for i in 2:fire(p+turn*Vector3(side*.07*i,.02*i,-.05*i),turn.x*.2,(UP*.8-turn.z*.42/b.size+turn.x*side*.2)*(.62-.16*i)*b.size,b,1,k,int(side)+4+i*3,.15)
 var head:Vector3=b.ends[1]
 var shaft:Vector3=(b.ends[1]-b.ends[0]).normalized()
 fire(head-shaft*.1,shaft.cross(UP).normalized()*.34,UP*.55*b.size,b,1,k,11,.16)
 fire(head-shaft*.05,shaft*.2,UP*.36*b.size,b,1,k,17,.18)
 shards(b,now,k,1,13,1.35)

func blade(b:Dictionary,now:float,k:float)->void:
 var ends:Array=tracks[2].ends
 var still:Transform3D=tracks[2].arm[60]
 # The sword of the mesh, stood on its hilt with the point up.
 var up:Vector3=(ends[0]-ends[1]).normalized()
 var side:=up.cross(Vector3.BACK).normalized()
 var own:=Transform3D(Basis(side,up,side.cross(up)),still*ends[1]).affine_inverse()
 var fight:=bool(b.key>=20. and b.key<40. or b.key>=80.)
 var turn:=Basis(UP,b.yaw)
 var heart:Vector3=b.chest.origin+turn*Vector3(0.,-.42,-.34)*b.size
 for s in [-1.,1.]:
  for i in 3:
   var f:Array=FAN[i]
   var lean:float=f[0]+(.16 if fight else 0.)+.035*sin(now*1.6+i*1.3+s)
   var dir:=Vector3(sin(lean)*s,cos(lean),0.)
   var p:Vector3=heart+turn*(dir*f[1]*(.55+.45*k)+Vector3(0.,.04*sin(now*2.1+i*1.9+s),-.05*i))*b.size
   # Points outward, the flat towards whoever stands before him.
   var b1:=turn*Basis(Vector3(cos(lean),-sin(lean)*s,0.),dir,Vector3(0.,0.,1.)) if s>0. else turn*Basis(Vector3(cos(lean),sin(lean),0.),dir,Vector3(0.,0.,1.))
   var t:=Transform3D(b1.scaled_local(Vector3.ONE*b.size*f[2]*.62),p)*own
   put(VEIL_BLOOD,t,60.,k,1.,i)
   put(GHOST_BLOOD,t,60.,k,1.,i)
   fire(p+turn*dir*.5*f[2]*b.size,turn*dir*.5*f[2],turn*dir*.38*b.size+UP*.08,b,2,k*.7,i*4+int(s)+2,.1)
 var edge:Vector3=b.ends[0]-b.ends[1]
 for i in 3:fire(b.ends[1]+edge*(.42+.2*i),edge*.3,edge*.36+UP*.03*b.size,b,2,k,31+i*6,.12)
 shards(b,now,k,2,8,1.3)

func knight(b:Dictionary,now:float,k:float)->void:
 var acts:=bool(b.key>=20. and b.key<40. or b.key>=80.)
 var key:float=b.key if acts else 60.+fposmod(now*6.1-1.2,19.)
 var rest:=0. if acts else 1.
 var turn:=Basis(UP,b.yaw)
 var bob:=.085+rest*(.1*sin(now*1.85)+.024*sin(now*3.7-.41))
 var foot:Vector3=b.place.origin+turn*Vector3(.056*sin(now*1.04)*rest,0.,BEHIND+.079*sin(now*1.85-1.34)*rest)*b.size+UP*bob*b.size
 var t:=Transform3D(turn.scaled_local(Vector3.ONE*b.size*GREAT*(.7+.3*k)),foot)
 # His sword is whole, his body thins out below the waist.
 for l in [VEIL,GHOST,VEIL_ARM,GHOST_ARM]:put(l,t,key,k,0.,9. if l>GHOST else 3.)
 var head:=t*sample(tracks[3].head,key)
 crown(head,k)
 chains(b,turn,head.origin,now,k)
 var edge:Vector3=b.ends[0]-b.ends[1]
 for i in 3:fire(b.ends[1]+edge*(.42+.2*i),edge*.3,edge*.36+UP*.03*b.size,b,3,k,41+i*6,.12)
 shards(b,now,k,3,8,1.5)

## Seven spikes of ice on the guardian's helmet and the two slits he looks through.
func crown(head:Transform3D,k:float)->void:
 for j in range(-3,4):
  var a:=j*.398
  var h:float=[.27,.15,.216,.147][absi(j)]
  var up:=Vector3(sin(a)*.26,1.,cos(a)*.18).normalized()
  var side:=up.cross(Vector3.BACK).normalized()
  var own:=Transform3D(Basis(side*.026,up*h,side.cross(up)*.02),Vector3(sin(a)*.112,.1+h*.45,-.055+cos(a)*.1))
  put(SPIKE,head*own,0.,k,j+4.,.12)
 for s in [-1.,1.]:put(BEAD,head*Transform3D(Basis(Vector3.BACK,s*.22).scaled_local(Vector3(.055,.014,.02)),Vector3(s*.038,.06,.092)),0.,k,s,1.4)

## Four chains run from under the knight's pauldrons, sag far out to both sides and end in the guardian's breast. A seal of
## ice hangs in the middle of each.
func chains(b:Dictionary,turn:Basis,head:Vector3,now:float,k:float)->void:
 var root:Vector3=b.place.origin
 var neck:Vector3=turn.inverse()*(b.head.origin-root)/b.size-Vector3(0.,.12,0.)
 var hub:Vector3=turn.inverse()*(head-root)/b.size
 for i in 4:
  var side:=-1. if i%2 else 1.
  var upper:=i<2
  var clock:=now*1.36+i*.81
  var from:=neck+Vector3(side*(.175 if upper else .145),-.065 if upper else -.41,-.125 if upper else -.15)
  var to:=Vector3(hub.x*.69+side*(.45 if upper else .19),hub.y-(.44 if upper else 1.52),hub.z*.82-.16)
  var path:=PackedVector3Array()
  var way:=PackedFloat32Array([0.])
  for j in 49:
   var u:=j/48.
   var sag:=sin(u*PI)
   var p:=from.lerp(to,u)+Vector3(side*((1.02 if upper else .9)+.041*sin(clock-u*3.4)),(-.39 if upper else -.735)+.068*sin(clock-u*4.),(-.29 if upper else -.55)+.05*cos(clock+.6))*sag
   if j:way.append(way[-1]+p.distance_to(path[-1]))
   path.append(p)
  var last:=from
  var at_:=1
  for n in range(1,LINKS+1):
   var d:=way[-1]*n/LINKS
   while at_<48 and way[at_]<d:at_+=1
   var p:=path[at_-1].lerp(path[at_],(d-way[at_-1])/maxf(1e-4,way[at_]-way[at_-1]))
   var fade:=k*(1.-smoothstep(.68,1.,float(n)/LINKS))
   var along:=p-last
   var long:=along.length()
   along/=maxf(long,1e-4)
   var flat:=along.cross(UP).normalized().rotated(along,.75 if n%2 else -.82)
   var thick:=.042*(1. if upper else .88)
   # The ring lies in the plane of the chain and is drawn out along it.
   var basis_:=Basis(along*long*.72,along.cross(flat)*thick*1.1,flat*thick)
   if fade>.02:put(LINK,Transform3D(turn.scaled_local(Vector3.ONE*b.size),root)*Transform3D(basis_,(p+last)*.5),0. if upper else 1.,fade,n+i*31.,.1)
   if n==LINKS/2:
    var spin:=Basis(UP,now*.6+i*1.7)
    var hang:=p-Vector3(0.,.13,0.)
    for s in [-1.,1.]:put(SPIKE,Transform3D(turn.scaled_local(Vector3.ONE*b.size),root)*Transform3D(spin.scaled_local(Vector3(.045,.11*s,.045)) if s>0. else (spin*Basis(Vector3.RIGHT,PI)).scaled_local(Vector3(.045,.17,.045)),hang+Vector3(0.,.055*s-(.03 if s<0. else 0.),0.)),0. if upper else 1.,k,i+77.,.3)
   last=p
