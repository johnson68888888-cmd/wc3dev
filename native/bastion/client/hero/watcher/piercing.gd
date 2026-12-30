# Sunshot starts at the string of the equipped Cast clip, including the two arrows split off by the relic.
extends RefCounted
const Socket=preload("res://hero/socket.gd")
const Sun=preload("res://skills/sunshot.gd")
const Kit=preload("res://hero/watcher/kit.gd")
const NOCK=7146
const PIERCE=0
const FLIGHT=.17
const COOL=1.7
const TAIL=.84
const HEAD=.16
const FULL=2
const CACHE=24
const LOW=Color(.51,.42,.37)
const HEAT=Color(.92,.83,.72)
const LOAM=Color(.24,.17,.12)
const CHEST=.83
const SHAFT=.94
const TRACE=.16
const GIRTH=1.65
const DISTANCE=3.
const PLOUGH=6
const SIDE=.995
const DIRT=1.24
const SEED=97
const SHRAPNEL=1.2
var string:=Socket.new()
var anchors:={}
var full:=0
var blasts:=0

func setup(b)->void:
 b.layer("furrow",b.sheet(13,91),preload("res://hero/watcher/furrow.gdshader"),CACHE,-5,b.sheet(6,29))
 b.layer("bodkin",b.lists.arrow.mesh,preload("res://hero/watcher/bodkin.gdshader"),CACHE,4)
 b.layer("wisps-gold",b.bands(9,39,2),preload("res://hero/watcher/sparks.gdshader"),CACHE,1,b.bands(4,16))
 b.batches["wisps-gold"].material_override.set_shader_parameter("tail",TAIL)
 b.layer("nock",b.parts(6),preload("res://hero/watcher/point.gdshader"),CACHE,3,b.parts(1))
 string.read(b.world,"ranger-bow",NOCK)

## Keep the release position fixed during recovery. All three shafts leave one string.
func bow(b,p:Vector3,way:Vector3,t:float)->Transform3D:
 var k:int=b.world.Ids.unit("ranger")
 var d:Dictionary=b.world.rules.units[k]
 var size:float=d.scale[0]*d.factor
 var yaw:=atan2(way.x,way.z)
 var rows:PackedFloat32Array=b.world.sim.batch(k)
 for i in range(0,rows.size(),Socket.ROW):
  if p.distance_squared_to(Socket.place(rows,i,0.))<.09:
   size=rows[i+5]
   yaw=Socket.bearing(rows,i,b.world.rewind if t<0. else 0.)
   break
 var spell:Dictionary=b.defs.spells[PIERCE]
 var pose:=Socket.pose(spell.animation,Socket.release(spell)+t)
 var axes:=Basis(Vector3.UP,yaw)
 return Transform3D(axes.scaled_local(Vector3.ONE*size),p+axes*string.point(pose)*size)

func nock(b,p:Vector3,q:Vector3,t:float,life:float)->void:
 if t>=life or b.outside(p,Basis.from_scale(Vector3.ONE*DISTANCE)):return
 var way:=Sun.Motion.direction(p,q)
 var from:=bow(b,p,way,t-life)
 var spell:Dictionary=b.defs.spells[PIERCE]
 var end:Vector3=p+way*spell.ranks[0].len+Vector3.UP*CHEST
 var head:=tip(from.origin,end,0.)
 b.distant=full>=FULL or b.use_lod(p,DISTANCE)
 if not b.distant:full+=1
 b.tint=HEAT
 shaft(b,from.origin,head,end,0.)
 b.emit("nock",head,Basis.IDENTITY,Color(t/life,b.salt%SEED,0.))

static func tip(from:Vector3,to:Vector3,t:float)->Vector3:
 var row:Dictionary=Sun.Book.ROWS.sunshot
 var beat:=remap(t,0.,FLIGHT,row.launch,row.after[-1])
 return Sun.Motion.arrow(from,to,SHAFT,beat)

func pierce(b,e:Dictionary,p:Vector3,q:Vector3,r:float,t:float)->void:
 if t>=COOL or p.distance_squared_to(q)<.01:return
 var id:=int(e.id)
 var way:=Sun.Motion.direction(p,q)
 if not anchors.has(id):
  if anchors.size()>=CACHE:anchors.erase(anchors.keys().front())
  anchors[id]=bow(b,p,way,0.)
 var release:Transform3D=anchors[id]
 var end:=q+Vector3.UP*CHEST
 var start:=tip(release.origin,end,0.)
 var line:=end-start
 var bounds:=Sun.Motion.along(line*.5,r*1.6)
 if b.outside((start+end)*.5,bounds):return
 var split:=way.dot(release.basis.z.normalized())<SIDE
 if t<0.:
  if not split:
   var lead:=Socket.release(b.defs.spells[PIERCE])
   nock(b,p,q,lead+t,lead)
  return
 var head:=tip(release.origin,end,t)
 b.distant=split or full>=FULL or b.use_lod(head,r)
 if not b.distant:full+=1
 b.tint=LOW if b.distant else HEAT
 var age:=t-FLIGHT
 if age<HEAD:shaft(b,release.origin,head,end,t)
 if age<TAIL and t>0.:
  var data:=Color(minf(t/FLIGHT,1.),t,b.salt%SEED,age)
  b.emit("wisps-gold",start,Sun.Motion.along(line,r*TRACE),data)
 var len:=Vector2(line.x,line.z).length()
 var strip:=Kit.strip(Sun.Motion.direction(start,end),r*.5,len*.5)
 b.emit("furrow",(start+end)*.5,strip,Color(t,FLIGHT,b.salt%SEED,COOL))
 plough(b,start,end,r,t)

static func shaft(b,from:Vector3,head:Vector3,end:Vector3,t:float)->void:
 var dir:=from.direction_to(end)
 var size:=minf(from.distance_to(head),SHAFT*1.86)
 var tail:=head-dir*size
 var fade:=1.-smoothstep(FLIGHT,FLIGHT+HEAD,t)
 var axis:=Sun.Motion.along(head-tail,SHAFT*GIRTH)
 b.emit("bodkin",tail,axis,Color(0.,0.,0.,fade))

func burst(b,q:Vector3,r:float,t:float)->void:
 if t>=SHRAPNEL or b.outside(q,Basis.from_scale(Vector3.ONE*r)):return
 if blasts>=FULL or b.use_lod(q,r):
  b.distant=true
  Sun.Impact.spray(b,q+Vector3.UP*CHEST,r,r*.6,t,Sun.Impact.SUN,.53,b.salt)
  return
 blasts+=1
 Kit.Shot.shatter(b,q,r,t)

## The front rolls up clods. No staged target bursts from Sunshot's rehearsal.
static func plough(b,start:Vector3,end:Vector3,r:float,t:float)->void:
 var n:=2 if b.distant else PLOUGH
 for i in n:
  var v:=Kit.dice(b,i*29)
  var u:=(i+.32+.55*v.w)/n
  var age:=t-u*FLIGHT
  if age<=0. or age>DIRT:continue
  var at:Vector3=b.on_ground(start.lerp(end,u))
  var seed:int=b.salt+i*31
  b.tint=LOAM
  Sun.Impact.Debris.toss(b,at,r*.74,age,Sun.Impact.SUN,DIRT,seed,Sun.Impact.Debris.SCATTER,9,.85,.93)
  if b.distant:continue
  b.tint=HEAT
  Sun.Impact.smoke(b,at,r*.79,r*.46,age,6,.74,seed)
  if i%2:Sun.Impact.spray(b,at,r*.72,r*.48,age,Sun.Impact.SUN,.46,seed)
