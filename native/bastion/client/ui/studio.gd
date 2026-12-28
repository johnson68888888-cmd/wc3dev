# A separate little world with one body, the web client's portrait lights and a camera on its head. It shares meshes and
# textures with the battlefield, draws thirty times a second at most, and nothing at all when no panel shows it.
extends Node
const SIZE=288
const STEP=33
var asked:=-1
var shown:=-1
var world_id:=0
var faces:Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://faces.json"))
var view:=SubViewport.new()
var eye:=Camera3D.new()
var body:=Node3D.new()
var key_light:=DirectionalLight3D.new()
var rim_light:=DirectionalLight3D.new()
var inks:=[]
var idle:=[60,20,3.]
var clock:=0.
var last:=0

func _init()->void:
 view.size=Vector2i(SIZE,SIZE)
 view.own_world_3d=true
 view.msaa_3d=Viewport.MSAA_4X
 view.positional_shadow_atlas_size=0
 view.render_target_update_mode=SubViewport.UPDATE_DISABLED
 var sky:=Environment.new()
 sky.background_mode=Environment.BG_COLOR
 sky.background_color=Color("#16151a")
 sky.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
 sky.ambient_light_color=Color("#cfc8c0")
 sky.ambient_light_energy=.42
 var node:=WorldEnvironment.new()
 node.environment=sky
 view.add_child(node)
 eye.fov=25.
 eye.near=.02
 eye.far=40.
 view.add_child(eye)
 key_light.light_color=Color("#ffe4c4")
 key_light.basis=Basis.looking_at(-Vector3(-2,3,4))
 rim_light.basis=Basis.looking_at(-Vector3(2,2,-2))
 rim_light.light_energy=3.6/PI
 view.add_child(key_light)
 view.add_child(rim_light)
 view.add_child(body)
 add_child(view)

func picture()->Texture2D:return view.get_texture()

func show_body(world,k:int)->bool:
 asked=k
 if k==shown and world_id==world.get_instance_id():return true
 var d:Dictionary=world.rules.units[k]
 var art:String=d.get("model",d.key)
 if not faces.has(art):return false
 var parts:Array=world.roster[k][0].filter(func(id):return id.get_slice("|",1)==art or id.contains("-held"))
 for id in parts:
  if not world.squads.has(id) or not world.squads[id].material_override is ShaderMaterial:return false
 for node in body.get_children():node.free()
 inks.clear()
 for id in parts:
  var ink:ShaderMaterial=world.squads[id].material_override.duplicate()
  ink.set_shader_parameter("single",true)
  ink.set_shader_parameter("tint",Vector3.ONE)
  var node:=MeshInstance3D.new()
  node.mesh=world.squads[id].multimesh.mesh
  node.material_override=ink
  node.custom_aabb=AABB(Vector3.ONE*-60.,Vector3.ONE*120.)
  body.add_child(node)
  inks.append(ink)
 var f:Dictionary=faces[art]
 body.rotation.y=f.yaw
 var at:=Vector3(f.at[0],f.at[1],f.at[2])
 var reach:float=f.frame[0]/(2.*tan(deg_to_rad(12.5)))
 var turn:float=f.frame[1]
 var pitch:float=f.frame[2]
 var spot:=at+reach*Vector3(cos(pitch)*sin(turn),sin(pitch),cos(pitch)*cos(turn))
 eye.look_at_from_position(spot,at)
 key_light.light_energy=f.frame[3]/PI
 rim_light.light_color=Color(f.rim)
 idle=f.idle
 shown=k
 world_id=world.get_instance_id()
 clock=0.
 return true

func _process(delta:float)->void:
 if asked<0:return
 clock+=delta*.85
 var now:=Time.get_ticks_msec()
 if now-last<STEP:return
 last=now
 var pose:float=idle[0]+fmod(clock/idle[2],1.)*(idle[1]-1.)
 for ink in inks:ink.set_shader_parameter("pose",pose)
 view.render_target_update_mode=SubViewport.UPDATE_ONCE
