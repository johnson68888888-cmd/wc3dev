# Only draw state crosses this boundary. One batch per material and detail level.
extends "res://geometry.gd"
const Field=preload("res://field.gd")
const Visual=preload("res://hero/effects.gd")
var visual:=Visual.new()
var loot:=preload("res://gear/trophies.gd").new()
var curses
var watch:=preload("res://city/watch.gd").new()
var current:Dictionary
const CombatAudio=preload("res://hero/audio.gd")
var voices:=CombatAudio.new()
const Marks=preload("res://marks.gdshader")
var sim
var rules:Dictionary
var field:Node3D
var cam:=Camera3D.new()
var focus:=Vector2.ZERO
var zoom:=26.0
var pitch:=.85
var world_h:PackedFloat32Array
var squads:={}
var sites:={}
var blueprints:={}
var ghost:=MeshInstance3D.new()
var ghost_ink:=StandardMaterial3D.new()
var fx:=[]
var previous_detail:=-1
var minimap:=ImageTexture.new()
var sound:=[]
var last_sound:=[]
var muted:=false
var cut:=PackedInt32Array()

func prepare(dir:String)->void:
 folder=dir
 meshes=read_json("geometry")
 rules=read_json("rules")
 sim=ClassDB.instantiate("BastionSim")
 world_h=FileAccess.get_file_as_bytes(folder+"terrain.bin").to_float32_array()
 var trunks:=PackedFloat32Array()
 for t in read_json("forest")[1]:
  if not t[5]:
   trunks.append(t[0])
   trunks.append(t[2])
 sim.configure(FileAccess.get_file_as_string(folder+"rules.json"),trunks,world_h)
 field=Field.new()
 add_child(field)
 field.build_world(self,false)
 cam.fov=48
 cam.far=440
 cam.near=.45
 add_child(cam)
 cam.make_current()
 add_child(voices)
 voices.prepare(self)
 add_child(visual)
 visual.prepare(self)
 add_child(watch)
 watch.prepare(self)
 add_child(loot)
 loot.prepare(self)
 for i in 3:
  var ink:=ShaderMaterial.new()
  ink.shader=Marks
  ink.set_shader_parameter("layer",i)
  fx.append(batch(QuadMesh.new(),ink,false))
 ghost_ink.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
 ghost_ink.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
 ghost.material_override=ghost_ink
 ghost.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 ghost.hide()
 add_child(ghost)
 for key in ["twang","slash","boom","hammer","build","crash","horn","coin","deny","splat","crack","bell"]:
  var player:=AudioStreamPlayer.new()
  player.stream=AudioStreamWAV.load_from_file(folder+key+".wav")
  player.volume_db=-8.
  add_child(player)
  sound.append(player)
  last_sound.append(0)

func camera_update()->void:
 focus=focus.clamp(Vector2(-92,-92),Vector2(92,92))
 pitch=lerpf(.82,1.04,clampf((zoom-27.)/100.,0.,1.))
 var centre:=Vector3(focus.x,elevation(focus),focus.y)
 cam.position=centre+Vector3(0.,sin(pitch),cos(pitch))*zoom
 cam.look_at(centre,Vector3.UP)
 field.sun.directional_shadow_max_distance=clampf(zoom*2.1,52.,270.)

func elevation(p:Vector2)->float:
 return world_h[clampi(roundi(p.x)+160,0,320)+321*clampi(roundi(p.y)+160,0,320)]

func ground(p:Vector2)->Vector2:
 var ray:=cam.project_ray_normal(p)
 var origin:=cam.project_ray_origin(p)
 var pos:=origin-ray*(origin.y/ray.y)
 for _i in 2:pos=origin+ray*((elevation(Vector2(pos.x,pos.z))-origin.y)/ray.y)
 return Vector2(pos.x,pos.z)

func pixel(p:Vector2,h:=0.)->Vector2:
 return cam.unproject_position(Vector3(p.x,elevation(p)+h,p.y))

func batch(geo:Mesh,mat:Material,shadow:bool)->MultiMeshInstance3D:
 var node:=MultiMeshInstance3D.new()
 var m:=MultiMesh.new()
 m.transform_format=MultiMesh.TRANSFORM_3D
 m.use_custom_data=true
 m.mesh=geo
 m.custom_aabb=AABB(Vector3(-109,-10,-109),Vector3(218,48,218))
 node.multimesh=m
 node.material_override=mat
 if not shadow:node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(node)
 return node

func upload(node:MultiMeshInstance3D,buf:PackedFloat32Array)->void:
 var n:=buf.size()>>4
 node.visible=n>0
 if not n:return
 var m:=node.multimesh
 if m.instance_count!=n:m.instance_count=n
 m.buffer=buf

func detail()->int:
 return 2 if zoom>92 else (1 if zoom>55 else 0)

var hide_marks:=false

func markers(hidden:bool)->void:
 hide_marks=hidden
 var spots:PackedFloat32Array=PackedFloat32Array() if hidden else sim.batch(-2)
 upload(fx[0],spots)
 upload(fx[1],spots)

func troops()->void:
 if not current.war.actors.is_empty() and not curses:
  curses=load("res://war/effects.gd").new()
  add_child(curses)
  curses.prepare(self)
 if curses:curses.last_tick=-1.
 watch.update(current)
 loot.update(current)
 var lod:=detail()
 previous_detail=lod
 for node in squads.values():node.visible=false
 for k in rules.units.size():
  var buf:PackedFloat32Array=sim.batch(k)
  if buf.is_empty():continue
  var u:Dictionary=rules.units[k]
  var key:String=u.key
  var variant:String=key+["","-mass","-horizon"][lod]
  if meshes.has(variant):key=variant
  var color:=Vector3(1.34,1.48,1.65) if k<10 or k in [15,24] else Vector3(1.,1.05,.91)
  var gear:Array=u.gear
  if k==24:gear=["hammer"+["","-mass","-horizon"][lod]]
  for part in [key]+gear:
   if not squads.has(part):
    var ink:=material_for(part,false,color)
    if meshes[part].has("glow"):
     ink.set_shader_parameter("glow_mask",tex(part+"Emissive-0"))
     ink.set_shader_parameter("surface_map",tex(part+"MetallicRoughness-3"))
     ink.set_shader_parameter("glow_power",meshes[part].glow)
    squads[part]=batch(mesh_for(part),ink,true)
   upload(squads[part],buf)
 markers(hide_marks)
 upload(fx[2],sim.batch(-1))

func animate(back:float)->void:
 if curses:curses.present(current,back)
 watch.animate(current.step-back)
 loot.animate(current.step-back)
 visual.present(current,back)
 for node in squads.values():
  if node.visible:node.material_override.set_shader_parameter("backtime",back)

func reset_trees()->void:
 loot.last=-1
 for i in cut:
  var record:Array=field.trunks[i]
  record[0].set_instance_transform(record[1],record[2])
 cut.clear()

func update_trees()->void:
 var list:PackedInt32Array=sim.felled()
 if list.size()==cut.size():return
 for i in list:
  if cut.has(i):continue
  var record:Array=field.trunks[i]
  record[0].set_instance_transform(record[1],Transform3D(Basis.IDENTITY,Vector3(0,-55,0)))
 cut=list

func tiny_map()->void:
 var img:=Image.create_from_data(192,192,false,Image.FORMAT_RGBA8,sim.minimap())
 if minimap.get_width()==0:minimap.set_image(img)
 else:minimap.update(img)

func tex(key:String)->Texture2D:
 var img:=Image.load_from_file(folder+key+".webp")
 img.generate_mipmaps()
 return ImageTexture.create_from_image(img)

func plan(k:int,tier:=0)->Array:
 var d:Dictionary=rules.buildings[k]
 var key:String=d.key
 if tier>0 and k in [1,8]:key+="2"
 if blueprints.has(key):return blueprints[key]
 var mat:=StandardMaterial3D.new()
 mat.albedo_texture=picture(key)
 mat.roughness_texture=tex(key+"MetallicRoughness-1")
 mat.roughness_texture_channel=BaseMaterial3D.TEXTURE_CHANNEL_GREEN
 mat.metallic_texture=mat.roughness_texture
 mat.metallic_texture_channel=BaseMaterial3D.TEXTURE_CHANNEL_BLUE
 mat.metallic=.75
 mat.normal_enabled=true
 mat.normal_texture=tex(key+"Normal-2")
 var ratio:float=d.height/meshes[key].max[1] if d.key==key else 1.
 var pair:=[mesh_for(key),mesh_for(key+"-far"),mat,ratio]
 blueprints[key]=pair
 return pair

func buildings(list:Array)->void:
 var live:={}
 for b in list:
  var v:=plan(b.k,b.tier)
  if not sites.has(b.id):
   var node:=MeshInstance3D.new()
   add_child(node)
   sites[b.id]=node
  live[b.id]=true
  var place:MeshInstance3D=sites[b.id]
  place.mesh=v[int(zoom>60.)]
  place.material_override=v[2]
  place.position=Vector3(b.x,b.y,b.z)
  var height:=1.
  if b.tier and b.k==4:height=rules.designs[b.k][b.tier-1].height/rules.buildings[b.k].height
  place.rotation.y=PI*.5 if b.vertical else 0.
  place.scale=Vector3(1.,height*(.19+.81*b.progress),1.)*v[3]
 for id in sites.keys():
  if not live.has(id):
   sites[id].queue_free()
   sites.erase(id)

func preview(k:int,p:Vector2,valid:bool,vertical:=false)->void:
 ghost.visible=k>0
 if k<=0:return
 var v:=plan(k)
 ghost.mesh=v[0]
 ghost.rotation.y=PI*.5 if vertical else 0.
 ghost.scale=Vector3.ONE*v[3]
 ghost.position=Vector3(p.x,elevation(p)+.06,p.y)
 ghost_ink.albedo_color=Color("#5af6b79f") if valid else Color("#fc533a99")

func silence()->void:
 voices.stop()
 for player in sound:player.stop()

func play(flags:int)->void:
 if muted:return
 var now:=Time.get_ticks_msec()
 for i in sound.size():
  if flags&(1<<i) and now-last_sound[i]>130 and not sound[i].playing:
   last_sound[i]=now
   sound[i].play()
