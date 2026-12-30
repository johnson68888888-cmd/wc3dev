# A simulation can place an individual member at any pose. The same sockets serve single casts and long-lived pets.
extends "res://skills/retinue/craft.gd"
const BODIES={"bastion":"rhino","hunt":"panther","kitsune":"fox","coil":"serpent","cavalry":"charger",
 "howdah":"elephant","swift":"swallow","sovereign":"ossuary","beacon":"crane","ark":"kun"}
const SIZE={"bastion":4.23,"hunt":3.22,"kitsune":2.64,"coil":5.64,"cavalry":3.37,
 "howdah":5.51,"swift":2.12,"sovereign":5.63,"beacon":4.29,"ark":11.21}
const DRAW=.6/1.44
const BOLT=SIZE.howdah*.529*.719
const GROUND=["bastion","hunt","kitsune","cavalry","howdah","sovereign"]

# The lowest scale can be on either side of the loop as the tail unwraps.
static func coil_descent(b,action:String,phase:float,wound:float,motion:Vector4)->float:
 if wound<=.0:return .0
 var row:float=b.forms.time("serpent",action,phase)
 var mix:Vector4=b.forms.layers("serpent",motion)
 var floor_height:float=b.forms.socket("serpent","Floor",row,mix).y
 return clampf(floor_height*SIZE.coil,.0,.307*wound)

static func member(b,key:String,root:Transform3D,action:String,phase:float,show:float,mode:float,
 target:Vector3,lit:float,clock:float,motion:=Vector4.ZERO)->Vector3:
 var mesh:String=BODIES[key]
 var frame:=root.scaled_local(Vector3.ONE*SIZE[key])
 var u:=clampf(phase,0.,1.)
 var at:float=b.forms.time(mesh,action,u)
 var mix:Vector4=b.forms.layers(mesh,motion)
 b.forms.place(b,mesh,frame,at,show,lit,mode,mix)
 if key in GROUND:
  var width:=.27 if key=="sovereign" else .57
  shadow(b,root.origin,root.basis.z,frame.basis.z.length()*.62,show*.648,width)
 match key:
  "bastion","hunt":return attach(b,mesh,frame,at,"Head",mix)
  "swift":return attach(b,mesh,frame,at,"Beak",mix)
  "cavalry":return rider(b,frame,action,u,at,show,mode,lit,target,mix,motion)
  "howdah":return crossbow(b,frame,at,show,target,u if action=="Attack" else .0,lit,mix)
  "beacon":return lantern(b,frame,at,show,lit,clock,mix)
  "sovereign":return crown(b,frame,at,show,lit,u if action=="Attack" else .0,mix)
  "ark":return attach(b,"kun",frame,at,"Base",mix)
  "coil":return attach(b,"serpent",frame,at,"Spine0",mix)
 return root.origin

static func rider(b,horse:Transform3D,action:String,u:float,at:float,show:float,level:float,
 lit:float,target:Vector3,mix:Vector4,motion:Vector4)->Vector3:
 var saddle:=attach(b,"charger",horse,at,"Base",mix)
 var seat:=horse.scaled_local(Vector3.ONE*.531)
 seat.origin=saddle-seat.basis*Vector3(0.,.501,.029)
 var pose:float=b.forms.time("rider",action,u)
 var rider_mix:Vector4=b.forms.layers("rider",motion)
 b.forms.place(b,"rider",seat,pose,show,lit,.0,rider_mix)
 var grip:=attach(b,"rider",seat,pose,"Grip1",rider_mix)
 var lower:=clampf(level,.0,1.)
 var line:=seat.basis*Vector3(.069,1.21-1.35*lower,.62+.38*lower)
 var pole:=carry(grip,line,-seat.basis.x,horse.basis.z.length()*1.054,.287,.26)
 if action=="Attack" and target.is_finite():
  var thrust:=window(u,.263,.524,.554,.889)
  var close:=1.-smoothstep(.76,1.64,target.distance_to(pole*UP))
  pole=align_tip(pole,grip,pole*UP,target,thrust*close)
  var along:=clampf(grip.distance_to(target)-grip.distance_to(pole*UP),-.62,.36)
  pole.origin+=pole.basis.y.normalized()*along*thrust*close
 elif target.is_finite():
  var lock:=1.-smoothstep(.534,1.689,target.distance_to(pole*UP))
  pole=align_tip(pole,grip,pole*UP,target,lock*lower)
 b.forms.place(b,"lance",pole,.0,smoothstep(.413,.904,show),lit)
 return pole*UP

static func turret(b,frame:Transform3D,at:float,target:Vector3,recoil:float,mix:=Vector4.ZERO)->Transform3D:
 var deck:=attach(b,"elephant",frame,at,"Base",mix)
 var size:=frame.basis.z.length()*.529
 var axis:=frame.basis.z.normalized()
 if target.is_finite():
  var delta:=target-deck
  var angle:=atan2(delta.y,Vector2(delta.x,delta.z).length())
  angle-=asin(clampf(size*.19/maxf(.01,delta.length()),.0,.92))
  angle=clampf(angle,-1.159,.967)
  axis=Motion.direction(deck,target)*cos(angle)+UP*sin(angle)
 var base:=face(deck,axis,size)
 base.origin-=base.basis.z*(.281+.068*recoil)
 return base

# Match the physical arrowhead on the trigger frame to the first in-flight point. The bolt runs from -.5 to +.5.
static func bolt_tip(b,base:Transform3D,drawn:float)->Vector3:
 return attach(b,"siegebow",base,drawn,"Lock")+base.basis.z*.719

static func shoot(u:float)->float:
 var start:=.107
 if u<start:return u*(.27+.5*.73*u/start)/(1.-.365*start)
 return (u-.365*start)/(1.-.365*start)

static func crossbow(b,frame:Transform3D,at:float,show:float,target:Vector3,u:float,hot:float,
 mix:=Vector4.ZERO,load_amount:=1.)->Vector3:
 var recoil:=window(u,.6,.684,.702,.931)
 var base:=turret(b,frame,at,target,recoil,mix)
 var drawn:float=b.forms.time("siegebow","Attack",u)
 show=smoothstep(.467,.874,show)
 b.forms.place(b,"siegebow",base,drawn,show,hot)
 var tip:=bolt_tip(b,base,drawn)
 if u<.6 and show>.01:
  var arrow:=hold(tip,tip+base.basis.z,base.basis.z.length()*.719,.5)
  b.forms.place(b,"bolt",arrow,.0,show*load_amount,hot)
 elif u>=.6:
  var start:=base
  start.origin+=base.basis.z*.068*recoil
  tip=bolt_tip(b,start,b.forms.time("siegebow","Attack",.6))
  if u>.92:
   var rest:=hold(tip,tip+base.basis.z,base.basis.z.length()*.719,.5)
   b.forms.place(b,"bolt",rest,.0,show*load_amount*smoothstep(.92,1.,u),.0)
 return tip

static func edge(frame:Transform3D,grip:Vector3,phase:float)->Transform3D:
 var turn:=smoothstep(.0,.352,phase)-smoothstep(.37,.543,phase)
 var strike:=window(phase,.377,.534,.64,.953)
 var angle:=.79-1.57*turn+1.741*strike
 var axis:=Vector3(.63-.491*strike-.43*turn,cos(angle),sin(angle))
 return carry(grip,frame.basis*axis,-frame.basis.x,frame.basis.y.length()*.875,.185,1.55)

static func crown(b,frame:Transform3D,at:float,show:float,lit:float,phase:float,mix:Vector4)->Vector3:
 var grip:=attach(b,"ossuary",frame,at,"Grip1",mix)
 var blade:=edge(frame,grip,phase)
 b.forms.place(b,"cleaver",blade,.0,smoothstep(.53,.972,show),lit)
 var eyes:=attach(b,"ossuary",frame,at,"Crown",mix)
 if show>.78:
  for side in [-1,1]:
   var eye:Vector3=eyes+frame.basis.x*(side*.019)
   Glow.shine(b,eye,frame.basis.x.length()*.037,lit*show*1.16,SEA)
 return blade*UP

static func lantern(b,frame:Transform3D,at:float,show:float,lit:float,t:float,mix:Vector4)->Vector3:
 var beak:=attach(b,"crane",frame,at,"Beak",mix)
 var swing:=.246*sin(t*5.74)+.167*sin(t*2.877)
 var axis:=UP+frame.basis.z.normalized()*swing+frame.basis.x.normalized()*.137*cos(t*4.425)
 var lamp:=carry(beak,axis,frame.basis.x,frame.basis.y.length()*.197,.96,.33*sin(2.637*t))
 show=smoothstep(.421,.874,show)
 b.forms.place(b,"lantern",lamp,.0,show,lit)
 var centre:=lamp*(UP*.531)
 flash(b,centre,.82,IVORY,.42*show*(.83+lit))
 return centre

# Reconstruct a past foot plant from the contact phase and the world transform at that instant.
const FEET=["Haunch-1Paw","Haunch1Paw","Shoulder-1Paw","Shoulder1Paw"]
static func step_dust(b,key:String,root:Transform3D,foot:int,age:float,size:float,strength:float,dye:Color)->void:
 if age<.0 or age>.84 or strength<.003:return
 var mesh:String=BODIES[key]
 var mark:float=b.forms.specs[mesh].steps[foot]
 var phase:=fposmod(1.-mark,1.)
 var at:float=b.forms.time(mesh,"Walk",phase)
 var toe:=attach(b,mesh,root.scaled_local(Vector3.ONE*SIZE[key]),at,FEET[foot])
 footprint(b,toe,root.basis.z,age,size,strength,dye,foot)
