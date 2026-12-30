# Change only a live submitted instance, including its gear, shadow, health and selection. Never read back a GPU buffer.
extends RefCounted
const ROW=16
const DEAD=Vector2(40.,60.)
const EYE=24.
const FRESH=4.
const MARGIN=.16
var fallen:=false
var kind:=-1
var who:=0
var pos:=Vector2.INF
var pose:=Vector4.ZERO
var base:=Transform3D.IDENTITY
var state:=Color()
var bodies:Array[MultiMesh]=[]
var indices:=PackedInt32Array()
var total:=0
var slots:=PackedInt32Array([-1,-1,-1,-1,-1])
var above:=.0
var bar:=-1
var lift:=.0
var delta:=Vector2.ZERO
var blend:=Vector3.ZERO
var held:=Transform3D.IDENTITY
var pinned:=false
var facing:=0.
var earth:=-INF
var latest:=-1
var camera:=Transform3D.IDENTITY

# Match the actual position in a read-only packed batch, never the closest fighter of the same kind.
static func locate(buf:PackedFloat32Array,p:Vector2,limit:=-1)->int:
 var end:=buf.size() if limit<0 else limit*ROW
 var j:=buf.find(p.x,3)
 while j>=0 and j<end:
  if j%ROW==3 and buf[j+8]==p.y:return j-3
  j=buf.find(p.x,j+1)
 return -1

static func alive(key:float)->bool:
 return key<DEAD.x or key>=DEAD.y

static func frame(w,buf:PackedFloat32Array,i:int)->Vector4:
 var p:=Vector2(buf[i+3],buf[i+11])
 return Vector4(atan2(buf[i+2],buf[i]),buf[i+5],buf[i+12],buf[i+7]-w.elevation(p))

static func identify(w,p:Vector2)->int:
 var eye:=Vector3(p.x,w.elevation(p)+EYE,p.y)
 var id:=absi(w.sim.hit_actor(eye,Vector3.DOWN,0.,false))
 return id if id and w.sim.whereabouts(id)==p else 0

func clear()->void:
 kind=-1
 earth=-INF
 pinned=false
 who=0
 fallen=false
 pos=Vector2.INF
 total=0
 latest=-1
 slots.fill(-1)
 bar=-1

func capture(w,k:int,p:Vector2,buf:PackedFloat32Array,j:int)->void:
 kind=k
 pos=p
 pose=frame(w,buf,j)
 if not who:who=identify(w,p)

# Dead units leave the picking list immediately. Accept only the start of a fall at the expected landing.
func destination(b,landing:Vector2,along:=false)->Vector2:
 if fallen or latest==b.world.current.step:return pos
 var actual:Vector2=b.world.sim.whereabouts(who)
 if actual.is_finite():return actual
 var buf:PackedFloat32Array=b.batch(kind)
 var j:=locate(buf,landing)
 if fresh(buf,j):
  fallen=true
  return landing
 if not along:return Vector2.INF
 # A wall may have cut short the straight haul. A lateral death cannot belong to the chain.
 var best:=MARGIN*MARGIN
 for i in range(0,buf.size(),ROW):
  if not fresh(buf,i):continue
  var q:=Vector2(buf[i+3],buf[i+11])
  var d:=q.distance_squared_to(Geometry2D.get_closest_point_to_segment(q,pos,landing))
  if d<best:
   actual=q
   best=d
 fallen=actual.is_finite()
 return actual

static func fresh(rows:PackedFloat32Array,i:int)->bool:
 return i>=0 and rows[i+12]>=DEAD.x and rows[i+12]<DEAD.x+FRESH and fposmod(rows[i+15],2.)>=.5

func attach(b,p:Vector2)->void:
 if latest==b.tick and camera==b.eye:return
 var w=b.world
 var stable:=total>0 and pos==p
 latest=b.tick
 camera=b.eye
 pos=p
 if fallen:bar=-1
 else:
  var bars:PackedFloat32Array=b.bars
  bar=locate(bars,p)
  if bar>=0:lift=bars[bar+7]-w.elevation(p)
 var split:Array=b.split(kind)
 var sizes:PackedInt32Array=split[0]
 if stable and reuse(split,sizes):return
 var levels:Array=w.roster[kind]
 total=0
 slots.fill(-1)
 for level in levels.size():
  if not sizes[level]:continue
  var rows:PackedFloat32Array=split[level+1]
  var j:=locate(rows,p,sizes[level])
  if j<0 or alive(rows[j+12])==fallen:continue
  slots[level]=j
  if not total:read_pose(w,rows,j)
  for id in levels[level]:
   var node:MultiMeshInstance3D=w.squads.get(id)
   if not node or not node.visible:continue
   if total==bodies.size():
    bodies.append(node.multimesh)
    indices.append(j/ROW)
   else:
    bodies[total]=node.multimesh
    indices[total]=j/ROW
   total+=1

# Held actors tend to keep their slots. Bounds, both coordinates and the life state have to agree on every level.
func reuse(split:Array,sizes:PackedInt32Array)->bool:
 var first:=-1
 for i in split.size()-1:
  if sizes[i]==0:
   if slots[i]>=0:return false
   continue
  var j:=slots[i]
  if j<0 or j>=sizes[i]*ROW:return false
  var buf:PackedFloat32Array=split[i+1]
  if buf[j+3]!=pos.x or buf[j+11]!=pos.y or alive(buf[j+12])==fallen:return false
  if first<0:first=i
 if first<0:return false
 var j:=slots[first]
 var buf:PackedFloat32Array=split[first+1]
 if buf[j]!=base.basis.x.x or buf[j+2]!=base.basis.z.x or buf[j+7]!=base.origin.y:return false
 read_status(buf,j)
 return true

func read_pose(w,rows:PackedFloat32Array,j:int)->void:
 var x:=Vector3(rows[j],0.,rows[j+8])
 var z:=Vector3(rows[j+2],0.,rows[j+10])
 base=Transform3D(Basis(x,Vector3.UP*rows[j+5],z),Vector3(pos.x,rows[j+7],pos.y))
 facing=atan2(z.x,z.z)
 above=base.origin.y-w.elevation(pos)
 read_status(rows,j)

func read_status(rows:PackedFloat32Array,j:int)->void:
 state=Color(rows[j+12],0.,0.,rows[j+15])
 delta=Vector2(rows[j+13],rows[j+14])
 blend=Vector3(rows[j+4],rows[j+1],rows[j+6])

func move(w,at:Vector2,rings:PackedFloat32Array,freeze:float,local_hit:=false,packet:=true,note:=0)->void:
 if not total:return
 var code:=state
 if local_hit and fposmod(code.a,16.)<14.:code.a-=fposmod(code.a,2.)
 if freeze>=1.:
  if not is_finite(earth):
   earth=w.elevation(at)
   var stopped:=Basis(Vector3.UP,pose.x).scaled(Vector3.ONE*pose.y)
   held=Transform3D(stopped,Vector3(at.x,earth+pose.w,at.y))
  code.r=pose.z
  code.a=fposmod(state.a,512.)
  put(w,rings,held,code,earth,packet or not pinned)
  pinned=true
  return
 var y:float=w.elevation(at)
 var feet:=Vector3(at.x,y+lerpf(above,pose.w,freeze),at.y)
 var axis:=base.basis
 if freeze>0.:
  # The regular actor shader can blend the old pose in sixths (view/blend.rs).
  if facing!=pose.x or axis.y.y!=pose.y:
   axis=Basis(Vector3.UP,lerp_angle(facing,pose.x,freeze)).scaled(Vector3.ONE*pose.y)
  axis.z.y=(roundi(pose.z*8.)*16+note)*1.e-7
 # Blending advances only in the transform. Restore the stopped frame once if still on the same packet.
 var upload:=local_hit or (delta!=Vector2.ZERO if packet else pinned)
 put(w,rings,Transform3D(axis,feet),code,y,upload)
 pinned=false

# The final interpolated picture can share a packet with the preceding one.
func release(b)->void:
 var w=b.world
 if latest!=w.current.step or camera!=w.last_eye:return
 var original:=base
 original.basis.x.y=blend.x
 original.basis.y.x=blend.y
 original.basis.z.y=blend.z
 put(w,b.rings,original,Color(state.r,delta.x,delta.y,state.a),w.elevation(pos))
 latest=-1

func put(w,rings:PackedFloat32Array,xf:Transform3D,code:Color,y:float,write_pose:=true)->void:
 for i in total:
  var m:=bodies[i]
  var j:=indices[i]
  if j>=m.instance_count:continue
  m.set_instance_transform(j,xf)
  if write_pose:m.set_instance_custom_data(j,code)
 if not fallen and not w.hide_marks:
  xf.basis.x=Vector3.ZERO
  xf.origin.y=y+lift
  mark(w.signs.bars,bar,xf)
  mark(w.signs.rings,locate(rings,pos),xf)

static func mark(node:MultiMeshInstance3D,j:int,xf:Transform3D)->void:
 if j>=0 and node.visible and j/ROW<node.multimesh.instance_count:node.multimesh.set_instance_transform(j/ROW,xf)
