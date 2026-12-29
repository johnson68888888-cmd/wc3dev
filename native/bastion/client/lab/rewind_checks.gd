# Check the running gear on independent seeks. Angles are measured from the dial relative to twelve o'clock.
extends RefCounted
const Rewind=preload("res://skills/rewind.gd")
const Clock=Rewind.Clock

static func check(qa,view,cast)->void:
 var row:Dictionary=view.row
 var worst:=.0
 cast.marks.append(view.origin.lerp(view.goal,.41)+Vector3.BACK*1.8)
 cast.marks.append(view.origin.lerp(view.goal,.61)+Vector3.FORWARD*1.6)
 var last:=1.
 for i in 73:
  var t:=lerpf(row.after[0],row.after[1],i/72.)
  var u:=Rewind.elapsed(t)/Rewind.Book.RUN
  qa.verify(u<=last and u>=.0,"rewind ran forward")
  last=u
  view.draw_at(row.hit+lerpf(row.launch,.0,u))
  var foot:Vector3=view.actor[0][0].position
  view.draw_at(row.hit+t)
  worst=maxf(worst,foot.distance_to(view.actor[0][0].position))
 cast.marks.clear()
 holds(qa,view)
 motion(qa,view)
 view.draw_at(row.hit+.137)
 var part:MultiMesh=view.bank.lists.shrapnel
 var age:=part.get_instance_custom_data(0).r
 view.draw_at(row.hit+row.after[0]-.137)
 qa.verify(absf(part.get_instance_custom_data(0).r-age)<.0001,"shrapnel did not reverse")
 view.draw_at(row.hit+row.after[0]+.002)
 qa.verify(not part.visible_instance_count,"shattered armour left behind")
 print("REWIND curved track error=",worst)
 qa.verify(worst<.002,"lost recorded route")
 view.draw_at(row.hit+row.after[-1])
 qa.verify(view.actor[0][0].position.distance_to(view.origin)<.002,"lost origin")

static func holds(qa,view)->void:
 var row:Dictionary=view.row
 var track:Array=row["return"]
 var from:float=row.arrest
 for i in track.size():
  var to:float=track[i][0]
  if i==0:to-=row.arrest
  var a:float=row.hit+from+.0004
  var b:float=row.hit+to-.0004
  qa.verify(b>a and qa.sample(view,a)==qa.sample(view,b),"moving clock during hold "+str(i))
  var frame:Transform3D=view.bank.lists.minute.get_instance_transform(0)
  var pose:Transform3D=view.actor[0][0].transform
  var eye:Transform3D=view.world.cam.transform
  view.draw_at(a)
  qa.verify(eye==view.world.cam.transform,"camera drifting during hold")
  qa.verify(pose==view.actor[0][0].transform,"pose drifted at stop")
  from=track[i][1]
  view.draw_at(row.hit+from)
  qa.verify(frame!=view.bank.lists.minute.get_instance_transform(0),"minute hand stuck")

static func bearing(xf:Transform3D)->float:
 return atan2(xf.basis.x.y,xf.basis.x.x)

static func motion(qa,view)->void:
 var row:Dictionary=view.row
 var times:=[-.31,row.arrest,.0,row.after[0]-.031]
 for step in row["return"]:
  for u in [.671,.071,.331,.93]:times.append(lerpf(step[0],step[1],u))
 var list:Dictionary=view.bank.lists
 var worst:=.0
 for t in times:
  view.draw_at(row.hit+t)
  var root:Transform3D=list.dial.get_instance_transform(0)
  qa.verify(list.crystal.get_instance_transform(0)==root,"clock crystal slipped")
  var inv:=root.affine_inverse()
  var cog:Transform3D=inv*list["cog-32"].get_instance_transform(0)
  var hand:Transform3D=inv*list.minute.get_instance_transform(0)
  var hour:Transform3D=inv*list.hour.get_instance_transform(0)
  var delta:=wrapf(bearing(hand)+.948-(bearing(hour)-1.042)*12.,-PI,PI)
  qa.verify(absf(delta)<.00005,"hour and minute lost sync")
  for i in Clock.WHEELS.size():
   var teeth:int=Clock.WHEELS[i]
   var wheel:MultiMesh=list["cog-"+str(teeth)]
   var xf:=inv*wheel.get_instance_transform(i/2)
   var arm:=xf.origin-cog.origin
   var phi:=atan2(-arm.x,arm.y)
   qa.verify(absf(arm.z)<.00001,"cogs on different planes")
   qa.verify(absf(arm.length()-Clock.pivot(i).length())<.0001,"gear centres separated")
   var phase:=(phi-bearing(cog))*Clock.CENTRE+(phi+PI-bearing(xf))*teeth
   worst=maxf(worst,absf(wrapf(phase,0.,TAU)-PI))
 print("CLOCK gear samples=",times.size()*Clock.WHEELS.size()," tooth phase error=",worst)
 qa.verify(worst<.001,"cogs intersect during the reversal")
