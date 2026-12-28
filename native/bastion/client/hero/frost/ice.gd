# The knight's ice: frozen ground, bodies that break out of it from the middle to the rim, and the splinters they leave.
extends RefCounted
const Forms=preload("res://city/forms.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
const BLUE=Color("#6fc4ff")
## Spikes in each ring, the seconds the last ring needs to come up, and the second all of it bursts.
const RINGS=[1,5,8,11,14]
const SPREAD=.2
const SHATTER=1.3
const PIECES=13

static func setup(b)->void:
 var forms:=Forms.new()
 forms.host=b.world
 var props:Dictionary=b.world.read_json("props").meshes
 for row in [["spike","prop-ground-iceSpire",130],["crown","prop-ground-iceThicket",190]]:
  var part:Dictionary=props[row[1]][0]
  var mat:=ShaderMaterial.new()
  mat.shader=preload("res://hero/frost/ice.gdshader")
  mat.set_shader_parameter("fibre",b.fibre)
  mat.set_shader_parameter("paint",b.world.picture(part.paint))
  mat.set_shader_parameter("relief",b.world.picture(part.paint+"-n"))
  mat.set_shader_parameter("top",part.top)
  # The crowns are low and many: their shadows would double the triangles for little.
  b.add_layer(row[0],forms.shape(part)[0],mat,row[2],row[0]=="spike")
 var skin:=ShaderMaterial.new()
 skin.shader=preload("res://hero/frost/chips.gdshader")
 skin.set_shader_parameter("fibre",b.fibre)
 skin.set_shader_parameter("terrain",b.height_field)
 skin.set_shader_parameter("paint",b.world.picture("iceSpire"))
 b.add_layer("chips",heap(b.world.mesh_for("iceShard")),skin,190,false)
 b.layer("rime",b.sheet(48,48),preload("res://hero/frost/rime.gdshader"),64,-7)

# Many copies of one splinter in a single mesh. The second texture coordinate says which.
static func heap(one:ArrayMesh)->ArrayMesh:
 var part:Array=one.surface_get_arrays(0)
 var verts:=PackedVector3Array()
 var normals:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var which:=PackedVector2Array()
 var indices:=PackedInt32Array()
 for i in PIECES:
  var first:=verts.size()
  verts.append_array(part[Mesh.ARRAY_VERTEX])
  normals.append_array(part[Mesh.ARRAY_NORMAL])
  uv.append_array(part[Mesh.ARRAY_TEX_UV])
  for k in part[Mesh.ARRAY_INDEX]:indices.append(first+k)
  for k in verts.size()-first:which.append(Vector2(i,0.))
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=verts
 data[Mesh.ARRAY_NORMAL]=normals
 data[Mesh.ARRAY_TEX_UV]=uv
 data[Mesh.ARRAY_TEX_UV2]=which
 data[Mesh.ARRAY_INDEX]=indices
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return mesh

static func rime(b,p:Vector3,r:float,t:float,life:float,seed:int,spread:=SPREAD)->void:
 if t>=0. and t<life:b.emit("rime",p,Basis.from_scale(Vector3(r,1.,r)),Color(t,life,seed%97,spread))

## Splinters thrown from a body `high` metres tall.
static func chips(b,p:Vector3,reach:float,lift:float,size:float,high:float,t:float,seed:int,life:=.95)->void:
 if t>=0. and t<life:b.emit("chips",p,Basis.from_scale(Vector3(reach,lift,size)),Color(t,high,seed%499,life))

## One body of ice `size` big, leaning `lean` towards `turn`. It comes up at 0 and bursts at `stand`.
static func body(b,p:Vector3,turn:float,lean:float,size:float,tall:float,t:float,stand:float,seed:int,spire:bool)->void:
 if t<=0.:return
 var high:=size*tall*(1.6 if spire else 1.26)
 if t>=stand:
  if b.distant and seed%2:return
  chips(b,p,1.5+high*.5,1.3+high*.7,.17+.13*size,high,t-stand,seed)
  return
 var u:=minf(1.,t/.13)
 var pop:=u*(1.24-.24*u) if u<1. else 1.+.04*exp(-(t-.13)*14.)
 var axis:=Basis(UP,turn)*Basis(Vector3.RIGHT,atan(lean))*Basis(UP,seed*2.4)
 var wide:=size*(.55+.45*pop)
 b.emit("spike" if spire else "crown",p-UP*.06*size,axis.scaled_local(Vector3(wide,size*tall*pop,wide)),Color(t,stand,seed%89,0.))

## Ice breaks out from the middle to the rim, stands and bursts. `hollow` metres in the middle stay free for a body.
static func nova(b,q:Vector3,r:float,t:float,power:float,seed:int,hollow:=0.,stand:=SHATTER)->void:
 if t<0.:return
 rime(b,q,r,t,stand+1.35,seed)
 var grown:=.72+.28*power
 for k in RINGS.size():
  var share:=k/float(RINGS.size()-1)
  if r*.93*share<hollow:continue
  var count:=maxi(3,roundi(RINGS[k]*power)) if k else 1
  if b.distant and k:count=ceili(count*.7)
  for i in count:
   var v:Vector4=b.randoms[(seed+i*7+k*53)%b.randoms.size()]
   var w:Vector4=b.randoms[(seed+i*13+k*31+101)%b.randoms.size()]
   var turn:=(i+.8*v.z)/count*TAU+k+seed
   var far:=r*(.93*share+.1*(v.w-.6)) if k else 0.
   var at:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*far)
   var size:=.46+.42*share+.6*pow(w.z,3.) if k else 1.35
   var spire:bool=k==0 or i%3==0
   body(b,at,turn,.22+.46*share if k else .05,size*grown,1.+.42*w.w,t-share*SPREAD-.03*v.w,stand-share*SPREAD+.12*w.z,seed+i*5+k*19,spire)
 # The first splinters fly with the blow itself.
 var burst:=4 if b.distant else 7
 for i in burst:
  var a:=i*2.4+seed
  chips(b,b.on_ground(q+Vector3(sin(a),0.,cos(a))*r*.22),r*1.15,4.2,.2,.4,t-.015*i,seed+i*3,.9)
 # A low roll of freezing air runs along the ground in front of the ice.
 var old:Color=b.tint
 b.tint=Color(.22,.72,.7)*(.5+.3*power)
 Impact.surge(b,q,r*1.1,r*.17,t,Impact.ICE,.55,seed)
 Impact.surge(b,q,r*.9,r*.13,t-stand,Impact.ICE,.6,seed+5)
 b.tint=old
 b.lamp(q,BLUE,r*1.9,5.2*power*exp(-5.*t)+2.6*power*exp(-9.*absf(t-stand)))
