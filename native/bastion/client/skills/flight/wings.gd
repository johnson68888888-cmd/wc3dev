# Back-mounted effects in the existing cast batches. The caller supplies both the moving socket and a fixed floor.
extends RefCounted
const Score=preload("res://skills/flight/score.gd")
const Plumes=preload("res://skills/flight/plumes.gd")
const Steel=preload("res://skills/flight/arsenal.gd")
const Seraph=preload("res://skills/seraph.gd")
const Impact=preload("res://skills/impact.gd")
const Glow=preload("res://skills/filament.gd")
const UP=Vector3.UP
const SHINE=[Color(1.96,1.11,.249),Color(.716,.138,1.81),Color(2.24,.29,.041),
 Color(.18,1.31,1.78),Color(.51,.41,2.19),Color(1.97,.016,.057)]
const BATCH=24

static func setup(b,key:String)->void:
 if not b.lists.has("flight-dust"):
  b.world.meshes.merge(b.world.read_json("flight-parts"))
  b.layer("flight-dust",b.parts(385),preload("res://skills/flight/dust.gdshader"),80,4,b.parts(97))
  if not b.lists.has("filament"):Glow.setup(b)
 match key:
  "empyrean":
   Seraph.plumage(b,true)
   Plumes.cuff(b,BATCH)
   b.layer(key,b.bands(432,19,5),preload("res://skills/flight/choir.gdshader"),BATCH,0,b.bands(432,8,2))
  "fallen":
   Seraph.plumage(b,false)
   skin(b,key,"ravenWing","ravenWing",preload("res://skills/flight/fallen.gdshader"),2*BATCH)
  "abyss":
   skin(b,key,"flight-membrane","frost-wyrm",preload("res://skills/flight/abyss.gdshader"),2*BATCH)
  "arsenal":
   var plates=preload("res://skills/debris.gd").block(b.world,["wingBlade"],3)
   b.layer("flight-rail",plates,preload("res://skills/flight/vanes.gdshader"),2*BATCH)
   b.batches["flight-rail"].material_override.set_shader_parameter("paint",b.world.picture("wingBlade"))
   b.layer("flight-clasp",b.bands(1,17,10),preload("res://skills/flight/clasp.gdshader"),26*BATCH)
   b.layer("flight-ties",b.bands(4,40,2),preload("res://skills/flight/ties.gdshader"),26*BATCH,2,b.bands(1,20,2))
   b.layer("flight-plunge",b.bands(33,36,3),preload("res://skills/flight/plunge.gdshader"),BATCH,4,b.bands(9,17))
   skin(b,"flight-steel","verdictBlade","verdictBlade",preload("res://skills/flight/steel.gdshader"),27*BATCH)
  "nebula":
   b.layer(key,b.bands(38,63,9),preload("res://skills/flight/nebula.gdshader"),BATCH,0,b.bands(22,28,5))
   b.layer("flight-nova",b.bands(97,28,3),preload("res://skills/flight/nova.gdshader"),BATCH,3,b.bands(41,14,2))
  "shroud":
   b.layer("flight-ink",b.bands(4,111,20),preload("res://skills/flight/shroud.gdshader"),BATCH,3,b.bands(4,46,9))
 if key in ["empyrean","fallen","arsenal"]:Plumes.shadow(b,"flight-steel" if key=="arsenal" else key)
 if key=="abyss":b.batches.abyss.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON
 if key in ["fallen","nebula","shroud"] and not b.lists.has("flight-traces"):
  b.layer("flight-traces",b.bands(98,46,3),preload("res://skills/flight/traces.gdshader"),60,2,b.bands(36,23))
  var quills:=PackedVector3Array()
  for v in b.world.read_json("flight-quills"):quills.append(Vector3(v[0],v[1],v[2]))
  b.batches["flight-traces"].material_override.set_shader_parameter("quills",quills)

static func skin(b,key:String,model:String,paint:String,shader:Shader,n:int)->void:
 var low:Mesh=b.world.mesh_for("flight-"+model) if paint==model else null
 b.layer(key,b.world.mesh_for(model),shader,n,0,low)
 var material:ShaderMaterial=b.batches[key].material_override
 material.set_shader_parameter("paint",b.world.picture(paint))
 if low:material.set_shader_parameter("bump",b.world.picture(paint+"-normal"))

# Switch below a 192-pixel wing radius. Zooming in or raising render resolution restores full feathers.
static func fine_limit(eye:Camera3D,r:float)->float:
 var pixels:=eye.get_viewport().get_visible_rect().size.y
 return r*pixels/(384.*tan(deg_to_rad(eye.fov)*.5))

static func draw(b,key:String,back:Transform3D,seconds:float,span:float,mode:int,id:int,
 anchor:Transform3D,color:Color)->void:
 if not Score.rows.has(key) or mode<0 or mode>Score.FADE or seconds<0. or span<=0.:return
 if not back.is_finite() or not is_finite(span) or not is_finite(seconds):return
 if absf(back.basis.determinant())<.000001:return
 var fx:=Score.motion(seconds,mode)
 if fx.g<=.001:return
 var r:=span*3.16
 if b.outside(back.origin,Basis.from_scale(Vector3.ONE*(r*2.+2.))):return
 b.equip(key)
 var old_tint:Color=b.tint
 var old_far:bool=b.distant
 var old_seed:int=b.salt
 var eye:Camera3D=b.world.cam
 b.distant=eye.position.distance_to(back.origin)>fine_limit(eye,r)
 b.salt=posmod(id,65521)
 b.tint=color
 var ground:Vector3=b.on_ground(anchor.origin if anchor.is_finite() else back.origin)
 back.basis=back.basis.orthonormalized()
 var turn:=back.basis
 var direction:=anchor.basis.z if anchor.is_finite() else turn.z
 var axis:=Basis(UP,atan2(direction.x,direction.z))
 if key=="shroud":
  var hold:=smoothstep(-1.17,-.06,fx.a)*(1.-smoothstep(.16,.89,fx.a))
  back=back.interpolate_with(Transform3D(axis,ground+UP*1.27*span),hold)
  turn=back.basis
 var frame:=turn.scaled_local(Vector3.ONE*r)
 var index:=Score.keys.find(key)
 var pulse:=exp(-absf(fx.a)*5.4)
 wings(b,key,back,frame,span,fx,ground,axis)
 if key in ["fallen","nebula","shroud"]:
  b.tint.a=float(index)
  b.emit("flight-traces",back.origin,frame,fx)
  b.tint=color
 var light:Color=SHINE[index]
 b.tint*=light
 b.tint.a=float(index)+float(b.salt%173)/256.
 b.emit("flight-dust",back.origin,frame,fx)
 b.tint=color
 bounce(b,key,back,ground,axis,span,fx,color,pulse)
 if absf(fx.a)<2.97:accent(b,key,back,ground,axis,span,fx.a,light,pulse)
 b.tint=old_tint
 b.distant=old_far
 b.salt=old_seed

# One pooled light follows the shoulder until an effect leaves its wearer. The pool raises it by .31 radius.
static func bounce(b,key:String,back:Transform3D,ground:Vector3,axis:Basis,s:float,fx:Color,color:Color,
 pulse:float)->void:
 var centre:=back*(Vector3(.0,.47,-.79)*s)
 if key in ["arsenal","shroud"]:
  var grip:=smoothstep(-1.13,-.219,fx.a)*(1.-smoothstep(.17,.79,fx.a))
  if grip>.0:
   var target:Vector3=b.on_ground(ground+axis.z*Score.SWORD*s)
   centre=centre.lerp(target+UP*.94*s,grip)
 elif key=="nebula":
  var rise:=smoothstep(-1.16,-.013,fx.a)*(1.-smoothstep(.0,.93,fx.a))
  centre=centre.lerp(back*(Vector3(.0,1.248,-.727)*s),rise)
 var radius:=3.82*s
 var shade:=Color(Score.rows[key].light)*color
 b.lamp(centre-UP*minf(2.4,.31*radius),shade,radius,(1.328+4.76*pulse)*fx.g)

static func wings(b,key:String,back:Transform3D,frame:Basis,span:float,fx:Color,ground:Vector3,axis:Basis)->void:
 if key=="arsenal":
  Steel.draw(b,back,span,fx,b.on_ground(ground+axis.z*Score.SWORD*span))
 elif key=="empyrean":
  Plumes.solid(b,key,back.origin,frame,fx)
  b.emit("gilding",back.origin,frame,fx)
 elif key in ["fallen","abyss"]:
  for side in [-1.,1.]:
   var mirror:=frame.scaled_local(Vector3(side,1.,1.))
   var start:Vector3=back.origin+back.basis.x*side*.054
   if key=="fallen":Plumes.solid(b,key,start,mirror,fx)
   else:b.emit(key,start,mirror,fx)
 else:b.emit("flight-ink" if key=="shroud" else key,back.origin,frame,fx)

static func accent(b,key:String,back:Transform3D,p:Vector3,basis:Basis,s:float,t:float,light:Color,pulse:float)->void:
 var shoulder:=back.origin
 match key:
  "empyrean":
   for i in 6:
    var side:float=-1. if i%2==0 else 1.
    var j:=i/2
    var point:Vector3=b.on_ground(p+basis*Vector3(side*(1.32+.79*j),0.,.51-j*.74)*s)
    Seraph.bless(b,point+UP*6.1*s-basis.x*side*.88*s,point,.96*s,t+.11-.11*j,i,not b.distant)
   shed(b,p,basis,t,3.02*s,Color.WHITE)
  "fallen":
   shed(b,p,basis,t,2.57*s,Color(.029,.012,.064))
   for side in [-1.,1.]:
    var point:Vector3=b.on_ground(p+basis.x*1.81*side*s)
    Impact.smoke(b,point,s*.94,s*.83,t-.37,Impact.LILAC,1.91,b.salt+int(side))
  "abyss":
   for side in [-1.,1.]:
    var point:Vector3=b.on_ground(p+basis.x*1.77*side*s)
    var salt:int=b.salt+int(side)+5
    Impact.smoke(b,point,1.87*s,1.03*s,t,Impact.SUN,1.64,salt)
    Impact.spray(b,point,2.16*s,1.43*s,t,Impact.SUN,1.76,salt)
    Impact.scorch(b,point,1.32*s,t,Impact.SUN,2.57,salt)
  "nebula":
   var centre:=shoulder+back.basis*Vector3(.0,1.248,-.727)*s
   if absf(t)<1.18:
    b.emit("flight-nova",centre,back.basis.scaled_local(Vector3.ONE*s),Color(t,pulse,b.salt%167,.0))
   Glow.shine(b,centre,2.21*s,1.34*pulse,light,.81)
   Glow.fireflies(b,centre,2.71*s,2.18*s,t+.23,1.79,light,1,b.salt)
  "shroud":
   var seal:Vector3=b.on_ground(p+basis.z*Score.SWORD*s)
   Impact.smoke(b,seal,.88*s,1.03*s,t,Impact.LILAC,1.37,b.salt)

static func shed(b,p:Vector3,basis:Basis,t:float,r:float,tone:Color)->void:
 if t<-.37 or t>2.91:return
 var keep:Color=b.tint
 b.tint*=tone
 b.emit("moult",p,basis.scaled_local(Vector3.ONE*r),Color(t+.358,t,b.salt%211,3.18))
 b.tint=keep
