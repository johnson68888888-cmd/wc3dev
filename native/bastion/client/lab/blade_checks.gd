# Compare strip endpoints to independent draws of the weapon, including an out-of-order seek.
extends RefCounted
const Edge=preload("res://skills/edge_track.gd")
const Duel=preload("res://skills/riposte.gd")
const Mirage=preload("res://skills/mirage.gd")
const Arts=preload("res://skills/arts.gd")
const EPS=.0002

static func check(qa,view,cast)->void:
 var hit:float=view.row.hit
 var slash:float=hit+view.row.after[-1]
 history(qa,view,cast,slash,[.073,-.045,.0],Edge.FRAMES)
 event(qa,view,cast,slash)
 if view.key=="mirage":reflections(qa,view,cast,hit,slash)
 else:duel(qa,view,cast,hit,slash)

static func history(qa,view,cast,slash:float,offsets:Array,span:int)->void:
 var grip:Vector3=view.grips[-1] if view.key=="rift" else cast.pivot
 var worst:=.0
 for dt in offsets:
  var at:float=slash+dt
  var hash_at:int=qa.sample(view,at)
  var track:MultiMesh=view.bank.lists["edge-track"]
  var draws:=track.visible_instance_count
  qa.verify(draws>=span/4. and draws<=span,"missing arc "+view.key)
  var saved:={}
  for j in draws:
   var m:=track.get_instance_transform(j)
   var code:=track.get_instance_custom_data(j)
   var a:=roundi(span*code.r)
   var z:=roundi(span*code.g)
   qa.verify(z==a+1 and a>=0 and z<=span,"edge times")
   var other:=m.origin+m.basis.y
   if saved.has(a):qa.verify(saved[a][0].distance_to(m.origin)<.001,"discontinuous blade")
   saved[a]=[m.origin,m.origin+m.basis.x]
   saved[z]=[other,other+m.basis.z]
  for i in saved:
   view.draw_at(at-i*Edge.STEP)
   var sword:Transform3D=view.actor[0][1].transform
   worst=maxf(worst,saved[i][0].distance_to(sword*grip))
   worst=maxf(worst,saved[i][1].distance_to(sword*view.points[-1]))
  qa.verify(hash_at==qa.sample(view,at),"unrepeatable slash "+view.key)
 print("BLADE ",view.key," historical error=",worst)
 qa.verify(worst<.001,"detached edge "+view.key)

static func near_point(mesh:MultiMesh,point:Vector3)->int:
 var n:=0
 for i in mesh.visible_instance_count:
  if mesh.get_instance_transform(i).origin.distance_to(point)<.001:n+=1
 return n

static func contact(qa,view,layer:String,at:float,point:Vector3,count:int)->void:
 var mesh:MultiMesh=view.bank.lists[layer]
 view.draw_at(at-EPS)
 qa.verify(not near_point(mesh,point),view.key+" early "+layer+" at "+str(at))
 view.draw_at(at+EPS)
 qa.verify(near_point(mesh,point)==count,view.key+" misplaced "+layer+" at "+str(at))

static func duel(qa,view,cast,hit:float,slash:float)->void:
 contact(qa,view,"spall",hit,cast.marks[2],2)
 contact(qa,view,"spall",hit+view.row.after[0],cast.marks[3],1)
 contact(qa,view,"spall",slash,cast.marks[0],2)
 var at:=slash+Duel.LAND
 var mark:Vector3=view.bank.on_ground(view.goal+Vector3(3.39,0.,.521))
 contact(qa,view,"scuff",at,mark,2)
 view.draw_at(at)
 var centre:Vector3=cast.guard.transform*(Vector3.UP*.936)
 var above:=centre-mark
 qa.verify(Vector2(above.x,above.z).length()<.003 and absf(above.y-.205)<.002,"landing mark")
 for elapsed in [-.63,.31,.91,1.34,1.63,2.17]:
  view.draw_at(hit+elapsed)
  var opponent:Transform3D=view.bank.lists.foe_sword.get_instance_transform(0)
  var hilt:=opponent*Vector3(.0,.402,.0)
  var wrist:Vector3=cast.guard.transform*view.roles.at(cast.hands,cast.pose("incoming",elapsed))
  qa.verify(wrist.distance_to(hilt)<.002,"guard lost the sword")

static func reflections(qa,view,cast,hit:float,slash:float)->void:
 contact(qa,view,"cutthrough",slash,cast.marks[0],1)
 var weapon:Transform3D=view.actor[0][1].transform
 var hold:float=view.row.blade[1]
 view.draw_at(slash+hold-EPS)
 qa.verify(view.actor[0][1].transform.is_equal_approx(weapon),"thrust moves during hit stop")
 view.draw_at(slash+hold+.042)
 qa.verify(view.actor[0][1].position.distance_to(weapon.origin)>.27,"slow exit from thrust")
 for i in 3:
  var attack:float=hit+Arts.beat(view.row,i)
  contact(qa,view,"spall",attack,cast.marks[i],1)
  var ground:Vector3=view.bank.on_ground(cast.marks[i])
  qa.verify(view.targets[i].position.distance_to(ground)<.002,"early stagger")
  view.draw_at(attack+.129)
  qa.verify(view.targets[i].position.distance_to(ground)>.27,"late stagger")
  var dir:=Mirage.outward(view.goal,ground,Vector3.RIGHT)
  var dst:Vector3=view.bank.on_ground(ground+dir*Mirage.THROW)
  contact(qa,view,"scuff",slash+Mirage.fall_time(i),dst,1)
  qa.verify(view.targets[i].position.distance_to(dst)<.002,"split landing")

# Exercise the renderer's normal hero event route with both a recorded arc and no history.
static func event(qa,view,cast,slash:float)->void:
 view.draw_at(slash)
 var bank=view.world.visual.rites
 var weapon:Transform3D=view.actor[0][1].transform
 var cue:={"id":363,"key":"skill/"+view.key,"radius":view.row.radius,"points":cast.marks,
  "grip":weapon*(view.grips[-1] if view.key=="rift" else cast.pivot),
  "tip":weapon*view.points[-1],"blade_path":cast.path}
 var at:Vector3=view.actor[0][0].position
 for known in [true,false]:
  bank.begin()
  if not known:cue.erase("blade_path")
  qa.verify(bank.draw(cue,view.origin,view.goal,slash,view.row.life,at),"weapon event")
  bank.finish()
  var mesh:MultiMesh=bank.lists["edge-track"]
  qa.verify(mesh.visible_instance_count>0,"trail missing "+view.key)
  var strip:=mesh.get_instance_transform(0)
  qa.verify((strip.origin+strip.basis.x).distance_to(cue.tip)<.001,"tip override")
  if known:qa.verify((strip.origin+strip.basis.y).distance_to(cast.path[0])<.001,"lost history")
  else:qa.verify(strip.basis.y.length()<.001,"history leaked")
 bank.begin()
 bank.finish()
 qa.verify(bank.used==0 and not bank.active and not bank.overflow,"blade cleanup")
