# Bounded draw lists. A single cast can submit a whole group of moving particles in one transform.
extends Node3D
const STAMP=preload("res://hero/trace.gdshader")
const SOLID=preload("res://hero/solid.gdshader")
const VEIL=preload("res://hero/veil.gdshader")
const PATH=preload("res://hero/path.gdshader")
const LIGHT_ICE=Color("#5db8ff")
const LIGHT_SUN=Color("#ffcd71")
const LIGHT_FIRE=Color("#fe8232")
const CLOD=Vector3(.2,.145,.1)
const CINDER=Vector3(.105,.082,.07)
const RUST=Vector3(.17,.06,.05)
var world
var defs:Dictionary
var lists:={}
var batches:={}
var live:={}
var touched:Array[String]=[]
var used:=0
var overflow:=false
var tint:=Color.WHITE
var lamps:=[]
var active:=0
var randoms:Array[Vector4]=[]
var jaw:=Vector3.ZERO
var dragon:=MeshInstance3D.new()
var height_field:ImageTexture

static func parts(n:int)->ArrayMesh:
 var verts:=PackedVector3Array()
 var coords:=PackedVector2Array()
 var ix:=PackedInt32Array()
 for j in n:
  for corner in [Vector2.ZERO,Vector2.RIGHT,Vector2.ONE,Vector2.DOWN]:
   verts.append(Vector3(corner.x-.5,corner.y-.5,j))
   coords.append(corner)
  for k in [0,1,2,2,3,0]:ix.append(j*4+k)
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=verts
 data[Mesh.ARRAY_TEX_UV]=coords
 data[Mesh.ARRAY_INDEX]=ix
 return preload("res://world/batches.gd").triangles(data)

func group(key:String,mesh:Mesh,shader:Shader,capacity:int,family:=-1)->void:
 var mat:=ShaderMaterial.new()
 mat.shader=shader
 if family>=0:
  mat.set_shader_parameter("family",family)
  mat.set_shader_parameter("paint",world.picture(key))
 elif shader!=PATH:
  mat.set_shader_parameter("terrain",height_field)
 var layer:MultiMeshInstance3D=world.batch(mesh,mat,family>=0)
 register(key,layer,capacity)

func register(key:String,layer:MultiMeshInstance3D,capacity:int)->void:
 layer.hide()
 batches[key]=layer
 touched.append("")
 layer.multimesh.instance_count=capacity
 layer.multimesh.visible_instance_count=0
 lists[key]=layer.multimesh
 live[key]=0

func prepare(host)->void:
 world=host
 defs=host.rules.champion
 var img:=Image.create_from_data(321,321,false,Image.FORMAT_RF,host.world_h.to_byte_array())
 height_field=ImageTexture.create_from_image(img)
 var flat:=PlaneMesh.new()
 flat.subdivide_depth=26
 flat.subdivide_width=26
 group("stamp",flat,STAMP,72)
 var sheet:=PlaneMesh.new()
 sheet.subdivide_depth=48
 sheet.subdivide_width=8
 group("path",sheet,PATH,84)
 group("cloud",parts(36),VEIL,80)
 group("wisps",parts(13),VEIL,120)
 group("soot",QuadMesh.new(),preload("res://dust.gdshader"),420)
 await host.breathe()
 for prop in ["schist","basalt","iceSpire"]:
  group(prop,world.mesh_for(prop),SOLID,256,1 if prop=="iceSpire" else 0)
 for j in 7:
  var l:=OmniLight3D.new()
  l.light_specular=.6
  l.omni_attenuation=1.42
  l.hide()
  add_child(l)
  lamps.append(l)
 for i in 291:
  var a:=fposmod(2.39996323*i,TAU)
  randoms.append(Vector4(sin(a),cos(a),fposmod(71.0137*sin(i*43.12+0.51),1.),fposmod(sin(i*38.146+.71)*293.4,1.)))
 await host.breathe()
 dragon.mesh=world.mesh_for("frost-wyrm")
 dragon.material_override=world.material_for("frost-wyrm",true,Vector3(.86,1.27,1.49))
 dragon.custom_aabb=AABB(Vector3(-6,-5,-11),Vector3(12,10,16))
 dragon.hide()
 add_child(dragon)

func begin()->void:
 active=0
 for i in used:live[touched[i]]=0
 dragon.hide()
 jaw=Vector3.ZERO

func finish()->void:
 var kept:=0
 for i in used:
  var k:=touched[i]
  var m:MultiMesh=lists[k]
  var n:int=live[k]
  if n>0:
   touched[kept]=k
   kept+=1
  if m.visible_instance_count==n:continue
  if n==0 or m.visible_instance_count==0:batches[k].visible=n>0
  m.visible_instance_count=n
 used=kept
 for i in range(active,lamps.size()):lamps[i].hide()

func lamp(p:Vector3,tint:Color,radius:float,energy:float)->void:
 if active>=lamps.size() or energy<.08:return
 var obj:OmniLight3D=lamps[active]
 obj.position=p+Vector3.UP*minf(2.4,.31*radius)
 obj.light_color=tint
 obj.light_energy=energy
 obj.omni_range=radius
 obj.show()
 active+=1

func emit(layer:String,p:Vector3,b:Basis,custom:Color)->void:
 var list:MultiMesh=lists[layer]
 var i:int=live[layer]
 if i>=list.instance_count:
  overflow=true
  return
 if i==0 and list.visible_instance_count==0:
  touched[used]=layer
  used+=1
 list.set_instance_transform(i,Transform3D(b,p))
 list.set_instance_custom_data(i,custom)
 if list.use_colors:list.set_instance_color(i,tint)
 live[layer]=i+1

func stamp(p:Vector3,r:float,kind:int,t:float,life:float,strength:=1.)->void:
 if t<life:emit("stamp",p,Basis.from_scale(Vector3(r,1.,r)),Color(kind,t,life,strength))

func veil(p:Vector3,r:float,h:float,kind:int,t:float,life:float,id:float,many:=false)->void:
 if t<life:emit("cloud" if many else "wisps",p,Basis.from_scale(Vector3(r,h,r)),Color(kind,t,life,id))

# Lit earth smoke thrown outwards from a circle. `reach` is how far it rolls past the edge.
func skirt(p:Vector3,r:float,reach:float,t:float,tone:Vector3,count:int,salt:int)->void:
 if t<=0. or t>1.9:return
 var run:=1.-exp(-t*4.6)
 var cover:=.66*smoothstep(1.9,.2,t)*smoothstep(0.,.05,t)
 for i in count:
  var v:=randoms[(salt+i*7)%randoms.size()]
  var a:=TAU*(i+v.z*.8)/count
  var far:=r+reach*run*(.5+.7*v.w)
  var at:=p+Vector3(cos(a)*far,0.,sin(a)*far)
  at.y=floor_at(at)+.35+v.z*v.z*2.4*run+t*.5
  var size:=(1.1+t*1.7+v.w*.8)*clampf(r*.4,.6,1.25)
  emit("soot",at,Basis.from_scale(Vector3(size,size,1.)),Color(tone.x*(.8+.4*v.z),tone.y*(.8+.4*v.z),
   tone.z*(.8+.4*v.z),cover))

func arc(p:Vector3,r:float,kind:int,age:float,life:float,angle:float)->void:
 if age<life:emit("path",p,Basis.from_scale(Vector3(r,1.,r)),Color(kind,age,life,angle))

func stream(p:Vector3,q:Vector3,w:float,kind:int,age:float,life:float)->void:
 if age>=life or p.distance_squared_to(q)<.0001:return
 var out:=p.direction_to(q)
 var up:Vector3=world.cam.global_basis.z
 if absf(out.dot(up))>.99:up=Vector3.UP
 var right:=up.cross(out).normalized()
 var axes:=Basis(right*w,out.cross(right),out*p.distance_to(q)*.5)
 emit("path",(p+q)*.5,axes,Color(kind,age,life,1.))

func ground(v:Array)->Vector3:
 return Vector3(v[0],world.elevation(Vector2(v[0],v[1])),v[1])

func floor_at(p:Vector3)->float:
 return world.elevation(Vector2(p.x,p.z))

func dragon_view(state:Dictionary,back:float)->void:
 var w:Dictionary=state.dragon
 var tick:float=state.step-back
 if w.until<=tick or w.born<=0:return
 var spell:Dictionary=defs.spells[19].ranks[w.lv]
 var age:float=maxf(0.,tick-w.born)*.05
 var entry:=smoothstep(0.,spell.arrive,age)
 var depart:=smoothstep(0.,.88,(w.until-tick)*.05)
 var p:=ground(w.pos).lerp(ground(w.prev),back)
 var flap:=age*1.04
 var breath:float=(tick-w.shot)*.05
 var is_moving:bool=w.pos!=w.prev
 var pose:float=20. if is_moving else 0.
 if w.shot>0 and breath>=0. and breath<.78:pose=40.+breath/.78*19.
 else:pose+=fposmod(flap,1.)*19.
 var angle:float=w.yaw
 var level:float=1.+.012*floorf(state.leader.soul/defs.summon.souls.per)
 var sc:=maxf(.01,1.01*entry*depart*level)
 var fly=defs.flight
 var altitude:float=p.y+fly.body*level
 for site in state.sites:
  if p.distance_squared_to(Vector3(site.x,site.y,site.z))<49.:
   altitude=maxf(altitude,site.y+world.rules.buildings[site.k].height+3.8)
 var dip:=sin(flap*TAU)*.17
 p.y=altitude+dip+(1.-entry)*6.5+(1.-depart)*5.2
 dragon.position=p
 dragon.rotation=Vector3(.046*sin(flap*TAU)+.63*sin(entry*PI),angle,.17*cos(flap*PI))
 dragon.scale=Vector3.ONE*sc
 dragon.material_override.set_shader_parameter("pose",pose)
 dragon.show()
 var index:=floori(pose)
 var a:Array=defs.jaw[index]
 var b:Array=defs.jaw[mini(index+1,59)]
 var local:=Vector3(a[0],a[1],a[2]).lerp(Vector3(b[0],b[1],b[2]),pose-index)
 jaw=dragon.transform*local
