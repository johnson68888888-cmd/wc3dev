# Submit the pooled materials in a private viewport while the loading screen covers the battlefield.
extends SubViewport

const Batches=preload("res://world/batches.gd")

func prime(view)->int:
 size=Vector2i(24,24)
 own_world_3d=true
 msaa_3d=view.get_viewport().msaa_3d
 render_target_update_mode=SubViewport.UPDATE_ONCE
 view.add_child(self)
 var eye:=Camera3D.new()
 eye.position=Vector3(0.,2.,8.)
 add_child(eye)
 var count:=0
 var seen:={}
 for item in view.find_children("*","GeometryInstance3D",true,false):
  var ink:Material=item.material_override
  if not ink or seen.has(ink):continue
  var sample:=preview(item)
  if not sample:continue
  seen[ink]=true
  sample.material_override=ink
  sample.cast_shadow=item.cast_shadow
  sample.custom_aabb=AABB(Vector3.ONE*-4.,Vector3.ONE*8.)
  add_child(sample)
  count+=1
 if DisplayServer.get_name()=="headless":queue_free()
 else:RenderingServer.frame_post_draw.connect(queue_free,CONNECT_ONE_SHOT)
 return count

func preview(item:GeometryInstance3D)->GeometryInstance3D:
 if item is MeshInstance3D and item.mesh:
  var copy:=MeshInstance3D.new()
  copy.mesh=item.mesh
  return copy
 if not item is MultiMeshInstance3D:return null
 var source:MultiMesh=item.multimesh
 if not source or not source.mesh:return null
 var batch:=Batches.instances(source.use_colors,source.use_custom_data)
 batch.mesh=source.mesh
 batch.instance_count=1
 batch.set_instance_transform(0,Transform3D.IDENTITY)
 if source.use_custom_data:batch.set_instance_custom_data(0,Color(0.,.1,0.,1.))
 if source.use_colors:batch.set_instance_color(0,Color.WHITE)
 var copy:=MultiMeshInstance3D.new()
 copy.multimesh=batch
 return copy
