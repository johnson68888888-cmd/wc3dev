# A simulation can place an individual member at any pose. The same sockets serve single casts and long-lived pets.
extends "res://skills/retinue/craft.gd"
const BODIES={"bastion":"rhino","hunt":"panther","kitsune":"fox","coil":"serpent","cavalry":"charger",
 "howdah":"elephant","swift":"swallow","sovereign":"ossuary","beacon":"crane","ark":"kun"}
const SIZE={"bastion":4.23,"hunt":3.22,"kitsune":2.64,"coil":5.64,"cavalry":3.37,
 "howdah":5.51,"swift":2.12,"sovereign":5.63,"beacon":4.29,"ark":11.21}
const GROUND=["bastion","hunt","kitsune","cavalry","howdah","sovereign"]

static func member(b,key:String,root:Transform3D,action:String,phase:float,show:float,mode:float,
 target:Vector3,lit:float,clock:float)->Vector3:
 var mesh:String=BODIES[key]
 var frame:=root.scaled_local(Vector3.ONE*SIZE[key])
 var u:=clampf(phase,0.,1.)
 var at:float=b.forms.time(mesh,action,u)
 b.forms.place(b,mesh,frame,at,show,lit,mode)
 if key in GROUND:
  var width:=.27 if key=="sovereign" else .57
  shadow(b,root.origin,root.basis.z,frame.basis.z.length()*.62,show*.648,width)
 match key:
  "bastion","hunt":return attach(b,mesh,frame,at,"Head")
  "swift":return attach(b,mesh,frame,at,"Beak")
  "cavalry":return rider(b,frame,action,u,at,show,mode,lit,target)
  "howdah":return crossbow(b,frame,at,show,target,u if action=="Attack" else .0,lit)
  "beacon":return lantern(b,frame,at,show,lit,clock)
  "sovereign":return crown(b,frame,at,show,lit,u if action=="Attack" else .0)
  "ark":return attach(b,"kun",frame,at,"Base")
  "coil":return attach(b,"serpent",frame,at,"Spine0")
 return root.origin

static func rider(b,horse:Transform3D,action:String,u:float,at:float,show:float,level:float,
 lit:float,target:Vector3)->Vector3:
 var saddle:=attach(b,"charger",horse,at,"Base")
 var seat:=horse.scaled_local(Vector3.ONE*.531)
 seat.origin=saddle-seat.basis*Vector3(0.,.501,.029)
 var pose:float=b.forms.time("rider",action,u)
 b.forms.place(b,"rider",seat,pose,show,lit)
 var grip:=attach(b,"rider",seat,pose,"Grip1")
 var lower:=clampf(level,.0,1.)
 var line:=seat.basis*Vector3(.069,1.21-1.35*lower,.62+.38*lower)
 var pole:=hold(grip,grip+line,horse.basis.z.length()*1.054,.287,.26)
 if action=="Attack" and target.is_finite():
  var thrust:=window(u,.263,.524,.554,.889)
  var close:=1.-smoothstep(.76,1.64,target.distance_to(pole*UP))
  pole=align_tip(pole,grip,pole*UP,target,thrust*close)
  var along:=clampf(grip.distance_to(target)-grip.distance_to(pole*UP),-.62,.36)
  pole.origin+=pole.basis.y.normalized()*along*thrust*close
 elif target.is_finite():
  var lock:=1.-smoothstep(.33,1.481,target.distance_to(pole*UP))
  pole=align_tip(pole,grip,pole*UP,target,lock*lower)
 b.forms.place(b,"lance",pole,.0,show,lit)
 return pole*UP

static func turret(b,frame:Transform3D,at:float,target:Vector3,recoil:float)->Transform3D:
 var deck:=attach(b,"elephant",frame,at,"Base")
 var size:=frame.basis.z.length()*.529
 var z:=target-deck-UP*(size*.201) if target.is_finite() else frame.basis.z
 var base:=face(deck,z,size)
 base.origin-=base.basis.z*(.281+.061*recoil)
 return base

static func crossbow(b,frame:Transform3D,at:float,show:float,target:Vector3,u:float,hot:float)->Vector3:
 var base:=turret(b,frame,at,target,window(u,.6,.684,.702,.931))
 var size:=base.basis.z.length()
 var drawn:float=b.forms.time("siegebow","Attack",u)
 b.forms.place(b,"siegebow",base,drawn,show,hot)
 var nock:=attach(b,"siegebow",base,drawn,"Lock")
 var muzzle:=base*Vector3(.0,.201,.465)
 if u<.6 and show>.01:
  var axis:=muzzle-nock
  var arrow:=hold(nock,nock+axis,size*.719,-.5)
  b.forms.place(b,"bolt",arrow,.0,show,hot)
 return muzzle

static func edge(frame:Transform3D,grip:Vector3,phase:float)->Transform3D:
 var turn:=smoothstep(.0,.352,phase)-smoothstep(.37,.543,phase)
 var strike:=window(phase,.377,.534,.64,.953)
 var angle:=.79-1.57*turn+1.741*strike
 var axis:=Vector3(.63-.491*strike-.43*turn,cos(angle),sin(angle))
 return hold(grip,grip+frame.basis*axis,frame.basis.y.length()*.875,.185,1.55)

static func crown(b,frame:Transform3D,at:float,show:float,lit:float,phase:float)->Vector3:
 var grip:=attach(b,"ossuary",frame,at,"Grip1")
 var blade:=edge(frame,grip,phase)
 b.forms.place(b,"cleaver",blade,.0,smoothstep(.53,.972,show),lit)
 var eyes:=attach(b,"ossuary",frame,at,"Crown")
 if show>.78:
  for side in [-1,1]:
   var eye:Vector3=eyes+frame.basis.x*(side*.019)
   Glow.shine(b,eye,frame.basis.x.length()*.037,lit*show*1.16,SEA)
 return blade*UP

static func lantern(b,frame:Transform3D,at:float,show:float,lit:float,t:float)->Vector3:
 var beak:=attach(b,"crane",frame,at,"Beak")
 var swing:=.246*sin(t*5.74)+.167*sin(t*2.877)
 var axis:=UP+frame.basis.z.normalized()*swing+frame.basis.x.normalized()*.137*cos(t*4.425)
 var lamp:=hold(beak,beak+axis,frame.basis.y.length()*.197,.96,t*.46)
 b.forms.place(b,"lantern",lamp,.0,show,lit)
 var centre:=lamp*(UP*.531)
 flash(b,centre,.82,IVORY,.42*show*(.83+lit))
 return centre
