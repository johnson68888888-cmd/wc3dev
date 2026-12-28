# The gate in the sky. Runes write themselves round it while the knight casts, it tears open into a storm, lightning and
# a shaft of cold fall to the ground, and the dragon comes out through its plane.
extends RefCounted
const Ice=preload("res://hero/frost/ice.gd")
const Bolt=preload("res://skills/leader.gd")
const UP=Vector3.UP
const RUNES=40
const INNER=30
## Seconds after the cast began: the circle is written, the sky tears, it draws together again.
const WRITTEN=.34
const TORN=.3
const CLOSING=2.2
const CLOSED=2.95
## Seconds after the cast went off: the dragon leaves the gate, it is there.
const LEAVES=.25
const ARRIVES=1.2
const TURNS=.45
const BOLTS=11
var doors:=[]
var cut:ShaderMaterial

static func setup(b)->void:
 b.layer("gate",b.sheet(2,2),preload("res://hero/frost/gate.gdshader"),4,2)
 b.layer("gate-runes",b.bands(1,120,1),preload("res://hero/frost/rune.gdshader"),10,4)
 b.layer("lance",b.bands(9,20,3),preload("res://hero/frost/shaft.gdshader"),4,3)

## Where the gate of a cast hangs. It is settled once, so that it stays put while the camera moves.
func door(b,foot:Vector3,start:float)->Dictionary:
 for d in doors:
  if absf(d.start-start)<=2. and d.foot.distance_squared_to(foot)<2.:return d
 var eye:Camera3D=b.world.cam
 var towards:=eye.position-foot
 var level:=Vector3(towards.x,0.,towards.z).normalized()
 if level==Vector3.ZERO:level=Vector3.BACK
 var far:=towards.length()
 var r:=clampf(far*.13,2.5,5.6)
 var at:=foot-level*r*.55
 at.y=foot.y+clampf(far*.172,4.2,9.)
 for site in b.world.current.sites:
  if Vector2(at.x-site.x,at.z-site.z).length()<r+2.:
   at.y=maxf(at.y,site.y+b.world.rules.buildings[site.k].height+r*.72)
 var made:={"foot":foot,"start":start,"at":at,"level":level,"r":r,"face":(level+UP).normalized()}
 doors.append(made)
 if doors.size()>6:doors.pop_front()
 return made

## `t` counts from the beginning of the cast, `loose` from the moment it goes off.
func draw(b,foot:Vector3,start:float,t:float,loose:float,seed:int)->void:
 if t>CLOSED+.1:return
 var d:=door(b,foot,start)
 var at:Vector3=d.at
 var r:float=d.r
 var face:Vector3=d.face
 var side:=face.cross(d.level).normalized()
 var plane:=Basis(side,face,side.cross(face))
 var shut:=smoothstep(CLOSING,CLOSED,t)
 var tear:=clampf((t-TORN)/.34,0.,1.)
 var open:=(1.-pow(1.-tear,3.))*(1.-shut*shut)
 var k:=1.-smoothstep(CLOSED-.14,CLOSED+.05,t)
 b.emit("gate",at,plane.scaled_local(Vector3.ONE*r*(1.-.25*shut)),Color(t,open,k,seed%53))
 var written:=smoothstep(0.,WRITTEN,t)*1.02*(1.-smoothstep(CLOSING+.1,CLOSED,t))
 # The circle is flung round as the sky tears, then turns steadily.
 var turn:=t*.085+.16*smoothstep(TORN-.06,TORN+.5,t)+.1*shut
 var kick:=1.+.09*exp(-pow((t-TORN-.05)*11.,2.))
 var size:=r*kick*(1.-.16*shut)
 b.emit("gate-runes",at+face*r*.07,plane.scaled_local(Vector3.ONE*size*1.05),Color(written,turn,k*(1.+.7*exp(-absf(t-TORN)*9.)),RUNES))
 var within:=smoothstep(.12,WRITTEN+.16,t)*1.02*(1.-smoothstep(CLOSING,CLOSED-.12,t))
 b.emit("gate-runes",at-face*r*.1,plane.scaled_local(Vector3.ONE*size*.75),Color(within,-turn*1.6,k*.62,INNER))
 var glow:=smoothstep(0.,.3,t)*k*(.6+.4*open)
 b.lamp(at-UP*2.,Ice.BLUE,r*2.6,3.4*glow)
 strike(b,d,loose,seed)

func strike(b,d:Dictionary,t:float,seed:int)->void:
 if t<0.:return
 var foot:Vector3=d.foot
 var at:Vector3=d.at
 if t<1.3:
  var way:=foot-at
  var axis:=Basis(Quaternion(Vector3.DOWN,way.normalized()))
  b.emit("lance",at,axis.scaled_local(Vector3(1.1,way.length(),1.1)),Color(t,1.3,seed%71,1.))
 var old:Color=b.tint
 b.tint=Color(.3,1.15,.95)
 for i in BOLTS:
  var born:=.0 if i<4 else (i-3)*.135
  var a:=t-born
  if a<0.:continue
  var v:Vector4=b.randoms[(seed+i*23)%b.randoms.size()]
  var hit:Vector3=b.on_ground(foot+Vector3(v.x,0.,v.y)*lerpf(1.7,4.5,sqrt(v.z)))
  if a<.36:
   var root:=at+Vector3(v.y,.0,-v.x)*float(d.r)*.3*v.w
   var flick:=(1.-smoothstep(.1,.36,a))*(.62+.38*signf(sin(a*71.+i)))
   Bolt.strike(b,root,hit,.052,a+i*.31,flick*2.,seed+i*3,.8)
   Bolt.strike(b,hit,hit+Vector3(v.y,0.,v.x)*1.5,.018,a,flick*1.2,seed+i*3+1,1.3,true)
  if i>=4 or not b.distant:
   Ice.chips(b,hit,2.3,3.2,.2,.3,a,seed+i*11,.8)
   Ice.rime(b,hit,.95,a,1.7,seed+i*7,.09)
 b.tint=old

func fit(dragon:MeshInstance3D)->void:
 cut=doorway(dragon.material_override)
 dragon.material_override=cut

## Moves the arriving dragon onto its way out of the gate. What has not passed the plane yet is not drawn.
func lead(view,dragon:Dictionary,age:float)->void:
 if age>=ARRIVES+TURNS+.6 or not view.dragon.visible:
  cut.set_shader_parameter("plane",Vector4.ZERO)
  return
 var d:Dictionary={}
 for one in doors:
  if dragon.born>=one.start and dragon.born-one.start<14.:d=one
 if d.is_empty():return
 if age<=LEAVES:
  view.dragon.hide()
  view.jaw=Vector3.ZERO
  return
 var body:MeshInstance3D=view.dragon
 var mouth:Vector3=body.transform.affine_inverse()*view.jaw
 var entry:=maxf(.02,smoothstep(0.,ARRIVES,age))
 var full:=body.scale.x/entry
 var home:=body.position-UP*(1.-entry)*6.5
 var u:=clampf((age-LEAVES)/(ARRIVES-LEAVES),0.,1.)
 var out:=u*u*(3.-2.*u)
 var level:Vector3=d.level
 var from:Vector3=d.at-d.face*3.2*full-level*1.4
 var at:Vector3=from.lerp(home,out)+d.face*2.2*sin(PI*out)
 var turned:=smoothstep(ARRIVES,ARRIVES+TURNS,age)
 body.position=at
 body.rotation=Vector3(.5*sin(PI*out)+.046*sin(age*6.5),lerp_angle(atan2(level.x,level.z),body.rotation.y,turned),body.rotation.z*turned+.38*sin(TAU*out))
 body.scale=Vector3.ONE*full*lerpf(clampf(d.r/8.5,.32,.8),1.,out)
 view.jaw=body.transform*mouth
 # The tail slips through last.
 var face:Vector3=d.face
 var back:=smoothstep(.95,ARRIVES+TURNS+.5,age)*15.
 cut.set_shader_parameter("plane",Vector4(face.x,face.y,face.z,face.dot(d.at)-back))

# The dragon's own material with a plane it is cut off at, and frost burning along the cut.
static func doorway(plain:ShaderMaterial)->ShaderMaterial:
 var shader:=Shader.new()
 shader.code=plain.shader.code.replace("void fragment(){","uniform vec4 plane=vec4(0.);\nvoid fragment(){\n float past=plane.xyz==vec3(0.)?9.:dot((INV_VIEW_MATRIX*vec4(VERTEX,1.)).xyz,plane.xyz)-plane.w;\n if(past<0.)discard;").replace(" EMISSION=p*(single?.12:0.)"," EMISSION=vec3(.3,1.1,1.9)*exp(-past*3.4)+p*(single?.12:0.)")
 var mat:ShaderMaterial=plain.duplicate()
 mat.shader=shader
 return mat
