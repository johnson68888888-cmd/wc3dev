# Only draw state crosses this boundary. One batch per material and detail level.
extends "res://world/roster.gd"
const Ids=preload("res://identity.gd")
const Field=preload("res://world/surface.gd")
const Prefs=preload("res://ui/prefs.gd")
const Visual=preload("res://hero/effects.gd")
var visual:=Visual.new()
var loot:=preload("res://gear/trophies.gd").new()
var curses
var halls:=preload("res://frontier/workshop.gd").new()
var watch:=preload("res://city/watch.gd").new()
var current:Dictionary
const CombatAudio=preload("res://hero/audio.gd")
var voices:=CombatAudio.new()
var scape:=preload("res://world/soundscape.gd").new()
const Marks=preload("res://marks.gdshader")
var sim
var field
var span:=192
var height_side:=320
var active_land:=-2
var cam:=Camera3D.new()
var focus:=Vector2.ZERO
var zoom:=26.0
var pitch:=.85
var bearing:=0.
var tilt:=0.
var world_h:PackedFloat32Array
var sites:={}
var blueprints:={}
var ghost:=MeshInstance3D.new()
var ghost_ink:=StandardMaterial3D.new()
var fx:=[]
var banners:MultiMeshInstance3D
var previous_detail:=-1
var far_halls:=false
var gathered:=Vector3(INF,INF,0.)
var minimap:=ImageTexture.new()
var sound:={}
var last_sound:={}
var muted:=false
var cut:=PackedInt32Array()

func prepare(dir:String,session,catalog:Dictionary)->void:
 sim=session
 folder=dir
 meshes=read_json("geometry")
 rules=catalog
 prepare_army(self)
 world_h=FileAccess.get_file_as_bytes(folder+"terrain.bin").to_float32_array()
 var trunks:=PackedFloat32Array()
 for t in read_json("forest")[1]:
  if not t[5]:
   trunks.append(t[0])
   trunks.append(t[2])
 sim.configure(trunks,world_h,ProjectSettings.globalize_path(folder))
 cam.fov=48
 cam.far=530
 cam.near=.45
 add_child(cam)
 cam.make_current()
 add_child(voices)
 voices.prepare(self)
 add_child(scape)
 scape.prepare(self)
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
 var cloth:=PlaneMesh.new()
 cloth.size=Vector2.ONE
 cloth.subdivide_width=11
 cloth.subdivide_depth=6
 var dye:=ShaderMaterial.new()
 dye.shader=preload("res://world/pennant.gdshader")
 banners=batch(cloth,dye,false)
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
  player.bus="Effects"
  add_child(player)
  sound[key]=player
  last_sound[key]=0

func camera_update()->void:
 var edge:=Vector2.ONE*(span*.5-4.)
 focus=focus.clamp(-edge,edge)
 pitch=clampf(lerpf(.82,1.04,clampf((zoom-27.)/100.,0.,1.))+tilt,.53,1.36)
 var centre:=Vector3(focus.x,elevation(focus),focus.y)
 cam.position=centre+Vector3(sin(bearing)*cos(pitch),sin(pitch),cos(bearing)*cos(pitch))*zoom
 cam.look_at(centre,Vector3.UP)
 field.sun.directional_shadow_max_distance=clampf(zoom*2.1,52.,270.)

func elevation(p:Vector2)->float:
 var x:=clampf(p.x+height_side*.5,0.,height_side)
 var z:=clampf(p.y+height_side*.5,0.,height_side)
 if active_land<0:return world_h[roundi(x)+321*roundi(z)]
 var u:=mini(floori(x),height_side-1)
 var v:=mini(floori(z),height_side-1)
 var stride:=height_side+1
 var i:=u+stride*v
 var h0:=lerpf(world_h[i],world_h[i+1],x-u)
 var h1:=lerpf(world_h[i+stride],world_h[i+stride+1],x-u)
 return lerpf(h0,h1,z-v)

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
 m.custom_aabb=AABB(Vector3(-275,-15,-275),Vector3(550,72,550))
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

# Bodies nearer to the eye than this are drawn in full. Past it the crowd mesh looks the same.
const FINE:=30.
func detail()->int:
 return 2 if zoom>92 else (1 if zoom>42. else 0)

# Close up, only the soldiers around the view are drawn. The margin covers their shadows and a short pan.
func reach()->float:
 return zoom*(.75+.65/sin(pitch))+12.

func stale()->bool:
 if detail()!=previous_detail:return true
 return previous_detail==0 and (Vector2(gathered.x,gathered.y).distance_to(focus)>4. or absf(reach()-gathered.z)>3.)

var hide_marks:=false
# Where the wheel wants the camera, and the spot under the pointer that stays put. Below zero: at rest.
var reach_for:=-1.
var pinned:=Vector2.ZERO
var pointer:=Vector2.ZERO

func wheel(p:Vector2,factor:float)->void:
 reach_for=clampf((zoom if reach_for<0. else reach_for)*factor,Prefs.CAM_LOW,maxf(zoom,Prefs.of("camMax")))
 pointer=p
 pinned=ground(p)

func glide(dt:float)->bool:
 if reach_for<0.:return false
 zoom=lerpf(zoom,reach_for,1.-exp(-dt*14.))
 if absf(zoom-reach_for)<zoom*.002:
  zoom=reach_for
  reach_for=-1.
 camera_update()
 focus+=pinned-ground(pointer)
 return true

# Heavy blows and falling buildings move the camera a little, less the farther away they are.
var quake:=0.
var shaken:=0
func jolt(p:Vector2,power:float)->void:
 if Prefs.of("shake"):quake=maxf(quake,power*clampf(1.4-p.distance_to(focus)/zoom,0.,1.))

func felt(v:Dictionary)->void:
 if v.key.begins_with("calamity:") or v.key in ["rockfall","fault","meteor","pierceBoom"]:jolt(Vector2(v.p[0],v.p[1]),1.)

func sway()->void:
 var now:=Time.get_ticks_msec()
 quake*=exp(-.005*mini(now-shaken,200))
 shaken=now
 if quake<.02:quake=0.
 var t:=now*.02
 cam.h_offset=quake*.6*sin(t*1.7+sin(t))
 cam.v_offset=quake*.6*sin(t*2.3+1.)

func markers(hidden:bool)->void:
 hide_marks=hidden
 if field.monuments:field.monuments.paint(current)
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
 gathered=Vector3(focus.x,focus.y,reach())
 for node in squads.values():node.visible=false
 for k in sim.active_batches():
  var buf:PackedFloat32Array=sim.batch(k)
  if buf.is_empty():continue
  if rules.units[k].wild!="core:none":visual.actor_marks(k,buf)
  if lod==0:
   split(k)
   continue
  for part in roster[k][lod]:
   if not squads.has(part):ensure_part(self,k,part)
   upload(squads[part],buf)
 markers(hide_marks)
 upload(fx[2],sim.batch(-1))
 if current.company.multiple:upload(banners,sim.batch(-5))
 else:banners.hide()

# Each soldier gets the mesh its own distance calls for, so nothing changes shape across the whole screen at once.
func split(k:int)->void:
 var eye:=cam.position
 var full:Array=roster[k][0]
 var crowd:Array=roster[k][1]
 var everyone:PackedFloat32Array
 var close:PackedFloat32Array
 var rest:PackedFloat32Array
 if full!=crowd:
  close=sim.nearby(k,focus,gathered.z,eye,Vector2(0.,FINE))
  rest=sim.nearby(k,focus,gathered.z,eye,Vector2(FINE,1e5))
 for i in full.size():
  if full[i]==crowd[i]:
   if everyone.is_empty():everyone=sim.nearby(k,focus,gathered.z,eye,Vector2(0.,1e5))
   present_part(k,full[i],everyone)
  else:
   present_part(k,full[i],close)
   present_part(k,crowd[i],rest)

func present_part(k:int,part:String,buf:PackedFloat32Array)->void:
 if buf.is_empty():return
 if not squads.has(part):ensure_part(self,k,part)
 upload(squads[part],buf)

func animate(back:float)->void:
 if quake>0. or cam.h_offset!=0.:sway()
 if curses:curses.present(current,back)
 field.flow(self,maxf(0.,current.step-back)*.05)
 halls.animate(maxf(0.,current.step-back)*.05)
 watch.animate(current.step-back)
 loot.animate(current.step-back)
 visual.present(current,back)
 if banners.visible:banners.material_override.set_shader_parameter("rewind",Vector2(back,(current.step-back)*.05))
 for node in squads.values():
  if node.visible:node.material_override.set_shader_parameter("backtime",back)
 for node in fx:node.material_override.set_shader_parameter("backtime",back)
 watch.shine(back)

func load_land(meta)->void:
 var tag:int=-1 if meta==null else int(meta.key)*8+int(meta.sky)*2+int(meta.fog)
 if tag==active_land:
  reset_trees()
  field.seen=-1
  if meta!=null:field.extras.before=-1
  return
 if field:
  remove_child(field)
  field.queue_free()
 active_land=tag
 span=192 if meta==null else int(meta.n)
 height_side=320 if meta==null else span
 world_h=sim.heights()
 visual.height_field.set_image(Image.create_from_data(height_side+1,height_side+1,false,Image.FORMAT_RF,world_h.to_byte_array()))
 cut.clear()
 loot.last=-1
 watch.amount=-1.
 field=Field.new()
 add_child(field)
 field.setup(self,meta)
 Prefs.land()

func daylight(latest:Dictionary)->void:
 field.reveal(self,latest.vision)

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
 var img:=Image.create_from_data(span,span,false,Image.FORMAT_RGBA8,sim.minimap())
 if minimap.get_width()!=span:minimap.set_image(img)
 else:minimap.update(img)

func plan(k:int,tier:=0)->Array:
 var d:Dictionary=rules.buildings[k]
 var key:String=d.key
 if tier>0 and k in [Ids.site("house"),Ids.site("catapult")]:key+="2"
 var cached:String=d.uid+"|"+key
 if blueprints.has(cached):return blueprints[cached]
 var mat:=StandardMaterial3D.new()
 mat.albedo_texture=mod_image(self,d.texture) if d.has("texture") else picture(key)
 mat.roughness_texture=tex(key+"MetallicRoughness-1")
 mat.roughness_texture_channel=BaseMaterial3D.TEXTURE_CHANNEL_GREEN
 mat.metallic_texture=mat.roughness_texture
 mat.metallic_texture_channel=BaseMaterial3D.TEXTURE_CHANNEL_BLUE
 mat.metallic=.75
 mat.normal_enabled=true
 mat.normal_texture=tex(key+"Normal-2")
 var ratio:float=d.height/meshes[key].max[1] if d.key==key else 1.
 var pair:=[mesh_for(key),mesh_for(key+"-far"),mat,ratio]
 blueprints[cached]=pair
 return pair

func buildings(list:Array)->void:
 far_halls=zoom>60.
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
  if int(b.k) in Ids.halls:halls.attach(place,v[2],b)
  else:
   halls.release(place)
   place.material_override=v[2]
  place.position=Vector3(b.x,b.y,b.z)
  var height:=1.
  if b.tier and b.k==Ids.site("tower"):height=rules.designs[b.k][b.tier-1].height/rules.buildings[b.k].height
  place.rotation.y=PI*.5 if b.vertical else 0.
  place.scale=Vector3(1.,height*(.19+.81*b.progress),1.)*v[3]
 for id in sites.keys():
  if not live.has(id):
   halls.release(sites[id])
   sites[id].queue_free()
   sites.erase(id)

func preview(k:int,p:Vector2,valid:bool,vertical:=false)->void:
 ghost.visible=k>=0
 if k<0:return
 var v:=plan(k)
 ghost.mesh=v[0]
 ghost.rotation.y=PI*.5 if vertical else 0.
 ghost.scale=Vector3.ONE*v[3]
 ghost.position=Vector3(p.x,elevation(p)+.06,p.y)
 ghost_ink.albedo_color=Color("#5af6b79f") if valid else Color("#fc533a99")

func silence()->void:
 voices.stop()
 scape.stop()
 for player in sound.values():player.stop()

func play(key:String)->void:
 if muted or scape.covers(key):return
 var now:=Time.get_ticks_msec()
 if now-last_sound[key]>130 and not sound[key].playing:
  last_sound[key]=now
  sound[key].play()
