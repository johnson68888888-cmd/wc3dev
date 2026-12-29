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
 match key:
  "sunward":
   var shield=preload("res://skills/auras/sunward.gdshader")
   b.layer("sunward",b.bands(4,27,21),shield,CAP,2,b.bands(4,9,8))
   b.layer("sunbeam_dust",b.bands(53,12,3),preload("res://skills/auras/rays.gdshader"),CAP,3,b.bands(19,6))
  "verdure":
   var leaves=preload("res://skills/auras/verdure.gdshader")
   b.layer("verdure",b.bands(81,9,4),leaves,PATCHES,0,b.bands(36,5,2))
   b.layer("catkins",b.bands(36,38,2),preload("res://skills/auras/sap.gdshader"),CAP,4,b.bands(14,19))
  "hoarfrost":ice(b)
  "cinder":
   b.layer("cinder",b.bands(17,21,5),preload("res://skills/auras/cinder.gdshader"),PATCHES,2,b.bands(7,12,2))
   b.layer("ash_cloud",b.parts(12),preload("res://skills/auras/ash.gdshader"),PATCHES,3,b.parts(5))
   b.layer("vent_sparks",b.parts(68),Air,PATCHES,6,b.parts(7))
  "dynamo":b.layer("dynamo",b.parts(1),preload("res://skills/auras/dynamo.gdshader"),CAP*3,4)
  "tailwind":
   b.layer("slip",b.bands(31,74,3),preload("res://skills/auras/gusts.gdshader"),CAP,2,b.bands(14,35))
   b.layer("tailwind",b.bands(48,18,6),preload("res://skills/auras/tailwind.gdshader"),CAP,3,b.bands(19,9,2))
  "sanguine":
   var blood=preload("res://skills/auras/sanguine.gdshader")
   b.layer("sanguine",b.bands(15,57,7),blood,CAP,3,b.bands(8,33,4))
   b.layer("beading",b.parts(169),preload("res://skills/auras/beading.gdshader"),CAP,4,b.parts(61))
  "haunting":Spirits.setup(b,CAP)

static func ice(b)->void:
 var mesh=b.world.mesh_for("iceSpire")
 var frost=preload("res://skills/auras/hoarfrost.gdshader")
 var blocks=preload("res://skills/debris.gd")
 var full=blocks.block(b.world,["iceSpire"],12)
 b.layer("hoarfrost",full,frost,PATCHES,0,blocks.block(b.world,["iceSpire"],5))
 var mat:ShaderMaterial=b.batches.hoarfrost.material_override
 mat.set_shader_parameter("paint",b.world.picture("iceSpire"))
 mat.set_shader_parameter("samples",b.samples)
 mat.set_shader_parameter("half_height",mesh.get_aabb().size.y*.5)
 b.layer("flurries",b.parts(37),preload("res://skills/auras/flurries.gdshader"),CAP,2,b.parts(12))

static func trail(b,owner:Source,kind:int,r:float,t:float,stop:float,centre:Vector3)->void:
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
   b.emit("aura_soil",last,soil,Color(kind,t,mean/strength,strength))
   mean=.0
   strength=.0
  if here!=last:b.distant=eye.distance_squared_to(here)>1521.
  last=here
  mean+=power*age
  strength+=power
  if kind>=1 and kind<=3:
   var data:=Color(age,t,(owner.seed+79*i)%293,power)
   b.emit(owner.key,here,axes,data)
   if kind==3:
    b.emit("ash_cloud",here,axes,data)
    b.emit("vent_sparks",here,axes,Color(kind,age,data.b,power))
 if strength>0.:b.emit("aura_soil",last,soil,Color(kind,t,mean/strength,strength))
 b.distant=far

static func draw(b,owner:Source,p:Vector3,r:float,t:float,stop:float)->void:
 var key:=owner.key
 var row:Dictionary=Book.AURAS[key]
 var kind:int=Order[key]
 var k:=smoothstep(.0,Book.aura_data.preview.hit,t)
 if stop>=.0:k*=1.-smoothstep(stop,stop+.73,t)
 var behind:bool=b.outside(p+UP*(r*.69),Basis.from_scale(Vector3.ONE*r*1.84))
 trail(b,owner,kind,r,t,stop,Vector3.INF if behind else p)
 if k<=.001 or behind:return
 var axes:=Basis.from_scale(Vector3.ONE*r)
 var beat:=.5+.5*cos(TAU*(t-Book.aura_data.preview.hit)/float(row.period))
 if owner.reduced:beat=.24
 if key!="cinder":b.emit("aura_air",p,axes,Color(kind,t,owner.seed%347,k))
 var code:=Color((t-Book.aura_data.preview.hit)/float(row.period),t,owner.seed%347,k)
 match key:
  "haunting":Spirits.draw(b,p,r,t,k)
  "verdure":b.emit("catkins",p,axes,code)
  "hoarfrost":b.emit("flurries",p,axes,code)
  "dynamo":electric(b,p,r,t,k,row.period,owner.reduced)
  "cinder":pass
  _:
   b.emit(key,p,axes,code)
   match key:
    "sunward":b.emit("sunbeam_dust",p,axes,code)
    "tailwind":b.emit("slip",p,axes,code)
    "sanguine":b.emit("beading",p,axes,code)
 if not b.distant:b.lamp(p,Color(row.light)*b.tint,r*1.44,(.87+.58*beat)*k)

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
  b.emit("dynamo",a,Basis.from_scale(Vector3.ONE*r*.59),Color(i,t,surge,k*(.58 if quiet else 1.)))
  Bolt.strike(b,a,z,r*(.007+.005*surge),t,power*k,id,.59)
  if b.distant and surge<.4:continue
  var ground:Vector3=b.on_ground(p+(a-p)*1.26)
  Bolt.strike(b,a,ground,r*.01,t,k*(.48+surge),43+id,1.16)
