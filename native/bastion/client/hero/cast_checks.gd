# Exercise the prepared hero draw lists against the staged catalog without opening the game.
extends SceneTree
const Effects=preload("res://hero/effects.gd")
const Socket=preload("res://hero/socket.gd")
const IronChecks=preload("res://hero/iron/iron_checks.gd")
const HOME=Vector3.ZERO
var failed:=0
var w:=Arena.new()
var b=w.visual.rites

## The headless MultiMesh returns identity on readback. Capture actual submissions before the dummy driver.
class Sample extends "res://hero/rites.gd":
 var shield:Vector3
 var head:Vector3
 var gathered:Vector3
 var flare:float

 func emit(key:String,p:Vector3,axes:Basis,custom:Color)->void:
  if key=="lion" and not live.lion:
   shield=p
   flare=custom.b
  if key=="bodkin":head=p+axes.z
  if key=="nock":gathered=p
  super.emit(key,p,axes,custom)

class Arena extends "res://world/roster.gd":
 const Ids=preload("res://identity.gd")
 var sim=ClassDB.instantiate("BastionSim")
 var cam:=Camera3D.new()
 var visual:=Effects.new()
 var world_h:=PackedFloat32Array()
 var current:={"step":1,"leader":null}
 var field
 var rewind:=0.
 var active_land:=-1
 var focus:=Vector2.ZERO
 var zoom:=26.
 var bearing:=0.

 func elevation(_at:Vector2)->float:return 0.
 func breathe(_done:=-1.)->void:pass

 func batch(geo:Mesh,mat:Material,_shadow:bool)->MultiMeshInstance3D:
  var node:=MultiMeshInstance3D.new()
  node.multimesh=preload("res://world/batches.gd").instances()
  node.multimesh.mesh=geo
  node.material_override=mat
  add_child(node)
  return node

 func start()->void:
  folder=ProjectSettings.globalize_path("res://data/")
  images.folder=folder
  meshes=read_json("geometry")
  meshes.merge(read_json("director").troops)
  prepare_atlas()
  rules=JSON.parse_string(sim.catalog(folder,folder+"../no-mods"))
  Ids.load_rows(rules)
  world_h=FileAccess.get_file_as_bytes(folder+"terrain.bin").to_float32_array()
  sim.configure(PackedFloat32Array(),world_h,folder)
  add_child(cam)
  cam.position=Vector3(0,7,12)
  cam.look_at(Vector3.ZERO)
  add_child(visual)
  await visual.prepare(self)

func _initialize()->void:
 run.call_deferred()

func check(ok:bool,what:String)->void:
 if ok:return
 failed+=1
 push_error(what)

func run()->void:
 root.add_child(w)
 b.dragon.free()
 b.free()
 w.visual.rites=Sample.new()
 b=w.visual.rites
 await w.start()
 for key in Effects.CASTS:check(b.equipped.has(key),key)
 var loaded:int=b.lists.size()
 print("PREPARED ",loaded)
 stomp()
 forge()
 IronChecks.wall(self)
 arrows()
 wind()
 healing()
 distance()
 check(loaded==b.lists.size(),"first use must not add layers")
 check(not b.overflow,"draw capacity")
 w.free()
 print("CAST CHECKS failures=",failed)
 quit(failed)

func begin()->void:
 b.begin()
 # A test camera can have a 1 px viewport. Set the same near threshold for all headless drivers.
 b.detail_limit=39.

func event(key:String,r:float,id:=1)->Dictionary:
 return {"key":key,"radius":r,"id":id}

func guard_row(x:float=0.,prev:float=0.)->PackedFloat32Array:
 return PackedFloat32Array([1.,0.,0.,x,0.,1.,0.,0.,0.,0.,1.,0.,0.,prev-x,0.,0.])

func stomp()->void:
 var hit=event("stomp",5.)
 var k=b.fracture
 var spell=b.defs.spells[k.STOMP]
 check(is_equal_approx(Socket.release(spell),.25),"hammer contact")
 var beat=k.Pace.Book.ROWS.quake
 check(is_equal_approx(k.Pace.fit("quake",k.BREAK,k.BEATS),beat.hit+beat.after[0]),"rim beat")
 begin()
 b.draw(hit,HOME,HOME,-.025,1.15,HOME)
 check(b.live["iron-hammer"]==1 and not b.live["fault-face"],"last half-step before contact")
 b.finish()
 begin()
 b.draw(hit,HOME,HOME,0.,1.15,HOME)
 check(b.live.course==0 and b.live["iron-hammer"]==1,"contact before first ridge")
 var from:Transform3D=k.centres[hit.id]
 check(from.origin.distance_to(HOME)<hit.radius and from.origin!=HOME,"strike below the hammer")
 b.finish()
 begin()
 b.draw(hit,HOME,HOME,.17,1.15,HOME)
 var early:int=b.live.course
 b.finish()
 begin()
 b.draw(hit,HOME,HOME,.49,1.15,Vector3.RIGHT)
 check(early==1 and b.live.course==1 and b.live.sockets==1,"four successive courses")
 check(not b.live.get("slate",0) and not b.active,"no incandescent stone or lamp")
 check(from==k.centres[hit.id],"fixed hammer mark")
 IronChecks.hinges(self,hit.radius)
 b.draw(event("echo",5.,2),HOME,HOME,.4,.6,HOME)
 b.draw(event("echo",5.,3),HOME,HOME,.4,.6,HOME)
 check(k.count==k.FULL and b.live["far-fault-face"]==1,"quake budget")
 b.finish()
 begin()
 b.draw(event("stomp",6.,4),HOME,HOME,.49,1.15,HOME)
 IronChecks.hinges(self,6.)
 check(b.live.course==1,"higher ranks keep the slab size")
 b.finish()
 begin()
 b.draw(hit,HOME,HOME,k.COOL,1.15,HOME)
 b.draw(event("echo",5.,2),HOME,HOME,k.COOL*sqrt(k.ECHO),.6,HOME)
 b.finish()
 check(b.used==0,"both quakes end")

func forge()->void:
 var e=event("vow",b.Vow.GUARD,20)
 begin()
 b.Vow.draw(b,e,HOME,b.Vow.BLOW+.41,2.9)
 check(b.live.course>0,"the awakened hammer still breaks the ground")
 b.finish()
 begin()
 b.Iron.rift(b,HOME,.2)
 b.Blade.front(b,HOME,Vector3.BACK,.3,.2)
 check(b.live.crack and b.live.gust and not b.live["fault-face"],"weapon fronts have their own drawing")
 b.finish()

func arrows()->void:
 var end:=Vector3.BACK*20.
 var bow=b.piercing
 var shot=event("pierce",1.1)
 check(is_equal_approx(Socket.release(b.defs.spells[bow.PIERCE]),.2),"nock release")
 check(bow.tip(HOME,end,bow.FLIGHT).is_equal_approx(end),"flight time")
 begin()
 b.draw(event("focus",0.),HOME,end,.16,.2,HOME)
 check(b.live.bodkin==1 and b.live.nock==1 and not b.live.furrow,"draw")
 check(not b.live.has("drawstring"),"no second bow")
 check(b.head.is_equal_approx(b.gathered),"light meets the steel point")
 check(b.lists.nock.mesh.get_surface_count()==1,"a single batch for the point and sparks")
 b.finish()
 begin()
 b.draw(shot,HOME,end,0.,.5,HOME)
 check(b.live.bodkin==1 and not b.live.nock and not b.live.get("fletch",0),"nothing left at release")
 b.finish()
 begin()
 for i in range(-1,2):
  var point:=end.rotated(Vector3.UP,deg_to_rad(15.*i))
  bow.anchors[i+1]=Transform3D.IDENTITY
  b.draw(event("pierce",1.1,i+1),HOME,point,.09,.5,HOME)
 check(b.live.furrow+b.live["far-furrow"]==3,"three furrows")
 check(b.live.bodkin==3 and not b.live.nock and not b.live.get("fletch",0),
  "split arrows share one draw")
 b.draw(event("pierceBoom",2.),HOME,HOME,.1,.55,HOME)
 check(b.live.arrow>0 and not b.live.get("bowshock",0) and b.live["wisps-gold"]==1,"burst and main wake")
 b.finish()
 begin()
 b.draw(shot,HOME,end,bow.COOL,.5,HOME)
 b.finish()
 check(not b.used,"trench cools")

func wind()->void:
 var ink=b.spin.wind
 var copy:="copy/windwalk/blademaster"
 var row:=guard_row()
 var none:=PackedFloat32Array()
 row[15]=8.
 ink.take(row,1)
 begin()
 ink.vanish(b,HOME,0.)
 check(b.live["ink-drops"]==1 and b.live.brush==ink.BEARINGS.size(),"visible departure")
 b.finish()
 for i in range(2,14):
  row[3]=(i-1)*.24
  row[13]=-.24
  row[12]=80.+i if i<=5 else i
  ink.take(row,i)
 begin()
 ink.draw(b,13.)
 check(b.live.brush==12 and b.live[copy]==3 and b.live["copy/windwalk/blade-sword"]==3,"trail cap")
 b.finish()
 row[13]=0.
 for i in range(14,34):ink.take(row,i)
 begin()
 ink.draw(b,33.)
 b.finish()
 check(not b.used,"nothing new while stationary")
 row[3]+=.24
 row[13]=-.24
 ink.take(row,34)
 ink.take(none,35)
 begin()
 ink.vanish(b,HOME,.1)
 ink.draw(b,35.)
 b.finish()
 check(ink.active==0 and not b.used,"no visible batch, no trace, even with an active mark")
 ink.take(row,1)
 row[15]=0.
 ink.take(row,2)
 check(ink.active==0,"ambush removes the trail")

func healing()->void:
 var h=b.blessing
 var staff:=Vector3(0,2,0)
 h.tips[Vector2.ZERO]=staff
 for i in 40:
  var foot:=Vector3(i%8-4,0,floori(i/8.)-2)*.42
  h.receive(w,[4,foot.x,foot.z,0.,0.,0,2.83],foot)
 check(h.targets[0].y<2.83 and h.LIFT<=.25,"flower below the bar")
 begin()
 h.draw(b,.1)
 check(h.full==12 and b.live.ivory==12,"flower cap")
 check(b.live.suture+b.live["far-suture"]==40,"one thread per priest")
 b.finish()
 begin()
 h.draw(b,h.THREAD)
 check(not b.live.suture and b.live.ivory>0,"petals outlast thread")
 b.finish()
 begin()
 h.draw(b,h.LIFE)
 b.finish()
 check(h.count==0 and not b.used,"all petals fallen")
 h.receive(w,[5,0.,0.,0.,0.,0,1.73],HOME)
 begin()
 h.draw(b,.1)
 check(not b.live.suture and b.live.ivory>0,"no thread to an unseen priest")
 b.finish()

func distance()->void:
 var p:=Vector3.RIGHT*1000.
 var place:=w.cam.position
 w.cam.position=place*4.
 begin()
 b.draw(event("stomp",5.,11),HOME,HOME,.5,1.,HOME)
 b.draw(event("pierce",1.1,12),HOME,Vector3.BACK*20.,.09,.5,HOME)
 b.draw(event("focus",0.),HOME,Vector3.BACK*20.,.1,.2,HOME)
 check(b.live["far-nock"]==1 and not b.live.nock,"only a glint on distant steel")
 check(b.live["far-fault-face"]==1 and b.live["far-wisps-gold"]==1 and not b.live.get("bowshock",0),"distant casts")
 b.finish()
 w.cam.position=place
 begin()
 b.draw(event("stomp",5.,13),p,p,.51,1.,p)
 b.draw(event("pierce",1.1,14),p,p+Vector3.BACK*20.,.09,.5,p)
 b.iron.wall(b,event("bulwark",9.,9),p,1.,4.)
 b.finish()
 check(not b.used and not b.active,"no offscreen cast")
