# Shared aura passes. Only the material a character wears needs to be equipped.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Source=preload("res://skills/auras/source.gd")
const Bolt=preload("res://skills/leader.gd")
const Spirits=preload("res://skills/auras/spirits.gd")
const Order={"sunward":0,"verdure":1,"hoarfrost":2,"cinder":3,"dynamo":4,"tailwind":5,"sanguine":6,"haunting":7}
const CAP=48
const PATCHES=CAP*Source.COUNT
const UP=Vector3.UP
const Air=preload("res://skills/auras/air.gdshader")

static func setup(b,key:String)->void:
 if not b.lists.has("aura_soil"):
  b.layer("aura_soil",b.sheet(22,22),preload("res://skills/auras/soil.gdshader"),PATCHES,-5,b.sheet(8,8))
  b.layer("aura_air",b.parts(171),Air,CAP,6,b.parts(54))
 if key in ["hoarfrost","tailwind","haunting"] and not b.lists.has("aura_mist"):
  b.layer("aura_mist",b.parts(14),preload("res://skills/auras/mist.gdshader"),PATCHES,1)
 if key in ["hoarfrost","cinder"] and not b.lists.has("mantle_wind"):
  var wind=preload("res://skills/auras/mantle_wind.gdshader")
  b.layer("mantle_wind",b.bands(31,46,7),wind,CAP,3,b.bands(12,19,4))
 match key:
  "sunward":
   var shield=preload("res://skills/auras/sunward.gdshader")
   b.layer("sunward",b.bands(4,27,21),shield,CAP,2,b.bands(4,9,8))
   b.layer("sunbeam_dust",b.bands(53,12,3),preload("res://skills/auras/rays.gdshader"),CAP,3,b.bands(19,6))
  "verdure":
   var leaves=preload("res://skills/auras/verdure.gdshader")
   b.layer("verdure",b.bands(117,11,6),leaves,PATCHES,0,b.bands(52,5,2))
   b.layer("catkins",b.bands(36,38,2),preload("res://skills/auras/sap.gdshader"),CAP,4,b.bands(14,19))
  "hoarfrost":ice(b)
  "cinder":
   b.layer("cinder",b.bands(17,21,5),preload("res://skills/auras/cinder.gdshader"),PATCHES,2,b.bands(7,12,2))
   b.layer("cinder_rock",b.bands(17,9,5),preload("res://skills/auras/coal.gdshader"),PATCHES)
   b.layer("ash_cloud",b.parts(12),preload("res://skills/auras/ash.gdshader"),PATCHES,3,b.parts(5))
   b.layer("vent_sparks",b.parts(68),Air,PATCHES,6,b.parts(7))
  "dynamo":
   b.layer("dynamo",b.parts(1),preload("res://skills/auras/dynamo.gdshader"),CAP*3,4)
   b.layer("aura_corona",b.bands(14,28,3),preload("res://skills/auras/corona.gdshader"),CAP*6,4)
  "tailwind":
   b.layer("slip",b.bands(31,74,3),preload("res://skills/auras/gusts.gdshader"),CAP,2,b.bands(14,35))
   b.layer("tailwind",b.bands(48,18,6),preload("res://skills/auras/tailwind.gdshader"),CAP,3,b.bands(19,9,2))
  "sanguine":
   var blood=preload("res://skills/auras/sanguine.gdshader")
   b.layer("sanguine",b.bands(4,51,8),blood,PATCHES,3,b.bands(2,29,4))
   b.layer("seep",b.bands(4,26,6),preload("res://skills/auras/seep.gdshader"),PATCHES,-4)
   b.layer("beading",b.parts(36),preload("res://skills/auras/beading.gdshader"),PATCHES,4,b.parts(12))
  "haunting":Spirits.setup(b,CAP)

static func ice(b)->void:
 var frost=preload("res://skills/auras/hoarfrost.gdshader")
 b.layer("hoarfrost",b.bands(180,5,4),frost,PATCHES,0,b.bands(60,4,3))
 b.layer("flurries",b.parts(37),preload("res://skills/auras/flurries.gdshader"),CAP,2,b.parts(12))

# Keep the fog on the same patch as the ice or dust, including where only a cooling field is visible.
static func deposit(b,last:Vector3,soil:Basis,kind:int,t:float,mean:float,strength:float)->void:
 var code:=Color(kind,t,mean/strength,strength)
 b.emit("aura_soil",last,soil,code)
 if not b.distant and kind in [2,5,7]:b.emit("aura_mist",last,soil,code)

# Pack a radius and the live recipient offset in a triangular basis. A stationary root survives every seek.
static func return_flow(b,here:Vector3,receiver:Vector3,r:float,t:float,seed:int,k:float)->void:
 var delta:=receiver-here
 if k<=.0001 or delta.length_squared()>r*r*8.41:return
 k*=1.-smoothstep(1.63,2.89,delta.length()/r)
 var axes:=Basis(Vector3(r,delta.y,delta.x),Vector3(.0,r,delta.z),Vector3(.0,.0,r))
 var period:float=Book.AURAS.sanguine.period
 var code:=Color((t-Book.aura_data.preview.hit)/period,t,seed%347,k)
 b.emit("sanguine",here,axes,code)
 b.emit("beading",here,axes,code)
 if not b.distant:b.emit("seep",here,axes,code)

static func trail(b,owner:Source,kind:int,r:float,t:float,stop:float,centre:Vector3,k:float)->void:
 var axes:=Basis.from_scale(Vector3.ONE*r)
 var soil:=Basis.from_scale(Vector3(r,1.,r))
 var last:=Vector3.INF
 var strength:=.0
 var mean:=.0
 var far:bool=b.distant
 var eye:Vector3=b.world.cam.position
 var bounds:=Basis.from_scale(Vector3.ONE*r*1.47)
 for i in range(owner.first,owner.last+1):
  var born:=i*Source.STEP
  if stop>=0. and born>=stop:break
  var age:=(t-born)/Source.COOL
  if age<=0. or age>=1.:continue
  var here:=owner.marks[i%Source.COUNT]
  if here!=last and here.distance_squared_to(centre)>r*r*2.25 and b.outside(here+UP*(r*.51),bounds):continue
  var power:=smoothstep(.0,.23,age)*(1.-smoothstep(.43,1.,age))
  # Merge consecutive stamps under stationary feet while keeping the individual buds, ice and flames.
  if last!=here and strength>0.:
   deposit(b,last,soil,kind,t,mean,strength)
   mean=.0
   strength=.0
  if here!=last:b.distant=eye.distance_squared_to(here)>1521.
  # The upright column stores the offset to the moving bearer. Neither patch origin follows it.
  if kind==2 or kind==3:
   var delta:=owner.previous-here
   axes.y=Vector3(delta.x,r,delta.z)
   soil.y=Vector3(delta.x,1.,delta.z)
  last=here
  mean+=power*age
  strength+=power
  if kind==6 and centre.is_finite():
   return_flow(b,here,centre,r,t,owner.seed+79*i,k*power)
  elif kind>=1 and kind<=3:
   var data:=Color(age,t,(owner.seed+79*i)%293,power)
   b.emit(owner.key,here,axes,data)
   if kind==3:
    if not b.distant:b.emit("cinder_rock",here,axes,data)
    b.emit("ash_cloud",here,axes,data)
    b.emit("vent_sparks",here,axes,Color(kind,age,data.b,power))
 if strength>0.:deposit(b,last,soil,kind,t,mean,strength)
 b.distant=far

static func draw(b,owner:Source,p:Vector3,r:float,t:float,stop:float)->void:
 var key:=owner.key
 var row:Dictionary=Book.AURAS[key]
 var kind:int=Order[key]
 var k:=smoothstep(.0,Book.aura_data.preview.hit,t)
 if stop>=.0:k*=1.-smoothstep(stop,stop+.73,t)
 var behind:bool=b.outside(p+UP*(r*.69),Basis.from_scale(Vector3.ONE*r*1.84))
 trail(b,owner,kind,r,t,stop,Vector3.INF if behind else p,k)
 if k<=.001 or behind:return
 var axes:=Basis.from_scale(Vector3.ONE*r)
 var beat:=.5+.5*cos(TAU*(t-Book.aura_data.preview.hit)/float(row.period))
 if owner.reduced:beat=.24
 if key!="cinder":b.emit("aura_air",p,axes,Color(kind,t,owner.seed%347,k))
 if kind in [2,3]:b.emit("mantle_wind",p,axes,Color(kind,t,owner.seed%347,k))
 var code:=Color((t-Book.aura_data.preview.hit)/float(row.period),t,owner.seed%347,k)
 match key:
  "haunting":Spirits.draw(b,p,r,t,k)
  "verdure":b.emit("catkins",p,axes,code)
  "hoarfrost":b.emit("flurries",p,axes,code)
  "dynamo":electric(b,p,r,t,k,row.period,owner.reduced)
  "cinder","sanguine":pass
  _:
   b.emit(key,p,axes,code)
   match key:
    "sunward":b.emit("sunbeam_dust",p,axes,code)
    "tailwind":b.emit("slip",p,axes,code)
 if not b.distant:
  var strength:=.36+.21*beat if kind in [2,3] else .87+.58*beat
  b.lamp(p,Color(row.light)*b.tint,r*1.44,strength*k)

static func pole(i:int,r:float,t:float,seed:int)->Vector3:
 var a:=i*TAU/3.+seed*.13+1.52*t+.134*sin(t*2.6+i)
 var radial:=.67+.093*sin(t*2.1+i*2.12)
 return Vector3(sin(a)*radial,.418+.186*cos(t*2.64+i*2.71),cos(a)*radial)*r

static func electric(b,p:Vector3,r:float,t:float,k:float,period:float,quiet:bool)->void:
 var seed:int=b.salt%347
 var phase:float=(t-Book.aura_data.preview.hit)*3./period
 for i in 3:
  var a:=p+pole(i,r,t,seed)
  var z:=p+pole((i+1)%3,r,t,seed)
  var surge:=exp(-absf(wrapf(phase-i,-1.5,1.5))*4.13)
  var age:=.0 if quiet else t*5.+i*.61
  if quiet:surge=.14
  var id:=seed+i+floori(age)*13
  var power:=.29+.71*surge
  var code:=Color(i,t,surge,k*(.58 if quiet else 1.))
  b.emit("dynamo",a,Basis.from_scale(Vector3.ONE*r*.59),code)
  if not b.distant:b.emit("aura_corona",a,Basis.from_scale(Vector3.ONE*r),code)
  Bolt.strike(b,a,z,r*(.007+.005*surge),t,power*k,id,.59)
  if b.distant and surge<.4:continue
  var ground:Vector3=b.on_ground(p+(a-p)*1.26)
  Bolt.strike(b,a,ground,r*.01,t,k*(.48+surge),43+id,1.16)
  if not b.distant:
   code.r+=3.
   b.emit("aura_corona",ground,Basis.from_scale(Vector3.ONE*r),code)
