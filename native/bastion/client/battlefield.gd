# Only draw state crosses this boundary. One batch per material and detail level.
extends "res://world/roster.gd"
const Ids=preload("res://identity.gd")
const Field=preload("res://world/surface.gd")
const Prefs=preload("res://ui/prefs.gd")
const Visual=preload("res://hero/effects.gd")
var visual:=Visual.new()
var loot:=preload("res://gear/trophies.gd").new()
const Curses=preload("res://war/effects.gd")
var curses
var halls:=preload("res://frontier/workshop.gd").new()
var dens:=preload("res://frontier/dens.gd").new()
var works:=preload("res://city/works.gd").new()
var impacts:=preload("res://world/impacts.gd").new()
var water:=preload("res://deeds/water.gd").new()
var forge:=preload("res://deeds/forge.gd").new()
var horde:=preload("res://deeds/horde.gd").new()
var homes:=preload("res://colony/air.gd").new()
var watch:=preload("res://city/watch.gd").new()
var current:Dictionary
const CombatAudio=preload("res://hero/audio.gd")
var voices:=CombatAudio.new()
var scape:=preload("res://world/soundscape.gd").new()
const Marks=preload("res://marks.gdshader")
var signs:=preload("res://world/signs.gd").new()
var floats:=preload("res://world/floats.gd").new()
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
var fx:=[]
var banners:MultiMeshInstance3D
var previous_detail:=-1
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
 meshes.merge(read_json("director").troops)
 rules=catalog
 prepare_army(self)
 world_h=FileAccess.get_file_as_bytes(folder+"terrain.bin").to_float32_array()
 var trunks:=PackedFloat32Array()
 for t in read_json("forest")[1]:
  if not t[5]:
   trunks.append(t[0])
   trunks.append(t[2])
 sim.configure(trunks,world_h,ProjectSettings.globalize_path(folder))
 cam.fov=40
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
 add_child(works)
 works.prepare(self)
 add_child(dens)
 dens.prepare(self)
 add_child(impacts)
 impacts.prepare(self)
 add_child(water)
 water.prepare(self)
 add_child(forge)
 forge.prepare(self)
 add_child(horde)
 horde.prepare(self)
 add_child(homes)
 homes.prepare(self)
 water.land()
 add_child(watch)
 watch.prepare(self)
 add_child(loot)
 loot.prepare(self)
 var tracer:=ShaderMaterial.new()
 tracer.shader=Marks
 fx.append(batch(QuadMesh.new(),tracer,false))
 add_child(signs)
 signs.prepare(self)
 var glass:=CanvasLayer.new()
 glass.layer=0
 add_child(glass)
 glass.add_child(floats)
 floats.prepare(self)
 var cloth:=PlaneMesh.new()
 cloth.size=Vector2.ONE
 cloth.subdivide_width=11
 cloth.subdivide_depth=6
 var dye:=ShaderMaterial.new()
 dye.shader=preload("res://world/pennant.gdshader")
 banners=batch(cloth,dye,false)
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
 pitch=clampf(lerpf(.72,1.08,smoothstep(14.,115.,zoom))+tilt,.45,1.4)
 var centre:=Vector3(focus.x,elevation(focus)+.5,focus.y)
 cam.position=centre+Vector3(sin(bearing)*cos(pitch),sin(pitch),cos(bearing)*cos(pitch))*zoom
 cam.look_at(centre,Vector3.UP)
 field.sun.directional_shadow_max_distance=clampf(zoom*1.72,52.,270.)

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
 # Start on the camera's own plateau. A ray cast only at sea level can land behind a cliff.
 var y:=elevation(focus)
 var pos:=origin+ray*((y-origin.y)/ray.y)
 for _i in 3:
  var h:=elevation(Vector2(pos.x,pos.z))
  if absf(h-y)<.005:return Vector2(pos.x,pos.z)
  var next:=origin+ray*((h-origin.y)/ray.y)
  var offset:=elevation(Vector2(next.x,next.z))-h
  # At a slope the two samples can alternate across the surface.
  if (h-y)*offset<0.:
   var high:=pos if pos.y>next.y else next
   var low:=pos if pos.y<next.y else next
   for j in 9:
    pos=(low+high)*.5
    if elevation(Vector2(pos.x,pos.z))>pos.y:low=pos
    else:high=pos
   break
  pos=next
  y=h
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
const FINE:=37.
# Halls farther away than this use their plain mesh.
const PLAIN:=73.
func detail()->int:
 return 2 if zoom>112. else (1 if zoom>51. else 0)

# Close up, only the soldiers around the view are drawn. The margin covers their shadows and a short pan.
func reach()->float:
 return zoom*(.61+.53/sin(pitch))+12.

func stale()->bool:
 if detail()!=previous_detail:return true
 return previous_detail==0 and (Vector2(gathered.x,gathered.y).distance_to(focus)>4. or absf(reach()-gathered.z)>3.)

var hide_marks:=false
# Where the wheel wants the camera, and the spot under the pointer that stays put. Below zero: at rest.
var reach_for:=-1.
var pinned:=Vector2.ZERO
var pointer:=Vector2.ZERO
# Where the camera turns to, eased like the zoom.
var turn_for:=0.
var turning:=false

func wheel(p:Vector2,factor:float)->void:
 reach_for=clampf((zoom if reach_for<0. else reach_for)*factor,Prefs.CAM_LOW,maxf(zoom,Prefs.of("camMax")))
 pointer=p
 pinned=ground(p)

func turn(by:float)->void:
 if not turning:turn_for=bearing
 turning=true
 turn_for+=by

func glide(dt:float)->bool:
 if turning:
  bearing=lerpf(bearing,turn_for,1.-exp(-dt*10.))
  if absf(bearing-turn_for)<.0005:
   bearing=wrapf(turn_for,-PI,PI)
   turning=false
 if reach_for<0.:return turning
 zoom=lerpf(zoom,reach_for,1.-exp(-dt*10.))
 if absf(zoom-reach_for)<zoom*.002:
  zoom=reach_for
  reach_for=-1.
 camera_update()
 focus+=pinned-ground(pointer)
 return true

# A jump to a stored place. Nothing keeps easing afterwards.
func stand(p:Vector2,far:float,turned:float,leaned:=0.)->void:
 focus=p
 zoom=clampf(far,Prefs.CAM_LOW,Prefs.CAM_HIGH)
 bearing=wrapf(turned,-PI,PI)
 tilt=clampf(leaned,-.29,.32)
 reach_for=-1.
 turning=false
# Heavy blows and falling buildings move the camera a little, less the farther away they are.
# Steps between the newest state and the moment shown.
var rewind:=0.
var quake:=0.
var shaken:=0
## The laboratory holds the picture still, so that a move can be judged.
var calm:=false
func jolt(p:Vector2,power:float)->void:
 if not calm and Prefs.of("shake"):quake=maxf(quake,power*clampf(1.4-p.distance_to(focus)/zoom,0.,1.))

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
 signs.update()

func troops()->void:
 if not current.war.actors.is_empty() and not curses:
  curses=Curses.new()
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
  if visual.brutes.knows(self,k):visual.brutes.note(self,k,buf)
  if lod==0:
   split(k)
   continue
  for part in roster[k][lod]:
   if not squads.has(part):ensure_part(self,k,part)
   upload(squads[part],buf)
 markers(hide_marks)
 upload(fx[0],sim.batch(-1))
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
   # A close body throws the shadow of its crowd mesh: nobody can tell, and a full one is drawn once instead of five times.
   var shade:String=crowd[i]+"|shade"
   present_part(k,shade,close)
   if not close.is_empty():
    squads[full[i]].cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    squads[shade].cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
   present_part(k,crowd[i],rest)

func present_part(k:int,part:String,buf:PackedFloat32Array)->void:
 if buf.is_empty():return
 if not squads.has(part):ensure_part(self,k,part)
 upload(squads[part],buf)

func animate(back:float)->void:
 rewind=back
 signs.animate(back,get_process_delta_time())
 if quake>0. or cam.h_offset!=0.:sway()
 if curses:curses.present(current,back)
 field.flow(self,maxf(0.,current.step-back)*.05)
 halls.animate(maxf(0.,current.step-back)*.05)
 dens.animate(maxf(0.,current.step-back)*.05)
 works.animate(maxf(0.,current.step-back)*.05,get_process_delta_time())
 topple(get_process_delta_time())
 impacts.animate(maxf(0.,current.step-back)*.05)
 watch.animate(current.step-back)
 loot.animate(current.step-back)
 visual.rites.spin.turn(self,back)
 visual.present(current,back)
 water.present(back,get_process_delta_time())
 forge.present(back,get_process_delta_time())
 horde.present(back,get_process_delta_time())
 if banners.visible:banners.material_override.set_shader_parameter("rewind",Vector2(back,(current.step-back)*.05))
 for node in squads.values():
  if node.visible:node.material_override.set_shader_parameter("backtime",back)
 for node in fx:node.material_override.set_shader_parameter("backtime",back)
 fx[0].material_override.set_shader_parameter("sun",field.sun.global_basis.z)
 watch.shine(back)

func load_land(meta)->void:
 works.clear()
 dens.clear()
 impacts.clear()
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
 water.land()
 forge.land()
 horde.land()
 homes.land()
 visual.height_field.set_image(Image.create_from_data(height_side+1,height_side+1,false,Image.FORMAT_RF,world_h.to_byte_array()))
 signs.ground_changed()
 floats.clear()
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
 falling.clear()

func update_trees()->void:
 var list:PackedInt32Array=sim.felled()
 if list.size()==cut.size():return
 # A handful gives way to a building or a saw before our eyes. More than that is a battle being loaded.
 var seen:=list.size()-cut.size()<=30 and not current.is_empty()
 for i in list:
  if cut.has(i):continue
  if seen:
   falling[i]=0.
   continue
  var record:Array=field.trunks[i]
  record[0].set_instance_transform(record[1],Transform3D(Basis.IDENTITY,Vector3(0,-55,0)))
 cut=list

# It tips over away from the wind, faster and faster, lies for a moment and is gone.
var falling:={}
func topple(dt:float)->void:
 for i in falling.keys():
  var age:float=falling[i]+dt
  falling[i]=age
  var record:Array=field.trunks[i]
  var stood:Transform3D=record[2]
  if age>2.4:
   falling.erase(i)
   record[0].set_instance_transform(record[1],Transform3D(Basis.IDENTITY,Vector3(0,-55,0)))
   continue
  var way:=fposmod(i*2.4,TAU)
  var tip:=minf(age/.9,1.)
  var lean:=1.5*tip*tip-.05*exp(-maxf(age-.9,0.)*7.)*sin(maxf(age-.9,0.)*24.)
  var turn:=Basis(Vector3(cos(way),0.,sin(way)),lean)
  record[0].set_instance_transform(record[1],Transform3D(turn*stood.basis,stood.origin-Vector3(0,1.4*maxf(age-1.5,0.),0)))

func tiny_map()->void:
 var img:=Image.create_from_data(span,span,false,Image.FORMAT_RGBA8,sim.minimap())
 if minimap.get_width()!=span:minimap.set_image(img)
 else:minimap.update(img)

# Both detail levels and the finish of a building as it is laid out.
func plan(k:int)->Array:
 var d:Dictionary=rules.buildings[k]
 if d.model.begins_with("spire-") or d.model.begins_with("mech-"):return works.forms.whole(d.model)
 var part:Dictionary=works.forms.form("ballistaFull" if d.model=="ballista" else d.model,works.source_of(k))[0]
 return [part.near,part.far,part.skin,1.]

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
