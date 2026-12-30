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
 var first:float=row.after[0]+Rewind.GATHER
 for i in 73:
  var t:=lerpf(first,row.after[1],i/72.)
  var u:=Rewind.elapsed(t)/Rewind.Book.RUN
  qa.verify(u<=last and u>=.0,"rewind ran forward")
  last=u
  view.draw_at(row.hit+lerpf(row.launch,.0,u))
  var foot:Vector3=view.actor[0][0].position
  view.draw_at(row.hit+t)
  worst=maxf(worst,foot.distance_to(view.actor[0][0].position))
 cast.marks.clear()
 standstill(qa,view)
 rush(qa,view)
 motion(qa,view)
 breakage(qa,view)
 view.draw_at(row.hit+first+.002)
 qa.verify(not view.bank.lists.shrapnel.visible_instance_count,"shattered armour left behind")
 print("REWIND curved track error=",worst)
 qa.verify(worst<.002,"lost recorded route")
 view.draw_at(row.hit+row.after[-1])
 qa.verify(view.actor[0][0].position.distance_to(view.origin)<.002,"lost origin")

# Between the blow and the first tooth nothing moves but the draining colour. The clock stirs before the body.
static func standstill(qa,view)->void:
 var row:Dictionary=view.row
 var list:Dictionary=view.bank.lists
 var seen:=func(t:float)->Array:
  view.draw_at(row.hit+t)
  return [view.actor[0][0].transform,view.world.cam.transform,list.shrapnel.get_instance_custom_data(0),
   list.dial.get_instance_transform(0),list.minute.get_instance_transform(0)]
 var held:Array=seen.call(row.arrest+.0004)
 qa.verify(held==seen.call(row.notch[0]-.0004),"something moved while time stood still")
 var pulled:Array=seen.call(row.after[0]-.0004)
 qa.verify(held.slice(0,4)==pulled.slice(0,4),"the body moved before the clock released it")
 qa.verify(held[4]!=pulled[4],"the hands never took up the pull")

# The way back is one stroke that only gathers speed, several times as fast as the run out.
static func rush(qa,view)->void:
 var row:Dictionary=view.row
 var last:=.0
 var before:=.0
 for i in range(1,28):
  var now:=Rewind.travel(lerpf(row.after[0],row.after[1],i/27.))
  qa.verify(now-before>last,"the return slowed down on the way")
  last=now-before
  before=now
 qa.verify(row.after[1]-row.after[0]<-.4*row.launch,"the return is no faster than the run")
 for t in [row.after[1]+.07,row.after[1]+.074]:
  qa.verify(absf(wrapf(Rewind.hands(t),-PI,PI))<.02,"the hands missed twelve")

# Every piece starts exactly where the whole dial stood, and nothing is left at the end.
static func breakage(qa,view)->void:
 var row:Dictionary=view.row
 var list:Dictionary=view.bank.lists
 var crack:float=row.hit+row.after[1]+row.crack
 view.draw_at(crack-.0004)
 var whole:Transform3D=list.dial.get_instance_transform(0)
 view.draw_at(crack+.0004)
 qa.verify(list.dialbreak.visible_instance_count==Clock.PIECES,"pieces of the dial are missing")
 qa.verify(not list.dial.visible_instance_count,"the dial is drawn whole and broken")
 # The case turns with the camera, which moves a little in the time between the two samples.
 var gap:=.0
 for i in Clock.PIECES:
  var bit:Transform3D=list.dialbreak.get_instance_transform(i)
  for corner in [Vector3.ZERO,Vector3.RIGHT,Vector3.UP]:gap=maxf(gap,(bit*corner).distance_to(whole*corner))
 print("CLOCK whole to pieces=",gap)
 qa.verify(gap<.01,"the dial jumped as it broke")
 view.draw_at(crack+Clock.GONE)
 qa.verify(not list.dialbreak.visible_instance_count,"pieces of the dial left behind")

static func bearing(xf:Transform3D)->float:
 return atan2(xf.basis.x.y,xf.basis.x.x)

static func motion(qa,view)->void:
 var row:Dictionary=view.row
 var times:=[.013,row.arrest,row.notch[0]+.011,row.after[0]-.031,row.after[1]+.03]
 for i in 13:times.append(lerpf(row.after[0],row.after[1],(i+.5)/13.))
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
  var delta:=wrapf(bearing(hand)-bearing(hour)*12.,-PI,PI)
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
