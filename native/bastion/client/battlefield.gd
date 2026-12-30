# Coordinate battlefield layers, troop batches, map changes and sound.
extends "res://frame_cache.gd"
const Batches=preload("res://world/batches.gd")
func prepare(dir:String,session,catalog:Dictionary)->void:
 set_process(false)
 sim=session
 folder=dir
 Ahead.begin()
 for key in ["geometry","forest","soundscape"]:Ahead.ask(key,Ahead.parse.bind(folder+key+".json"))
 Ahead.ask("tapes",Ahead.tapes.bind(folder))
 await arrived("geometry")
 meshes=Ahead.hand("geometry")
 meshes.merge(read_json("director").troops)
 rules=catalog
 await breathe(.05)
 await prepare_army(self)
 await breathe(.15)
 world_h=FileAccess.get_file_as_bytes(folder+"terrain.bin").to_float32_array()
 var trunks:=PackedFloat32Array()
 await arrived("forest")
 for t in Ahead.hand("forest")[1]:
  if not t[5]:
   trunks.append(t[0])
   trunks.append(t[2])
 sim.configure(trunks,world_h,ProjectSettings.globalize_path(folder))
 cam.fov=40
 cam.far=530
 cam.near=.45
 add_child(cam)
 # It would draw an empty field behind the menu. load_land turns it on.
 cam.current=get_parent().lab!=null
 await prepare_layers()
 await breathe()
 await prepare_markers()
 await breathe(.58)
 for key in ["twang","slash","boom","hammer","build","crash","horn","coin","deny","splat","crack","bell"]:
  var player:=AudioStreamPlayer.new()
  player.stream=AudioStreamWAV.load_from_file(folder+key+".wav")
  player.volume_db=-8.
  player.bus="Effects"
  add_child(player)
  sound[key]=player
  last_sound[key]=0
 if not get_parent().lab:await ready_banks()
 share=.7

func prepare_layers()->void:
 await arrived("tapes")
 tapes=Ahead.take("tapes")
 book=Ahead.hand("soundscape")
 for layer in [voices,scape,visual,works,dens]:await settle(layer)
 await breathe(.5)
 for layer in [impacts,water,forge,horde,homes]:await settle(layer)
 water.land()
 await settle(watch)
 await breathe(.55)
 await settle(loot)

func settle(layer:Node)->void:
 add_child(layer)
 await layer.prepare(self)
 await breathe()

func prepare_markers()->void:
 var tracer:=ShaderMaterial.new()
 tracer.shader=Marks
 fx.append(batch(QuadMesh.new(),tracer,false))
 add_child(signs)
 await signs.prepare(self)
 var glass:=CanvasLayer.new()
 add_child(glass)
 glass.layer=0
 glass.add_child(floats)
 floats.prepare(self)
 var cloth:=PlaneMesh.new()
 cloth.size=Vector2.ONE
 cloth.subdivide_width=11
 cloth.subdivide_depth=6
 var dye:=ShaderMaterial.new()
 dye.shader=preload("res://world/pennant.gdshader")
 banners=batch(cloth,dye,false)

func batch(geo:Mesh,mat:Material,shadow:bool)->MultiMeshInstance3D:
 var node:=MultiMeshInstance3D.new()
 var m:=Batches.instances()
 m.mesh=geo
 m.custom_aabb=Batches.FIELD
 node.multimesh=m
 node.material_override=mat
 if not shadow:node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(node)
 return node

func upload(node:MultiMeshInstance3D,buf:PackedFloat32Array,count:=-1)->void:
 var n:=buf.size()>>4
 node.visible=n>0
 if not n:return
 var m:=node.multimesh
 if m.instance_count!=n:m.instance_count=n
 m.buffer=buf
 if count>=0 and m.visible_instance_count!=count:m.visible_instance_count=count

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
 previous_detail=detail()
 gathered=Vector3(focus.x,focus.y,reach())
 project_army(true)
 markers(hide_marks)
 upload(fx[0],sim.batch(-1))
 if current.company.multiple:upload(banners,sim.batch(-5))
 else:banners.hide()

const PAN_PAD:=.5
var last_eye:=Transform3D.IDENTITY
var last_size:=Vector2i.ZERO
var last_scale:=0.
var last_sun:=Vector3.ZERO
func project_army(marks:=false)->void:
 last_eye=cam.transform
 last_sun=field.sun.global_basis.z
 last_size=get_window().size
 last_scale=get_viewport().scaling_3d_scale
 var p:=cam.get_camera_projection()
 var lens:=Vector3(1./p.x.x,1./p.y.y,p.y.y*last_size.y*last_scale*.5)
 # Keep a metre for camera shake as well as the motion between packets.
 var shake:=1. if Prefs.of("shake") and not calm else 0.
 var limits:=Vector4(cam.near,cam.far,FINE+PAN_PAD,PAN_PAD+shake)
 sim.crowd_view(last_eye,lens,last_sun,limits,not current.risen.is_empty())
 for id in squads:squads[id].visible=false
 for k in sim.active_batches():
  if marks:
   if rules.units[k].wild!="core:none":visual.actor_marks(k,sim.batch(k))
   if visual.brutes.knows(self,k):visual.brutes.note(self,k,sim.batch(k))
  var forms:Array=roster[k]
  var sizes:PackedInt32Array=sim.split_crowd(k,rules.units[k].height,forms.size())
  for i in forms.size():
   if not sizes[i]:continue
   var buf:PackedFloat32Array=sim.crowd_rows(i)
   for part in forms[i]:present_part(k,part,buf,sizes[i])

func present_part(k:int,part:String,buf:PackedFloat32Array,count:=-1)->void:
 if buf.is_empty():return
 if not squads.has(part):ensure_part(self,k,part)
 var node:MultiMeshInstance3D=squads[part]
 if node.cast_shadow==GeometryInstance3D.SHADOW_CASTING_SETTING_ON and roster[k].size()>=4:
  if part.ends_with("|shade"):node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
  elif unshadowed(k,part):node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 upload(node,buf,count if count>=0 else buf.size()>>4)

func animate(back:float)->void:
 watch.shine(back)
 if not cam.basis.is_equal_approx(last_eye.basis) or last_sun.dot(field.sun.global_basis.z)<.99999 or \
  cam.position.distance_squared_to(last_eye.origin)>PAN_PAD*PAN_PAD or \
  get_window().size!=last_size or get_viewport().scaling_3d_scale!=last_scale:project_army()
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
 visual.present(current,back)
 water.present(back,get_process_delta_time())
 forge.present(back,get_process_delta_time())
 horde.present(back,get_process_delta_time())
 if banners.visible:banners.material_override.set_shader_parameter("rewind",Vector2(back,(current.step-back)*.05))
 for id in squads:
  var node:MultiMeshInstance3D=squads[id]
  if node.visible:node.material_override.set_shader_parameter("backtime",back)
 for node in fx:node.material_override.set_shader_parameter("backtime",back)
 fx[0].material_override.set_shader_parameter("sun",field.sun.global_basis.z)
func load_land(meta)->void:
 cam.make_current()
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
 sim.crowd_terrain(world_h)
 water.land()
 forge.land()
 horde.land()
 homes.land()
 visual.height_field.set_image(Image.create_from_data(height_side+1,height_side+1,false,Image.FORMAT_RF,
  world_h.to_byte_array()))
 signs.ground_changed()
 floats.clear()
 cut.clear()
 loot.last=-1
 watch.amount=-1.
 await breathe(.72)
 field=Field.new()
 add_child(field)
 await field.setup(self,meta)
 works.debris.ready(self)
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
  record[0].set_instance_transform(record[1],Transform3D(turn*stood.basis,stood.origin-Vector3(0,1.4*maxf(age-1.5,0.),
   0)))

func tiny_map()->void:
 var img:=Image.create_from_data(span,span,false,Image.FORMAT_RGBA8,sim.minimap())
 if minimap.get_width()!=span:minimap.set_image(img)
 else:minimap.update(img)

# Both detail levels and the finish of a building as it is laid out.
func plan(k:int,outline:ShaderMaterial=null)->Array:
 var d:Dictionary=rules.buildings[k]
 if d.model.begins_with("spire-") or d.model.begins_with("mech-"):return works.forms.whole(d.model)
 var row:=blueprint(k)
 var pair:Array=works.forms.shape(row)
 var pending:bool=outline!=null and assets.pending(self,row.paint)
 var skin:Material=outline if pending else works.forms.skin(row,works.source_of(k),false)
 return [pair[0],pair[1],skin,1.]

func blueprint(k:int)->Dictionary:
 var model:String=rules.buildings[k].model
 return works.forms.table["ballistaFull" if model=="ballista" else model][0]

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
