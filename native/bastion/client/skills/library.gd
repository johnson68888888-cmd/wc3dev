# Reusable visual casts. No references to actors, UI, input or combat rules.
extends "res://skills/pool.gd"
const Source=preload("res://skills/auras/source.gd")
const Aura=preload("res://skills/auras/field.gd")
const Flight=preload("res://skills/flight/wings.gd")
const Quake=preload("res://skills/quake.gd")
const Gravity=preload("res://skills/gravity.gd")
const Aegis=preload("res://skills/aegis.gd")
const Bloom=preload("res://skills/bloom.gd")
const Sunshot=preload("res://skills/sunshot.gd")
const Chains=preload("res://skills/chains.gd")

const FAMILIES={"quake":Quake,"gravity":Gravity,"aegis":Aegis,"bloom":Bloom,"sunshot":Sunshot,"chains":Chains}
const ENSEMBLE={
 "tempest":preload("res://skills/tempest.gd"),
 "glacier":preload("res://skills/glacier.gd"),
 "firestorm":preload("res://skills/firestorm.gd"),
 "gate":preload("res://skills/gate.gd"),
 "briar":preload("res://skills/briar.gd"),
 "rift":preload("res://skills/rift.gd"),
 "seraph":preload("res://skills/seraph.gd"),
 "bloodmoon":preload("res://skills/bloodmoon.gd")
}
const ACTS={
 "mirage":preload("res://skills/mirage.gd"),
 "glaive":preload("res://skills/glaive.gd"),
 "riposte":preload("res://skills/riposte.gd"),
 "brand":preload("res://skills/brand.gd"),
 "miasma":preload("res://skills/miasma.gd"),
 "salvo":preload("res://skills/salvo.gd"),
 "banner":preload("res://skills/banner.gd"),
 "rewind":preload("res://skills/rewind.gd"),
 "phoenix":preload("res://skills/phoenix.gd")
}
const Spectres=preload("res://skills/doubles.gd")
var forms:=preload("res://skills/retinue/forms.gd").new()
var doubles:={}
var image_set:=""
var release_points:=PackedVector3Array()
var blade_path:=PackedVector3Array()
var equipped:={}
var detail_limit:=.0
var reserved:=false

# Register a skinned body and its separately bound equipment. The two ranges are inclusive VAT frame numbers.
func bind_echo(tag:String,parts:Array,attack:Vector2,run:Vector2,turn:=.0,
 edge:=Spectres.TIP,contact:=Spectres.STRIKE)->void:
 if tag.is_empty():return
 Spectres.bind_parts(self,tag,parts,attack,run,turn,edge,contact)

func prepare(host)->void:
 await super.prepare(host)
 if sea:
  for key in FAMILIES:equip(key)
  for key in ENSEMBLE:equip(key)
  for key in ACTS:equip(key)

# The showcase loads the whole catalogue. Heroes can preload just their own selection at spawn.
func equip(key:String)->void:
 if equipped.has(key):return
 if key in Book.ROWS and Book.ROWS[key].has("section"):
  if not lists.has("filament"):preload("res://skills/filament.gd").setup(self)
  if not lists.has("arcstroke"):preload("res://skills/arts.gd").common(self)
  preload("res://skills/retinue/score.gd").setup(self,key)
 elif key in FAMILIES or key in ENSEMBLE or key in ACTS:
  if not lists.has("filament"):preload("res://skills/filament.gd").setup(self)
  if key in ACTS:
   if not lists.has("arcstroke"):preload("res://skills/arts.gd").common(self)
   ACTS[key].setup(self)
  elif key in ENSEMBLE:await ENSEMBLE[key].setup(self)
  else:FAMILIES[key].setup(self)
 elif key in Flight.Score.rows:Flight.setup(self,key)
 elif key=="tide" and not sea:preload("res://skills/tide.gd").setup(self)
 elif key in Book.AURAS:Aura.setup(self,key)
 elif not Book.ROWS.has(key):return
 equipped[key]=true

# Create once for a bearer, then submit between begin and finish for as long as the field is visible.
func source(key:String,id:int,path:=Callable())->Source:
 if key not in Book.AURAS:return null
 equip(key)
 return Source.new(key,id,on_ground,path)

func aura(owner:Source,position:Vector3,radius:float,seconds:float,color:=Color.WHITE,stop:=-1.)->void:
 if not owner or seconds<0. or radius<=0. or not position.is_finite():return
 if not is_finite(seconds) or not is_finite(radius):return
 if stop>=0. and seconds>=stop+Source.COOL:return
 owner.record(position,seconds)
 var p:=on_ground(position)
 distant=world.cam.position.distance_squared_to(p)>1521.
 salt=owner.seed
 tint=color
 Aura.draw(self,owner,p,radius,seconds,stop)

# The socket is in world space, with +Z forward. Keep anchor fixed while a burst leaves marks on the terrain.
func wing(key:String,back:Transform3D,seconds:float,span:=1.,mode:=0,id:=0,
 anchor:=Transform3D(Basis.IDENTITY,Vector3.INF),color:=Color.WHITE)->void:
 Flight.draw(self,key,back,seconds,span,mode,id,anchor,color)

func begin()->void:
 super.begin()
 detail_limit=.0
 reserved=false

# Preserve full detail for the first visible midrange cast. Under load, use the existing lighter meshes where
# a 3 cm fragment would project to less than two pixels. The allocation starts over on every redraw.
func use_lod(at:Vector3,r:float)->bool:
 var eye:Camera3D=world.cam
 var from_target:=eye.position-at
 if from_target.length_squared()>39.*39.:return true
 if detail_limit==.0:
  var height:=eye.get_viewport().get_visible_rect().size.y
  detail_limit=.0075*height*eye.get_camera_projection().y.y
 if from_target.dot(eye.basis.z)<=detail_limit:return false
 if reserved:return true
 reserved=not outside(at,Basis.from_scale(Vector3.ONE*r))
 return false

func cast(key:String,origin:Vector3,target:Vector3,radius:float,seconds:float,event_id:int,
 color:=Color.WHITE,impact:=-1.,grip:=Vector3.INF,tip:=Vector3.INF,points:=PackedVector3Array(),
 echo:="",launches:=PackedVector3Array(),path:=PackedVector3Array())->void:
 if seconds<0. or radius<=0. or not Book.ROWS.has(key):return
 var row:Dictionary=Book.ROWS[key]
 var age:=Book.age(row,seconds,impact)
 if age>=row.life:return
 equip(key)
 var p:=on_ground(origin)
 var q:=on_ground(target)
 var t:float=age-row.hit
 # The bird rises and lands at the caster. Its aim can be on the opposite side of the map.
 distant=use_lod(p if key=="phoenix" else q,radius)
 salt=posmod(event_id,65521)
 tint=color
 image_set=echo if doubles.has(echo) else ""
 blade_path=path
 if row.has("section"):
  preload("res://skills/retinue/score.gd").draw(self,key,p,q,radius,t,grip,tip,points)
  return
 if key in ACTS:
  release_points=launches
  ACTS[key].cast(self,p,q,radius,t,grip,tip,points)
  return
 match key:
  "pillar":preload("res://skills/pillar.gd").cast(self,q,radius,t)
  "tide":preload("res://skills/tide.gd").cast(self,p,q,radius,t,grip)
  "rain":preload("res://skills/rain.gd").cast(self,p,q,radius,t)
  "storm":preload("res://skills/storm.gd").cast(self,p,q,radius,t,grip,tip)
  "current":preload("res://skills/current.gd").cast(self,p,q,radius,t)
  "dash","ink":preload("res://skills/wake.gd").cast(self,p,q,radius,t,key=="ink")
  "quake":Quake.cast(self,p,q,radius,t,grip,tip)
  "gravity":Gravity.cast(self,p,q,radius,t,grip,tip)
  "aegis":Aegis.cast(self,p,q,radius,t,tip,points)
  "bloom":Bloom.cast(self,p,q,radius,t,grip,points)
  "sunshot":Sunshot.cast(self,p,q,radius,t,grip,tip,points)
  "chains":Chains.cast(self,p,q,radius,t,grip,tip)
  _:ENSEMBLE[key].cast(self,p,q,radius,t,grip,tip,points)

# Root follows the supplied terrain or flight path. Local +Z faces forward. The return value is the active socket.
func companion(key:String,root:Transform3D,action:String,phase:float,id:int,amount:=1.,variant:=.0,
 aim:=Vector3.INF,light:=.0,clock:=.0,color:=Color.WHITE,motion:=Vector4.ZERO)->Vector3:
 const Group=preload("res://skills/retinue/company.gd")
 if key not in Group.BODIES or amount<=.0 or not root.is_finite():return Vector3.INF
 if not is_finite(phase) or absf(root.basis.determinant())<.000001:return Vector3.INF
 if not Vector4(amount,variant,light,clock).is_finite():return Vector3.INF
 if not motion.is_finite() or minf(motion.y,motion.w)<.0 or motion.y+motion.w>1.00001:return Vector3.INF
 equip(key)
 if action not in forms.specs[Group.BODIES[key]].clips:return Vector3.INF
 salt=posmod(id,65521)
 tint=color
 distant=use_lod(root.origin,Group.SIZE[key])
 return Group.member(self,key,root,action,phase,amount,variant,aim,light,clock,motion)

# High-level playback of serialised Group.figures(). Set both arguments to the same sample when paused.
func follower(key:String,first:Dictionary,next:Dictionary,alpha:float,id:int,slot:int,clock:float,
 color:=Color.WHITE)->Vector3:
 const Follower=preload("res://skills/retinue/follower.gd")
 if key not in Follower.BODIES or first.is_empty() or next.is_empty():return Vector3.INF
 equip(key)
 return Follower.submit(self,key,first,next,clampf(alpha,.0,1.),id,slot,clock,color)

# The simulation supplies confirmed impacts, including the victim's world position before displacement.
func contact(impact:Dictionary,age:float,id:int,color:=Color.WHITE)->void:
 if not impact.has("kind"):return
 preload("res://skills/retinue/follower.gd").contact(self,impact,age,id,color)
