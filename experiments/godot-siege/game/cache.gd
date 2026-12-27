# Bounded instanced spell geometry. Each material and instance buffer is shared across the five effects.
extends Node3D
const skin=preload("res://relic.gdshader")
const ink=preload("res://flame.gdshader")
const embers=preload("res://embers.gdshader")
var batches:Dictionary={}
var amounts:Dictionary={}
var sprites:ShaderMaterial
var sparks:Dictionary={}
var orbs:Dictionary={}
var haze:Dictionary={}
var deluxe:=true

func group(key:String,mesh:Mesh,material:Material,count:int,shadows:bool)->void:
 var m:=MultiMesh.new()
 m.transform_format=MultiMesh.TRANSFORM_3D
 m.use_custom_data=true
 m.mesh=mesh
 m.instance_count=count
 m.visible_instance_count=0
 m.custom_aabb=AABB(Vector3(-60,-18,-60),Vector3(120,54,120))
 var inst:=MultiMeshInstance3D.new()
 inst.name=key
 inst.multimesh=m
 inst.material_override=material
 if not shadows:inst.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(inst)
 batches[key]=m

func solid(actors,key:String,model:String,paint:String,dye:Vector3,polish:float,count:int)->void:
 var mat:=ShaderMaterial.new()
 mat.shader=skin
 mat.set_shader_parameter("albedo_tex",actors.picture(paint))
 mat.set_shader_parameter("dye",dye)
 mat.set_shader_parameter("glaze",polish)
 group(key,actors.mesh_for(model),mat,count,true)

func initialize(a)->void:
 sprites=ShaderMaterial.new()
 sprites.shader=ink
 group("air",QuadMesh.new(),sprites,768,false)
 for j in 4:
  var bone:="bone"+str(j)
  solid(a,bone,bone,"K24",Vector3(1.6,1.55,1.38),.2,16)
 solid(a,"shale","schist","schist",Vector3(.37,.32,.31),.1,512)
 solid(a,"slab","basalt","graveSod",Vector3(1.,.87,.64),.12,32)
 solid(a,"crag","iceSpire","schist",Vector3(.092,.068,.18),.95,200)
 solid(a,"heart","boneSlug","boneSlug",Vector3(1.,.81,.62),.6,2)
 solid(a,"ivory","ramSpike","ramSpike",Vector3(1.56,1.42,1.1),.3,112)
 solid(a,"blood","thornSpire","thornSpire",Vector3(.52,.022,.05),.94,128)
 preload("res://jaw.gd").configure(self,a)
 solid(a,"tooth","thornSpire","ramSpike",Vector3(1.55,1.2,.86),.41,80)

func start(t:float)->void:
 sprites.set_shader_parameter("clock",t)
 for k in batches:amounts[k]=0
 for o in orbs.values():o.visible=false
 for o in haze.values():o.visible=false
 for o in sparks.values():o.visible=false

func finish()->void:
 for key in batches:batches[key].visible_instance_count=amounts[key]

func shape(key:String,p:Vector3,orientation:Basis,scale3:Vector3,rgb:Vector3,power:float)->void:
 var m:MultiMesh=batches[key]
 var i:int=amounts[key]
 if i>=m.instance_count:
  push_error("Overflow "+key)
  return
 var tr:=Transform3D(orientation*Basis.from_scale(scale3),p)
 m.set_instance_transform(i,tr)
 m.set_instance_custom_data(i,Color(rgb.x,rgb.y,rgb.z,power))
 amounts[key]=i+1

func sheet(p:Vector3,base:Basis,width:float,height:float,c:Vector3,kind:int)->void:
 if height>.002 and width>.002:shape("air",p,base,Vector3(width,height,1.),c,kind)

func flash(key:String,p:Vector3,hue:Vector3,power:float,radius:float)->void:
 if not deluxe or power<=.001:return
 if not orbs.has(key):
  var o:=OmniLight3D.new()
  o.shadow_enabled=false
  o.light_volumetric_fog_energy=.49
  add_child(o)
  orbs[key]=o
  var fog:=FogVolume.new()
  fog.shape=RenderingServer.FOG_VOLUME_SHAPE_ELLIPSOID
  var m:=FogMaterial.new()
  m.albedo=Color(.7,.65,.57)
  m.edge_fade=2.
  fog.material=m
  add_child(fog)
  haze[key]=fog
 var orb:OmniLight3D=orbs[key]
 orb.visible=true
 orb.position=p
 orb.light_color=Color(hue.x,hue.y,hue.z)
 orb.light_energy=power*.34
 orb.omni_range=radius
 var volume:FogVolume=haze[key]
 volume.visible=true
 volume.position=p
 volume.size=Vector3(1.4,.91,1.4)*radius
 volume.material.density=.045*clampf(power/32.,0.,1.)

func burst(key:String,p:Vector3,time:float,c:Vector3,d:float,rise:=false)->void:
 if not deluxe or time<0 or time>2.24:return
 if not sparks.has(key):
  var b:=MultiMeshInstance3D.new()
  var mm:=MultiMesh.new()
  mm.transform_format=MultiMesh.TRANSFORM_3D
  mm.mesh=QuadMesh.new()
  mm.instance_count=780 if rise else 1200
  mm.custom_aabb=AABB(-Vector3.ONE*25.,Vector3.ONE*50.)
  for i in mm.instance_count:mm.set_instance_transform(i,Transform3D.IDENTITY)
  var m:=ShaderMaterial.new()
  m.shader=embers
  m.set_shader_parameter("radius",d)
  m.set_shader_parameter("energy",1.65)
  m.set_shader_parameter("hue",c)
  m.set_shader_parameter("rise",rise)
  b.multimesh=mm
  b.material_override=m
  b.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  add_child(b)
  sparks[key]=b
 var batch:MultiMeshInstance3D=sparks[key]
 batch.visible=true
 batch.position=p
 batch.material_override.set_shader_parameter("age",time)
