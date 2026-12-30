# Validate contact in world space, including each rendered lance and independently sampled command replays.
extends "res://skills/retinue/company.gd"
const FlightPath=preload("res://skills/retinue/sky.gd")
const King=preload("res://skills/retinue/king.gd")
const Column=preload("res://skills/retinue/column.gd")
const Gun=preload("res://skills/retinue/guns.gd")

static func verify_cast(qa,v,key:String)->void:
 var b=v.bank
 var row:Dictionary=v.row
 var p:Vector3=v.origin
 var q:Vector3=v.goal
 preload("res://lab/retinue/kinematics.gd").inspect(qa,v,key)
 v.draw_at(row.hit)
 match key:
  "stillness":arrest(qa,v,row)
  "flashstep":
   qa.verify(row.after[-1]<.55,"lightning pursuit slowed")
   for i in 4:check_edge(qa,v,beat(row,i),[0,1,2,1][i])
  "grapple":
   v.draw_at(row.hit-.326)
   qa.verify(v.targets[0].position.y>q.y+.87,"grapple lift")
   v.draw_at(row.hit+.913)
   qa.verify(absf(v.targets[0].position.y-q.y)<.112,"grapple release")
  "ordnance":
   var start:=Gun.muzzle(p,q,row.radius)
   var recoil:=Gun.barrel(p,q,row.radius,row.launch+.104)
   qa.verify(start.distance_to(recoil*Vector3(.0,.19,.491))>.61,"no cannon recoil")
  "kitsune":fox_tails(qa,v)
  "cavalry":lances(qa,v)
  "howdah":arrows(qa,v)
  "sovereign":
   var base:=King.king_at(b,p,q,.0)
   var tip:=King.blade(b,base,.0)*UP
   print("KING tip error=",tip-q)
   qa.verify(tip.distance_to(q)<.01,"cleaver contact")
  "swift":
   for i in 6:
    var meet:=FlightPath.intercept(p,q,row.radius,i,PackedVector3Array())
    var bird:=FlightPath.bird(p,q,row.radius,beat(row,i),i%3,PackedVector3Array())
    qa.verify(bird.distance_to(meet)<.03,"missile catch "+str(i))
  "ark":
   for t in [.596,1.52,2.731]:
    v.draw_at(row.hit+t)
    for j in 3:
     var point:=FlightPath.deck(b,p,q,t,j)
     qa.verify(v.roles.allies[j].position.distance_to(point)<.008,"lost passenger")

static func check_edge(qa,v,at:float,index:int)->void:
 var nearest:=INF
 var mark:Vector3=v.company.marks[index]
 for i in range(-8,9):
  v.draw_at(v.row.hit+at+i/240.)
  var contact:=Geometry3D.get_closest_point_to_segment(mark,v.company.hand,v.company.end)
  nearest=minf(nearest,contact.distance_to(mark))
 print("BLADE ",v.key," at=",at," nearest=",nearest)
 qa.verify(nearest<.062,"edge missed "+v.key)

static func arrest(qa,v,row:Dictionary)->void:
 v.draw_at(row.hit-.108)
 var from:Vector3=v.actor[0][0].position
 v.draw_at(row.hit+.013)
 var at:Transform3D=v.actor[0][0].transform
 var tip:Vector3=v.company.end
 var halted:Color=v.bank.lists.arrest.get_instance_custom_data(0)
 qa.verify(at.origin.distance_to(from)>row.range,"crossing the target")
 for t in [.04,.12,.231,.251]:
  v.draw_at(row.hit+t)
  qa.verify(v.actor[0][0].transform.is_equal_approx(at),"unfrozen caster")
  qa.verify(v.company.end.distance_to(tip)<.003,"unfrozen blade")
  qa.verify(v.bank.lists.arrest.get_instance_custom_data(0)==halted,"unfrozen particles")
 v.draw_at(row.hit+.36)
 qa.verify(v.company.end.distance_to(tip)>.16,"failed to release")
 check_edge(qa,v,.0,0)

static func fox_tails(qa,v)->void:
 var b=v.bank
 var fox:MultiMesh=b.lists["rite-fox"]
 var lines:MultiMesh=b.lists.filament
 for j in 9:
  var wave:=j%5
  var at:=beat(v.row,wave)
  v.draw_at(v.row.hit+at-.193)
  var tip:=attach(b,"fox",fox.get_instance_transform(0),fox.get_instance_custom_data(0).r,"Silk"+str(j))
  var mark:Vector3=v.company.marks[wave%3]
  var error:=INF
  for i in lines.visible_instance_count:
   var path:=lines.get_instance_transform(i)
   error=minf(error,tip.distance_to(path.origin)+mark.distance_to(path.origin+path.basis.z))
  qa.verify(error<.005,"fox fire missed tail or target "+str(j))
  v.draw_at(v.row.hit+at)
  var foot:Vector3=v.targets[wave%3].position
  qa.verify(foot.distance_to(b.on_ground(mark))<.005,"fox fire displaced target "+str(wave))

static func lances(qa,v)->void:
 var weapons:MultiMesh=v.bank.lists["rite-lance"]
 for i in 6:
  v.draw_at(v.row.hit+beat(v.row,i))
  qa.verify(weapons.visible_instance_count==3,"missing lance "+str(i))
  var tip:=weapons.get_instance_transform(i%3)*UP
  var mark:Vector3=v.company.marks[i%3]
  print("LANCE ",i," delta=",tip-mark)
  qa.verify(tip.distance_to(mark)<.01,"lance contact "+str(i))
 # Two skill banks can preview unrelated routes. Replaying an evicted route must give the same hoof timing.
 const Riders=preload("res://skills/retinue/column.gd")
 var other:=preload("res://skills/retinue/forms.gd").new()
 qa.verify(other.courses.is_empty() and not v.bank.forms.courses.is_empty(),"shared cavalry paths")
 var path:=Riders.measure(other.courses,5.)
 for i in 16:Riders.measure(other.courses,6.+i)
 qa.verify(other.courses.size()==16 and not other.courses.has(5.),"cavalry path retention")
 qa.verify(Riders.measure(other.courses,5.)==path,"changed step timing on replay")

# Compare rendered arrowheads on both sides of each release. A bolt may already be on
# the next draw as the previous one strikes, so find the actual tip nearest the mark.
static func arrows(qa,v)->void:
 var row:Dictionary=v.row
 var bolts:MultiMesh=v.bank.lists["rite-bolt"]
 for i in 3:
  var target:Vector3=v.company.marks[i]
  var start:=Column.release(v.bank,v.origin,v.goal,target,i)
  var hit:float=row.hit+beat(row,i)
  for t in [row.launch-.0001,row.launch+.0001,.0]:
   v.draw_at(hit+t)
   var closest:=INF
   var mark:=target if t==.0 else start
   for j in bolts.visible_instance_count:
    var head:=bolts.get_instance_transform(j)*(UP*.5)
    closest=minf(closest,head.distance_to(mark))
   qa.verify(closest<.01,"bolt "+str(i)+" at "+str(t)+" missed by "+str(closest))
  v.draw_at(hit+row.launch-.016)
  qa.verify(bolts.visible_instance_count==1,"bolt count before release "+str(i))

static func orders(qa,lab,v)->void:
 var key:String=v.key
 var length:float=v.row.life
 for m in 4:
  qa.route([KEY_2,KEY_3,KEY_4,KEY_5][m])
  qa.verify(v.orders.mode==m+1,key+" order")
  if v.orders.mode!=m+1:return
  if m==2:
   for i in 3:
    lab.act("focus%d"%(i+1))
    qa.verify(v.orders.focus==i+1,key+" target switch")
    if i<2:contact_points(qa,v,key)
    for frame in v.orders.scene.frames:
     for e in frame.impacts:qa.verify(e.victim==i+1,key+" stray impact")
  var r:Dictionary=v.row
  var stream:AudioStreamWAV=v.player.stream
  qa.verify(stream.stereo and absf(stream.get_length()-r.life)<.001,key+" order sound")
  qa.verify(peak(stream,.0,.54)>27,key+" arrival cue")
  qa.verify(r.markers.is_empty()==(m==0),key+" missing hits")
  for when in r.markers:qa.verify(peak(stream,when,.263)>55,key+" silent contact")
  contact_points(qa,v,key)
  if m==3:preload("res://lab/retinue/kinematics.gd").steering(qa,v,key)
  var body:String="rite-"+BODIES[key]
  var before:int=qa.sample(v,1.637)
  var far:String=v.bank.reduced[body]
  qa.verify(v.bank.live[body]+v.bank.live[far]==v.orders.scene.tuning.count,key+" summoned count")
  for step in range(0,201,3):qa.sample(v,step*.05)
  qa.sample(v,r.life)
  qa.verify(not v.bank.live[body] and not v.bank.live[far] and not v.bank.overflow,key+" end of orders")
  qa.verify(qa.sample(v,1.637)==before,key+" seek after retire")
  var moment:float=1.623 if m==0 else r.markers.front() if not r.markers.is_empty() else 2.32
  await qa.show_at(v,moment,key+"-order"+str(m+1))
  if m==0:check_far(qa,v,key,moment)
  var screen:Rect2=lab.get_viewport_rect()
  for btn in lab.buttons:
   if btn[1].begins_with("band") or btn[1].begins_with("focus"):
    qa.verify(screen.encloses(btn[0]),key+" panel clipped "+btn[1])
 if key=="bastion":await compare(qa,lab,v)
 qa.route(KEY_1)
 qa.verify(v.orders.mode==0 and v.row.life==length and not v.row.has("markers"),key+" cinematic restore")
 print("ORDERS ",key," inputs=6")

static func contact_points(qa,v,key:String)->void:
 const Gear={"cavalry":"lance","sovereign":"cleaver"}
 const Cast=preload("res://skills/retinue/follower.gd")
 if key=="coil":return preload("res://lab/retinue/kinematics.gd").grip(qa,v)
 if key not in Gear and key not in Cast.STRIKE_HEIGHT:return
 var worst:=.0
 var hits:=0
 var scene:Dictionary=v.orders.scene
 for i in scene.frames.size():
  if scene.frames[i].impacts.is_empty():continue
  v.draw_at(i/scene.hz)
  var mesh:String=Gear.get(key,BODIES[key])
  for hit in scene.frames[i].impacts:
   var actual:Vector3=v.orders.sockets[int(hit.slot)]
   qa.verify(rendered(v.bank,mesh,actual,key in Gear),"missing impact socket "+key)
   var goal:=Cast.ground(v.bank,hit.contact)+UP*float(Cast.STRIKE_HEIGHT.get(key,1.113))
   worst=maxf(worst,goal.distance_to(actual))
   hits+=1
 if hits:
  print("REACH ",key," command=",v.orders.mode," contacts=",hits," max=",worst)
  qa.verify(worst<.02,"reach "+key+" "+str(worst))

# Batch indices restart at zero in each detail level. Match the measured socket to the submitted geometry.
static func rendered(b,mesh:String,point:Vector3,weapon:bool)->bool:
 var name:="rite-"+mesh
 for id in [name,b.reduced[name]]:
  var list:MultiMesh=b.lists[id]
  for j in list.visible_instance_count:
   var xf:=list.get_instance_transform(j)
   var actual:=xf*UP
   if not weapon:
    var phase:=list.get_instance_custom_data(j).r
    actual=attach(b,mesh,xf,phase,"Beak" if mesh=="swallow" else "Head")
   if point.distance_to(actual)<.011:return true
 return false

static func check_far(qa,v,key:String,moment:float)->void:
 var extras:={"cavalry":["rider","lance"],"howdah":["siegebow","bolt"],"beacon":["lantern"],"sovereign":["cleaver"]}
 qa.route(KEY_C)
 v.world.zoom=54.
 v.world.camera_update()
 qa.sample(v,moment)
 var expected:int=v.orders.scene.tuning.count
 for part in [BODIES[key]]+extras.get(key,[]):
  var id:String="rite-"+part
  var far:String=v.bank.reduced[id]
  qa.verify(not v.bank.live[id] and v.bank.live[far]==expected,"distant formation "+key+" "+part)
 qa.route(KEY_C)

static func compare(qa,lab,v)->void:
 var where:float=v.player.seconds
 lab.act("focus3")
 qa.verify(v.orders.focus==3 and is_equal_approx(v.last_time,where),"paused target comparison")
 qa.route(KEY_3)
 qa.verify(v.orders.mode==2 and is_equal_approx(v.last_time,where),"paused order comparison")
 qa.route(KEY_COMMA)
 qa.verify(absf(v.last_time-where+1./60.)<.001,"single step back in rehearsal")
 qa.route(KEY_PERIOD)
 var frame:int=qa.sample(v,where)
 qa.route(KEY_SPACE)
 await qa.check_rate(lab,v)
 qa.route(KEY_SPACE)
 v.player.jump_to(where,v)
 qa.verify(qa.sample(v,where)==frame,"order history after resuming")
 for dark in [false,true]:
  lab.act("night")
  await qa.settled()
  qa.verify(v.dark==dark and qa.game.paused,"rehearsal lighting")
  qa.verify(v.orders.mode==2 and v.orders.focus==3,"order lost while changing light")
  qa.verify(is_equal_approx(v.last_time,where),"clock lost while changing light")

static func peak(track:AudioStreamWAV,at:float,span:float)->int:
 var pcm:=track.data
 var first:=maxi(0,roundi(at*track.mix_rate)*4)
 var high:=0
 for j in range(first,mini(pcm.size(),first+roundi(span*track.mix_rate)*4),62):
  high=maxi(high,absi(pcm.decode_s16(j)))
 return high
