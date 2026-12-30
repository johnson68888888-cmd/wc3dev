# Bounded draw lists share the native camera, lights and terrain data.
extends "res://hero/pool.gd"
const Book=preload("res://skills/book.gd")
var distant:=false
var salt:=0
var clip:Projection
var projected:=false
var fibre:Texture2D
var samples:ImageTexture
var reduced:={}
# False leaves out the trident's sea.
var sea:=true

func prepare(host)->void:
 world=host
 fibre=ImageTexture.create_from_image(preload("res://world/ahead.gd").take("fibre"))
 await rest()
 height_field=host.visual.height_field
 randoms=host.visual.randoms
 var draws:=PackedVector4Array(randoms)
 var img_data:=Image.create_from_data(draws.size(),1,false,Image.FORMAT_RGBAF,draws.to_byte_array())
 samples=ImageTexture.create_from_image(img_data)
 # The inherited pool clears this slot in begin().
 add_child(dragon)
 for i in 4:
  var light:=OmniLight3D.new()
  light.layers=1|(1<<16)
  light.hide()
  add_child(light)
  lamps.append(light)
 for skill in ["impact","rain","leader","storm","tide","current","wake","pillar"]:
  if skill=="tide" and not sea:continue
  await rest()
  await load("res://skills/%s.gd"%skill).setup(self)
 layer("wet",sheet(72,64),preload("res://skills/wet.gdshader"),56,-8)

# Lets the picture behind a loading page or the menu go on. The library's own stage has neither.
func rest()->void:
 if not sea:await world.breathe()

func sheet(w:int,h:int)->PlaneMesh:
 var m:=PlaneMesh.new()
 m.subdivide_width=w-1
 m.subdivide_depth=h-1
 return m

# One static grid per type. UV follows each strip, VERTEX.z identifies the strip in its draw batch.
func bands(count:int,segments:int,across:=1)->ArrayMesh:
 return woven("bands",count,segments,across)

func layer(key:String,mesh:Mesh,shader:Shader,n:int,order:=0,low:Mesh=null)->void:
 var mat:=ShaderMaterial.new()
 mat.shader=shader
 mat.render_priority=order
 mat.set_shader_parameter("fibre",fibre)
 mat.set_shader_parameter("terrain",height_field)
 if key in ["wings","azure","wake","haze","flecks","spatter"]:
  mat.set_shader_parameter("run",Book.RUN)
  mat.set_shader_parameter("skip",Vector2(Book.DASH_JUMP,Book.AIR))
 if key in ["volley","tails"]:mat.set_shader_parameter("duration",Book.ROWS.rain.volley)
 if key in ["spear","tines"]:mat.set_shader_parameter("paint",world.picture("tide-spear"))
 add_layer(key,mesh,mat,n,false)
 if low:
  reduced[key]="far-"+key
  add_layer(reduced[key],low,mat,n,false)

func add_layer(key:String,mesh:Mesh,mat:Material,n:int,shadow:bool)->void:
 if lists.has(key):push_error("two layers are called "+key)
 var node:MultiMeshInstance3D=world.batch(mesh,mat,shadow)
 node.reparent(self,false)
 node.layers=1|(1<<16)
 node.multimesh.use_colors=true
 register(key,node,n)

func begin()->void:
 super.begin()
 projected=false

# Watcher volumes are undeformed [-1,1] boxes, including the skewed pyres. Keep every box that touches the view.
func outside(p:Vector3,b:Basis)->bool:
 if not projected:
  var eye:Camera3D=world.cam
  clip=eye.get_camera_projection()*Projection(eye.get_camera_transform().affine_inverse())
  projected=true
 var at:=clip*Vector4(p.x,p.y,p.z,1.)
 var span:=half_axis(b.x)+half_axis(b.y)+half_axis(b.z)
 var far:=at.w+span.w
 return absf(at.x)>far+span.x or absf(at.y)>far+span.y or far<0.

func half_axis(v:Vector3)->Vector4:
 return (clip*Vector4(v.x,v.y,v.z,0.)).abs()

func emit(key:String,p:Vector3,b:Basis,custom:Color)->void:
 match key:
  "blast","tail","gleam","pyre":
   # Even maximum density falls below blast's .004 cutoff once gone drops below .0025.
   if key=="blast" and custom.g>=.98*custom.a:return
   if outside(p,b):return
 if distant and reduced.has(key):key=reduced[key]
 super.emit(key,p,b,custom)

func on_ground(p:Vector3)->Vector3:
 p.y=floor_at(p)
 return p

func wash(p:Vector3,r:float,t:float,life:float,swirl:bool)->void:
 if t>=0. and t<life:
  emit("wet",p,Basis.from_scale(Vector3(r,1.,r)),Color(float(swirl),t,life,1.))
