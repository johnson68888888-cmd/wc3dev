# Measure the submitted meshes, not just the paths that were supposed to drive them. All units are metres.
extends "res://skills/retinue/company.gd"
const WingPath=preload("res://skills/retinue/sky.gd")
const Wall=preload("res://skills/retinue/astral.gd")
const Gun=preload("res://skills/retinue/guns.gd")

static func pieces(b,form:String)->MultiMesh:
 var id:="rite-"+form
 var list:MultiMesh=b.lists[id]
 return list if list.visible_instance_count else b.lists[b.reduced[id]]

# Read back both packed pose channels as the skin shader does.
static func point(b,form:String,pin:String,i:=0)->Vector3:
 var list:=pieces(b,form)
 var pose:=list.get_instance_custom_data(i)
 var mix:=Vector4.ZERO
 if pose.a<.0:
  var a:=-pose.a-1.
  var z:=list.get_instance_color(i).a*16777216.
  mix=Vector4(floorf(a/1024.)/32.,fmod(a,1024.)/1023.,floorf(z/1024.)/32.,fmod(z,1024.)/1023.)
 return attach(b,form,list.get_instance_transform(i),pose.r,pin,mix)

static func inspect(qa,v,key:String)->void:
 var b=v.bank
 var row:Dictionary=v.row
 v.draw_at(row.hit)
 var target:Vector3=v.goal
 var marks:PackedVector3Array=v.company.marks
 match key:
  "bastion":qa.verify(point(b,"rhino","Head").distance_to(marks[0])<.012,"horn missed its mark")
  "hunt":
   for i in 2:
    v.draw_at(row.hit+beat(row,i))
    qa.verify(point(b,"panther","Head",i).distance_to(marks[0])<.015,"pounce height "+str(i))
  "beacon","sovereign":sockets(qa,v,key=="beacon")
  "swift":
   for j in 6:
    v.draw_at(row.hit+beat(row,j))
    var meet:=WingPath.intercept(v.origin,target,row.radius,j,marks)
    qa.verify(point(b,"swallow","Beak",j%3).distance_to(meet)<.008,"beak missed interception "+str(j))
  "howdah":bolts(qa,v)
  "coil":
   for i in [1,2]:
    v.draw_at(row.hit+beat(row,i))
    var tail:=point(b,"serpent","Spine38")
    var ankle:Vector3=v.targets[i].position
    qa.verify(tail.distance_to(marks[i])<.008,"tail sweep missed "+str(i))
    qa.verify(b.on_ground(tail).distance_to(ankle)<.008 and tail.y>ankle.y and tail.y<ankle.y+.26,"ankle")
  "avatar":qa.verify(point(b,"vajra","Grip1").distance_to(marks[0])<.009,"fist missed")
  "incarnate":
   var paws:=point(b,"tiger","Shoulder1Paw").lerp(point(b,"tiger","Shoulder-1Paw"),.5)
   qa.verify(paws.distance_to(marks[0])<.038,"forepaws missed by "+str(paws-marks[0]))
  "torrent":breath(qa,v,marks[0])
  "rampart":shield(qa,v)
  "ordnance":
   var place:=Gun.barrel(v.origin,target,row.radius,row.launch)
   var direction:=marks[0]-Gun.muzzle(v.origin,target,row.radius)
   qa.verify(place.basis.z.angle_to(direction)<.002,"round left at an angle")
  "flashstep","stillness":facing(qa,v,key)

static func grip(qa,v)->void:
 var scene:Dictionary=v.orders.scene
 var b=v.bank
 var hits:=0
 var worst:=.0
 for i in scene.frames.size():
  if scene.frames[i].impacts.is_empty():continue
  v.draw_at(i/scene.hz)
  var snake:=pieces(b,"serpent")
  qa.verify(snake.visible_instance_count==1,"missing constrictor")
  var row:=snake.get_instance_custom_data(0).r
  qa.verify(absf(row-b.forms.time("serpent","Seize",.54))<.01,"wrong single-target pose")
  var centre:Vector3=b.on_ground(snake.get_instance_transform(0)*Vector3(.0,.0,-.149))
  for hit in scene.frames[i].impacts:
   var target:Vector3=b.on_ground(Vector3(hit.contact[0],.0,hit.contact[1]))
   worst=maxf(worst,target.distance_to(centre))
   hits+=1
 if hits:
  print("GRIP coil command=",v.orders.mode," contacts=",hits," max=",worst)
  qa.verify(worst<.008,"coil outside captive "+str(worst))

static func breath(qa,v,target:Vector3)->void:
 var b=v.bank
 var ground:Vector3=b.on_ground(target)
 for age in [v.row.launch*.5,.0,.064]:
  v.draw_at(v.row.hit+age)
  var stream:MultiMesh=b.lists.dragon_tide
  if not stream.visible_instance_count:stream=b.lists[b.reduced.dragon_tide]
  qa.verify(stream.visible_instance_count==1,"missing water column")
  var xf:=stream.get_instance_transform(0)
  var tip:=stream.get_instance_custom_data(0).r
  var goal:=xf.origin.lerp(target,.5 if age<.0 else 1.)
  qa.verify(xf.origin.distance_to(point(b,"dragon","Skull"))<.008,"detached dragon breath")
  qa.verify((xf*(Vector3.BACK*tip)).distance_to(goal)<.009,"water column ended short")
  var shift:float=v.targets[0].position.distance_to(ground)
  qa.verify(shift<.004 if age<=.0 else shift>.295,"reaction outside arrival window")

static func bolts(qa,v)->void:
 var b=v.bank
 var worst:=.0
 for i in 3:
  var end:float=v.row.hit+beat(v.row,i)
  var start:float=end+v.row.launch
  v.draw_at(start-.0001)
  var arrows:=pieces(b,"bolt")
  qa.verify(arrows.visible_instance_count==1,"missing load")
  var before:=arrows.get_instance_transform(0)
  var tail:=before*(DOWN*.5)
  qa.verify(tail.distance_to(point(b,"siegebow","Lock"))<.007,"bolt detached from lock")
  v.draw_at(start+.0001)
  var after:=pieces(b,"bolt").get_instance_transform(0)
  worst=maxf(worst,(before*(UP*.5)).distance_to(after*(UP*.5)))
  v.draw_at(end)
  var tip:=pieces(b,"bolt").get_instance_transform(0)*(UP*.5)
  qa.verify(tip.distance_to(v.company.marks[i])<.005,"bolt missed "+str(i))
 print("BOLT launch drift=",worst)
 qa.verify(worst<.009,"bow jumped on release")

static func sockets(qa,v,lamp:bool)->void:
 var b=v.bank
 var body:="crane" if lamp else "ossuary"
 var prop:="lantern" if lamp else "cleaver"
 var pin:="Beak" if lamp else "Grip1"
 var anchor:=.96 if lamp else .185
 var previous:=Quaternion.IDENTITY
 var peak:=.0
 var gap:=.0
 var count_frames:=0
 for i in range(1,ceili(v.row.life*120.)):
  v.draw_at(i/120.)
  var gear:=pieces(b,prop)
  if not gear.visible_instance_count:continue
  var xf:=gear.get_instance_transform(0)
  gap=maxf(gap,(xf*(UP*anchor)).distance_to(point(b,body,pin)))
  var orientation:=xf.basis.get_rotation_quaternion()
  if count_frames>0:peak=maxf(peak,orientation.angle_to(previous))
  previous=orientation
  count_frames+=1
 print("PIVOT ",prop," samples=",count_frames," degrees=",rad_to_deg(peak)," grip_error=",gap)
 qa.verify(gap<.007 and peak<.39 and count_frames>200,"loose or inverted "+prop)

static func facing(qa,v,key:String)->void:
 var last:=Vector3.ZERO
 var peak:=.0
 for i in range(1,ceili(v.row.life*120.)):
  v.draw_at(i/120.)
  var forward:Vector3=v.actor[0][0].basis.z
  if i>1:peak=maxf(peak,forward.angle_to(last))
  last=forward
 qa.verify(peak<.27,key+" single frame turn "+str(rad_to_deg(peak)))

static func shield(qa,v)->void:
 for j in 4:
  var at:=beat(v.row,j)
  var frame:=Wall.plate(v.origin,v.goal,v.row.radius,at,j+1)
  var spot:=frame*Vector3(.0,.49,.227)
  v.draw_at(v.row.hit+at)
  var load:=pieces(v.bank,"bolt")
  var error:=INF
  for i in load.visible_instance_count:
   var tip:=load.get_instance_transform(i)*(UP*.5)
   error=minf(error,spot.distance_to(tip))
  qa.verify(error<.007,"arrow passed the shield "+str(j))

# Submit each slot independently. At medium distances the renderer can split a flock across two detail levels.
static func steering(qa,v,key:String)->void:
 var scene:Dictionary=v.orders.scene
 var body:String=BODIES[key]
 var largest:=.0
 var seen:=0
 var count_slots:=int(scene.tuning.count)
 var bank=v.bank
 for j in count_slots:
  var last:=Quaternion.IDENTITY
  var visible:=false
  for k in range(1,ceili(scene.life*120.)):
   var t:=k/120.
   var tick:float=t*scene.hz
   var i:=floori(tick)
   var a:Dictionary=scene.frames[i].members[j]
   var z:Dictionary=scene.frames[i+1].members[j]
   bank.begin()
   bank.follower(key,a,z,tick-i,650+j,j,t,v.hue)
   bank.finish()
   var mesh:=pieces(bank,body)
   if not mesh.visible_instance_count:
    visible=false
    continue
   var rotation:=mesh.get_instance_transform(0).basis.get_rotation_quaternion()
   if visible:
    largest=maxf(largest,rotation.angle_to(last))
    seen+=1
   visible=true
   last=rotation
 print("STEER ",key," samples=",seen," degrees=",rad_to_deg(largest))
 qa.verify(largest<.155 and seen>1080*count_slots,key+" order turn or missing pose")
 if key=="ark":landings(qa,v,scene)

static func landings(qa,v,scene:Dictionary)->void:
 var drops:=0
 var worst:=.0
 for j in scene.frames.size():
  for delivery in scene.frames[j].impacts:
   var clock:float=j/scene.hz
   var passenger:MeshInstance3D=v.roles.allies[int(delivery.victim)-1]
   v.draw_at(clock-.0001)
   var seat:=passenger.position
   v.draw_at(clock)
   worst=maxf(worst,seat.distance_to(passenger.position))
   v.draw_at(clock+.628)
   var end:Vector3=preload("res://skills/retinue/follower.gd").ground(v.bank,delivery.destination)
   qa.verify(passenger.position.distance_to(end)<.005,"passenger missed the ground")
   drops+=1
 print("CARRIER passengers=",drops," transfer_gap=",worst)
 qa.verify(drops==3 and worst<.012,"passenger jumped at release")
