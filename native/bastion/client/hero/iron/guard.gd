# Follow a visible guard between simulation poses, separating the moving armour from the fixed taunt and cracks.
extends RefCounted
const Socket=preload("res://hero/socket.gd")
const FULL=2
const KEEP=12
const March=preload("res://hero/iron/march.gd")
const WALL=6
const MATCH=1.2
var heavy:int
var breaker:int
var king:int
var smith:int
var rows:=PackedFloat32Array()
var bodies:=PackedFloat32Array()
var dots:=PackedFloat32Array()
var kinds:=PackedInt32Array()
var surveyed:=-1
var seen:=-1
var follows:={}
var full:=0

func reset()->void:
 follows.clear()
 seen=-1
 surveyed=-1

func nearest(b,p:Vector3)->int:
 var step:=int(b.world.current.step)
 if seen!=step:
  rows=b.world.sim.batch(smith)
  seen=step
 var best:=MATCH*MATCH
 var found:=-1
 for i in range(0,rows.size(),Socket.ROW):
  if rows[i+12]>=40. and rows[i+12]<60.:continue
  var delta:=Vector2(rows[i+3]-p.x,rows[i+11]-p.z)
  var d:=minf(delta.length_squared(),(delta+Vector2(rows[i+13],rows[i+14])).length_squared())
  if d>=best:continue
  found=i
  best=d
 return found

func axis(b,p:Vector3,back:=0.)->Basis:
 var i:=nearest(b,p)
 if i<0:return Basis.IDENTITY
 return Basis(Vector3.UP,Socket.bearing(rows,i,back)).scaled_local(Vector3.ONE*rows[i+5])

func track(b,e:Dictionary,p:Vector3,back:float)->March:
 var id:=int(e.id)
 var cast:March=follows.get(id)
 var i:=nearest(b,cast.at if cast else p)
 if i<0:return null
 if not cast:
  if follows.size()>=KEEP:follows.erase(follows.keys().front())
  cast=March.new(b,e.key,p)
  follows[id]=cast
 cast.home=cast.follow(Socket.place(rows,i,0.),Socket.place(rows,i,1.),seen,back)
 return cast

## Two walls share the same visibility and seat data for a simulation step.
func survey(sim)->void:
 if surveyed==seen:return
 surveyed=seen
 dots=sim.batch(-3)
 kinds=sim.active_batches()

func setup(b)->void:
 for unit in b.world.rules.units:bodies.append(unit.body)
 heavy=b.world.Ids.unit("fatty")
 breaker=b.world.Ids.troops[b.world.rules.legion.crowd.breaker.unit]
 king=b.world.Ids.unit("plague-king")
 smith=b.world.Ids.unit("iron-guard")
 preload("res://hero/iron/lion.gd").setup(b)
