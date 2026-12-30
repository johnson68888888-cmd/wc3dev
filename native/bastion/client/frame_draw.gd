# Submit the pooled materials in a private viewport while the loading screen covers the battlefield.
extends SubViewport

const Batches=preload("res://world/batches.gd")
const Structure=preload("res://colony/structure.gd")
var seen:={}
const PER_DRAW=24
const QUIET_DRAW=2
var samples:Array[GeometryInstance3D]=[]

func prime(view)->int:
 size=Vector2i(64,64)
 own_world_3d=true
 msaa_3d=view.get_viewport().msaa_3d
 render_target_update_mode=SubViewport.UPDATE_DISABLED
 view.add_child(self)
 var eye:=Camera3D.new()
 eye.position=Vector3(0.,2.,8.)
 eye.environment=Environment.new()
 add_child(eye)
 var light:=DirectionalLight3D.new()
 light.rotation.x=-PI*.25
 add_child(light)
 await light_up(eye.environment,light,view)
 for item in view.find_children("*","GeometryInstance3D",true,false):
  var ink:Material=item.material_override
  if not ink or not needed(item,ink):continue
  var sample:=preview(item)
  if not sample:continue
  sample.cast_shadow=item.cast_shadow
  submit(sample,ink)
 await view.breathe()
 await buildings(view)
 var figure:=MeshInstance3D.new()
 figure.mesh=view.forge.great.lions[0].mesh
 var court=view.forge.great
 submit(figure,court.posed(court.FIGURE,court.lions[0].material_override))
 await draw_batches(view.get_parent())
 queue_free()
 return samples.size()

# The engine sets itself up for each kind of light when it first meets it. The menu takes them one a picture.
func light_up(air:Environment,light:DirectionalLight3D,view)->void:
 var quality:Dictionary=view.Prefs.STEPS[view.Prefs.step]
 var quiet:bool=view.get_parent().behind
 for step in [func():pass,func():light.shadow_enabled=true,func():air.ssao_enabled=quality.ssao,
  func():air.volumetric_fog_enabled=quality.mist]:
  step.call()
  if quiet:
   render_target_update_mode=SubViewport.UPDATE_ONCE
   await view.turned

# Separate first draws so the driver does not need every new pipeline in the same frame.
func draw_batches(game)->void:
 var boundary:=get_tree().process_frame if DisplayServer.get_name()=="headless" else RenderingServer.frame_post_draw
 var first:=0
 while first<samples.size():
  var limit:int=samples.size() if game.lab else PER_DRAW if game.mode=="loading" else QUIET_DRAW
  var end:=mini(first+limit,samples.size())
  for i in range(first,end):samples[i].show()
  render_target_update_mode=SubViewport.UPDATE_ONCE
  await boundary
  for i in range(first,end):samples[i].hide()
  first=end

# A different vertex layout, instance stream or shadow pass can need a separate pipeline.
func needed(item:GeometryInstance3D,ink:Material)->bool:
 var mesh:Mesh
 var key:=[ink.shader if ink is ShaderMaterial else ink,item.cast_shadow]
 if item is MeshInstance3D:mesh=item.mesh
 elif item is MultiMeshInstance3D and item.multimesh:
  mesh=item.multimesh.mesh
  key.append(item.multimesh.use_custom_data)
  key.append(item.multimesh.use_colors)
 if not mesh or not mesh.get_surface_count():return false
 if mesh is ArrayMesh:
  key.append(mesh.surface_get_format(0))
  key.append(mesh.surface_get_primitive_type(0))
 else:key.append(mesh.get_class())
 if seen.has(key):return false
 seen[key]=true
 return true

func submit(sample:GeometryInstance3D,ink:Material)->void:
 sample.material_override=ink
 sample.custom_aabb=AABB(Vector3.ONE*-4.,Vector3.ONE*8.)
 sample.hide()
 add_child(sample)
 samples.append(sample)

func buildings(view)->void:
 var forms=view.works.forms
 for row in forms.samples():
  var tower:bool=row.has("spire") or row.has("mech")
  var mesh:Mesh=forms.shape(row)[1]
  var skins:=[forms.skin(row,"",false),forms.skin(row,"",true)]
  if not tower:
   skins.append(forms.broken(row,""))
   for shader in [Structure.SURFACE,preload("res://colony/good.gdshader")]:
    var body:=MeshInstance3D.new()
    body.mesh=mesh
    var ink:=ShaderMaterial.new()
    ink.shader=shader
    submit(body,ink)
  for skin in skins:
   var body:=MeshInstance3D.new()
   body.mesh=mesh
   submit(body,skin)
   submit(instanced(mesh,false,true),skin)
   await view.breathe()
  for ink in [view.signs.overlay,skins[0]]:
   var ghost:=instanced(mesh,false,true)
   ghost.cast_shadow=view.signs.ghosts.cast_shadow
   if ink!=view.signs.overlay:ghost.material_overlay=view.signs.overlay
   submit(ghost,ink)
  await view.breathe()

func preview(item:GeometryInstance3D)->GeometryInstance3D:
 if item is MeshInstance3D and item.mesh:
  var copy:=MeshInstance3D.new()
  copy.mesh=item.mesh
  return copy
 if not item is MultiMeshInstance3D:return null
 var source:MultiMesh=item.multimesh
 if not source or not source.mesh:return null
 return instanced(source.mesh,source.use_colors,source.use_custom_data)

func instanced(mesh:Mesh,colors:bool,custom:bool)->MultiMeshInstance3D:
 var batch:=Batches.instances(colors,custom)
 batch.mesh=mesh
 batch.instance_count=1
 batch.set_instance_transform(0,Transform3D.IDENTITY)
 if custom:batch.set_instance_custom_data(0,Color(0.,.1,0.,1.))
 if colors:batch.set_instance_color(0,Color.WHITE)
 var copy:=MultiMeshInstance3D.new()
 copy.multimesh=batch
 return copy
