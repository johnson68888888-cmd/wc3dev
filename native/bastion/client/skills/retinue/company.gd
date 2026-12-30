# A simulation can place an individual member at any pose. The same sockets serve single casts and long-lived pets.
extends "res://skills/retinue/craft.gd"
const BODIES={"bastion":"rhino","hunt":"panther","kitsune":"fox","coil":"serpent","cavalry":"charger",
 "howdah":"elephant","swift":"swallow","sovereign":"ossuary","beacon":"crane","ark":"kun"}
const SIZE={"bastion":4.23,"hunt":3.22,"kitsune":2.64,"coil":5.64,"cavalry":3.37,
 "howdah":5.51,"swift":2.12,"sovereign":5.63,"beacon":4.29,"ark":11.21}
const BOW_SCALE=.529
const BOLT_LENGTH=.719
const RELEASE=.6
const DRAW=RELEASE/1.44
const BOLT=SIZE.howdah*BOW_SCALE*BOLT_LENGTH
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
  "howdah":return crossbow(b,frame,at,show,Vector3.INF if action=="Die" else target,
   u if action=="Attack" else .0,lit,mix)
  "beacon":return lantern(b,frame,at,show,lit,clock,mix)
  "sovereign":return crown(b,frame,at,show,lit,mix)
  "ark":return attach(b,"kun",frame,at,"Base",mix)
  "coil":return attach(b,"serpent",frame,at,"Spine0",mix)
 return root.origin

static func carriage(b,key:String,root:Transform3D,at:float,mix:Vector4)->Basis:
 var pin:=attach(b,key,root,at,"Base",mix)
 var z:Vector3=(attach(b,key,root,at,"Back",mix)-pin).normalized()
 var x:Vector3=(attach(b,key,root,at,"Top",mix)-pin).cross(z).normalized()
 return Basis(x,z.cross(x),z)

static func rider(b,horse:Transform3D,action:String,u:float,at:float,show:float,level:float,
 lit:float,target:Vector3,mix:Vector4,motion:Vector4)->Vector3:
 var saddle:=attach(b,"charger",horse,at,"Base",mix)
 var facing:=carriage(b,"charger",horse,at,mix)
 var seat:=Transform3D(facing.scaled_local(Vector3.ONE*(horse.basis.z.length()*.531)),saddle)
 seat.origin=saddle-seat.basis*Vector3(0.,.501,.029)
 var pose:float=b.forms.time("rider",action,u)
 var rider_mix:Vector4=b.forms.layers("rider",motion)
 var grip:=attach(b,"rider",seat,pose,"Grip1",rider_mix)
 var lower:=clampf(level,.0,1.)
 var line:=seat.basis*Vector3(.069,1.21-1.35*lower,.62+.38*lower)
 var pole:=carry(grip,line,-seat.basis.x,horse.basis.z.length()*1.054,.287,.26)
 if target.is_finite():
  var strike:=action=="Attack"
  var thrust:=window(u,.263,.524,.554,.889) if strike else lower
  var gap:=target.distance_to(pole*UP)
  var close:=1.-smoothstep(1.035,1.9,gap) if strike else 1.-smoothstep(.52,1.481,gap)
  var reach:=grip.distance_to(pole*UP)
  pole=align_tip(pole,grip,pole*UP,target,thrust*close)
  var along:=clampf(grip.distance_to(target)-reach,-.62,.51)
  pole.origin+=pole.basis.y.normalized()*along*thrust*close
 # Eight bits per axis leave room for the two gait weights and the flash.
 var oct:Vector2=(seat.basis.inverse()*pole.basis.y).normalized().octahedron_encode()
 var angle:=1+roundi(oct.x*255.)+256*roundi(oct.y*255.)
 b.forms.place(b,"rider",seat,pose,show,lit,angle,rider_mix)
 b.forms.place(b,"lance",pole,.0,smoothstep(.413,.904,show),lit)
 return pole*UP

static func turret(b,frame:Transform3D,at:float,target:Vector3,recoil:float,mix:=Vector4.ZERO)->Transform3D:
 var deck:=attach(b,"elephant",frame,at,"Base",mix)
 var size:=frame.basis.z.length()*BOW_SCALE
 # The carriage rolls with a fallen elephant. The live turret pivots about the same saddle.
 var base:Transform3D
 if target.is_finite():
  base=face(deck,target-deck-UP*(size*.2785),size)
 else:
  base=Transform3D(carriage(b,"elephant",frame,at,mix).scaled_local(Vector3.ONE*size),deck)
 base.origin-=base.basis.z*(.319+.039*recoil)
 return base

static func shoot(u:float)->float:
 var start:=.107
 if u<start:return u*(.27+.5*.73*u/start)/(1.-.365*start)
 return (u-.365*start)/(1.-.365*start)

static func crossbow(b,frame:Transform3D,at:float,show:float,target:Vector3,u:float,hot:float,
 mix:=Vector4.ZERO,load_amount:=1.)->Vector3:
 var recoil:=window(u,RELEASE,.684,.702,.931)
 var base:=turret(b,frame,at,target,recoil,mix)
 var drawn:float=b.forms.time("siegebow","Attack",u)
 show=smoothstep(.467,.874,show)
 b.forms.place(b,"siegebow",base,drawn,show,hot)
 if u<RELEASE:
  var arrow:=loaded(b,base,u)
  b.forms.place(b,"bolt",arrow,.0,show*load_amount,hot)
  return arrow*(UP*.5)
 # Preserve the point of release while the stock recoils. Reload from the relaxed string.
 if u>.92:
  b.forms.place(b,"bolt",loaded(b,base,u),.0,show*load_amount*smoothstep(.92,1.,u))
 base.origin+=base.basis.z*.039*recoil
 return loaded(b,base,RELEASE)*(UP*.5)

static func loaded(b,base:Transform3D,u:float)->Transform3D:
 var at:float=b.forms.time("siegebow","Attack",u)
 var nock:=attach(b,"siegebow",base,at,"Lock")
 return hold(nock,base*Vector3(.0,.2785,.653),base.basis.z.length()*BOLT_LENGTH,-.5)

static func edge(b,frame:Transform3D,at:float,mix:=Vector4.ZERO)->Transform3D:
 var grip:=attach(b,"ossuary",frame,at,"Grip1",mix)
 var y:Vector3=(attach(b,"ossuary",frame,at,"Edge",mix)-grip).normalized()
 # Roll with the swordsman. A world-up cross product reverses the edge as the sword passes overhead.
 var x:=y.cross(-frame.basis.x).normalized()
 var plate:=Basis(x,y,x.cross(y)).scaled_local(Vector3.ONE*frame.basis.y.length()*.875)
 return Transform3D(plate,grip-plate.y*.185)

static func crown(b,frame:Transform3D,at:float,show:float,lit:float,mix:Vector4)->Vector3:
 var blade:=edge(b,frame,at,mix)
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
