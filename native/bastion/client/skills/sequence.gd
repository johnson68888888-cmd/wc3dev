# Timing, contact coordinates and shared layers used by the eight multi-target casts.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Motion=preload("res://skills/motion.gd")
const Glow=preload("res://skills/filament.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
const KEYS=["tempest","glacier","firestorm","gate","briar","rift","seraph","bloodmoon"]
const SIDE=[Vector2(-.46,.31),Vector2(.19,-.54),Vector2(.59,.24)]
const ICE=Color(.26,.89,3.31)
const IVORY=Color(1.87,1.22,.51)
const JADE=Color(.079,1.74,1.13)
const BLOOD=Color(2.17,.046,.019)
const CYAN=Color(.37,.871,3.37)

static func tongues(b)->void:
 if not b.lists.has("torch"):
  b.layer("torch",b.bands(28,21,7),preload("res://skills/torch.gdshader"),176,2,b.bands(11,13,3))

static func vapour(b)->void:
 if not b.lists.has("canopy"):
  b.layer("canopy",b.parts(59),preload("res://skills/canopy.gdshader"),34,-3,b.parts(23))

static func cloud(b,p:Vector3,r:float,t:float,hue:Color,strength:float,pulse:float)->void:
 if strength<.003:return
 var keep:Color=b.tint
 b.tint*=hue
 b.emit("canopy",p,scale_of(r),Color(pulse,t,b.salt%233,strength))
 b.tint=keep

static func scale_of(r:float)->Basis:
 return Basis.from_scale(Vector3.ONE*r)

static func dye_mesh(b,key:String,mesh:String,shader:Shader,n:int,order:=0,shadow:=false)->void:
 var mat:=ShaderMaterial.new()
 mat.shader=shader
 mat.render_priority=order
 mat.set_shader_parameter("paint",b.world.picture(mesh))
 mat.set_shader_parameter("fibre",b.fibre)
 mat.set_shader_parameter("terrain",b.height_field)
 b.add_layer(key,b.world.mesh_for(mesh),mat,n,shadow)

static func surface(b,key:String,shader:Shader,n:=40,order:=-7)->void:
 b.layer(key,b.sheet(56,56),shader,n,order,b.sheet(22,22))

static func opening(key:String,t:float,fade:float)->float:
 var row:Dictionary=Book.ROWS[key]
 var end:float=row.life-row.hit
 return smoothstep(-row.hit,.0,t)*(1.-smoothstep(end-fade,end,t))

static func beat(row:Dictionary,i:int)->float:
 return row.after[i-1] if i else .0

static func root(b,q:Vector3,r:float,i:int)->Vector3:
 var v:Vector2=SIDE[i]
 return b.on_ground(q+Vector3(v.x,0.,v.y)*r)

# Supply real sockets when known. A single point at the destination suffices for the minimal call.
static func receiver(points:PackedVector3Array,q:Vector3,j:int)->Vector3:
 if j<points.size() and points[j].is_finite():return points[j]
 return q+UP*1.09

static func count(points:PackedVector3Array)->int:
 return clampi(points.size(),1,3)

static func palm(known:Vector3,p:Vector3,q:Vector3,left:=false)->Vector3:
 if known.is_finite():return known
 var dir:=Motion.direction(p,q)
 return p+UP*1.46+dir*.49+dir.cross(UP)*(.32 if not left else -.32)

static func path(p:Vector3,q:Vector3,u:float)->Vector3:
 return p.lerp(q,.164+.836*clampf(u,0.,1.))

static func swept(t:float)->float:
 return clampf(t/Book.ROWS.firestorm.after[1],0.,1.)

static func climb(t:float)->float:
 var end:float=Book.ROWS.seraph.after[-1]
 return smoothstep(-1.07,-.047,t)*(1.-smoothstep(end+.04,end+1.29,t))*(1.72+.142*sin(3.32*t))

static func frozen(q:Vector3,point:Vector3,r:float)->float:
 return clampf(Vector2(q.x-point.x,q.z-point.z).length()/r,0.,1.)*Book.ROWS.glacier.after[0]

static func passage(p:Vector3,q:Vector3)->Basis:
 var d:=Motion.direction(p,q)
 return Basis(UP.cross(d),UP,d)

static func wings(p:Vector3,q:Vector3)->Basis:
 var side:=Motion.direction(p,q)
 return Basis(side,UP,side.cross(UP))

static func wrap_point(b,p:Vector3,q:Vector3,r:float)->Vector3:
 var v:Vector3=q-p
 v.y=0.
 return b.on_ground(p+v.limit_length(r))
