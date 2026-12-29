# Falling sheets and fed pools of the sunken court, in the units of each unscaled model.
extends RefCounted
const INK=preload("res://frontier/cascade.gdshader")
const FALLS={"court-palace":"palace_falls","court-spring":"spring_falls"}

static func pour(group:Node3D,key:String,s:float)->Array[ShaderMaterial]:
 var out:Array[ShaderMaterial]=[]
 var spring:=key=="court-spring"
 var pools:=spring_pools() if spring else palace_pools()
 var falls:=spring_falls() if spring else palace_falls()
 for still in [true,false]:
  var body:=MeshInstance3D.new()
  body.mesh=basins(pools,s,.6 if spring else 1.) if still else sheets(falls,s)
  var ink:=ShaderMaterial.new()
  ink.shader=INK
  ink.set_shader_parameter("still",still)
  ink.render_priority=0 if still else 1
  body.material_override=ink
  body.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  group.add_child(body)
  out.append(ink)
 return out

# Each sheet leaves the lip a-b at `out` and lands at height `to`.
static func fall(a:Vector3,b:Vector3,out:Vector2,to:float)->Dictionary:
 return {"a":a,"b":b,"out":out,"to":to}

static func rim(p:Vector3,r:float,span:float,n:int,speed:float,to:float)->Array:
 var list:=[]
 for k in n:
  var a:=(float(k)/n*2.-1.)*span
  var b:=(float(k+1)/n*2.-1.)*span
  var mid:=(a+b)*.5
  list.append(fall(p+Vector3(cos(a),0.,sin(a))*r,p+Vector3(cos(b),0.,sin(b))*r,Vector2(cos(mid),sin(mid))*speed,to))
 return list

static func palace_falls()->Array:
 var list:=[]
 for k in [1.,-1.]:
  list.append(fall(Vector3(-.06,-.055,.16*k),Vector3(-.055,-.06,.25*k),Vector2(.09,0.),-.236))
  list.append(fall(Vector3(.128,-.236,.145*k),Vector3(.128,-.238,.24*k),Vector2(.07,0.),-.37))
 return list

static func spring_falls()->Array:
 var list:=rim(Vector3(-.365,.25,0.),.062,1.5,5,.05,.166)
 list+=rim(Vector3(-.3,.194,0.),.112,1.15,7,.09,.02)
 list+=rim(Vector3(-.145,.047,0.),.194,1.2,11,.12,-.235)
 for k in [1.,-1.]:
  list.append(fall(Vector3(-.21,.128,.196*k),Vector3(-.21,.128,.212*k),Vector2(.2,-.12*k),.02))
  list.append(fall(Vector3(-.05,-.045,.332*k),Vector3(-.05,-.045,.352*k),Vector2(.42,-.24*k),-.235))
 return list

static func palace_pools()->Array:
 var list:=[]
 for k in [1.,-1.]:
  list.append([Vector3(.04,-.234,.195*k),Vector2(.09,.055)])
  list.append([Vector3(.2,-.366,.195*k),Vector2(.07,.075)])
 return list

static func spring_pools()->Array:
 return [[Vector3(-.3,.166,0.),Vector2(.1,.1)],[Vector3(-.145,.02,0.),Vector2(.165,.165)],[Vector3(-.04,-.235,0.),
  Vector2(.322,.322)]]

static func pack(at:PackedVector3Array,run:PackedFloat32Array,ix:PackedInt32Array)->ArrayMesh:
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_CUSTOM0]=run
 data[Mesh.ARRAY_INDEX]=ix
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data,[],{},
  Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
 return mesh

static func sheets(list:Array,s:float)->ArrayMesh:
 var at:=PackedVector3Array()
 var run:=PackedFloat32Array()
 var ix:=PackedInt32Array()
 for k in list.size():
  var f:Dictionary=list[k]
  var a:Vector3=f.a
  var b:Vector3=f.b
  var time:=sqrt(2.*maxf(.01,a.y-f.to))
  var wide:=Vector2(b.x-a.x,b.z-a.z).length()*s
  var base:=at.size()
  for j in 15:
   for i in 9:
    var v:=j/14.*time
    # A falling sheet draws together.
    var e:=.5+(i/8.-.5)*(1.-.18*j/14.)
    var p:=a.lerp(b,e)+Vector3(f.out.x*v,-v*v*.5,f.out.y*v)
    at.append(p)
    run.append_array([(a.y-p.y)*s+.02,i/8.*wide+k*3.,k*5.3,(a.y-f.to)*s])
    if i<8 and j<14:
     var q:=base+j*9+i
     ix.append_array([q,q+1,q+9,q+1,q+10,q+9])
 return pack(at,run,ix)

# `reach` 1 lets a puddle fray at its edge. A stone basin stays full to the rim.
static func basins(list:Array,s:float,reach:float)->ArrayMesh:
 var at:=PackedVector3Array()
 var run:=PackedFloat32Array()
 var ix:=PackedInt32Array()
 for k in list.size():
  var base:=at.size()
  var mid:Vector3=list[k][0]
  var r:Vector2=list[k][1]
  at.append(mid)
  run.append_array([0.,0.,k*4.,0.])
  for i in 41:
   var a:=i/40.*TAU
   at.append(mid+Vector3(cos(a)*r.x,0.,sin(a)*r.y))
   run.append_array([cos(a)*r.x*s,sin(a)*r.y*s,k*4.,reach])
   if i<40:ix.append_array([base,base+i+1,base+i+2])
 return pack(at,run,ix)
