# Run the private QA checks on packed mesh streams, bindings and shared textures without a renderer.
extends SceneTree
const Roster=preload("res://world/roster.gd")
const Titan=preload("res://war/titan.gdshader")
const Qa=preload("res://qa/driver.gd")

func _initialize()->void:
 var args:=OS.get_cmdline_user_args()
 if args.size()!=2 or args[0]!="qa":
  quit(2)
  return
 var qa:=Qa.new()
 qa.game={"s":{},"mode":"assets","paused":true,"pending_orders":[],"hud":{"toast":""}}
 var view:=Roster.new()
 view.folder=args[1]+"/"
 view.meshes=view.read_json("geometry")
 view.meshes.merge(view.read_json("director").troops)
 view.prepare_atlas()
 var checked:=0
 for key in view.tracks:
  var mesh:=view.mesh_for(key)
  var format:=mesh.surface_get_format(0)
  if (format&Mesh.ARRAY_FORMAT_CUSTOM0)!=0 and mesh.surface_get_array_len(0)==int(view.meshes[key].n):checked+=1
 qa.check(checked>0 and checked==view.tracks.size(),"packed meshes "+str(checked))
 var mesh:=view.mesh_for("R01")
 var ids:PackedFloat32Array=mesh.surface_get_arrays(0)[Mesh.ARRAY_CUSTOM0]
 var bytes:=FileAccess.get_file_as_bytes(view.folder+"R01.meshbin")
 qa.check(ids.to_byte_array()==bytes.slice(bytes.size()-int(view.meshes.R01.n)*4),"column IDs")
 var one:=view.material_for("R01",true,Vector3.ONE)
 var two:=view.material_for("R01",false,Vector3.ONE)
 var poses:Texture2D=one.get_shader_parameter("poses")
 var grid:Dictionary=view.tracks.R01
 qa.check(one!=two and poses==two.get_shader_parameter("poses"),"distinct materials share immutable poses")
 qa.check(poses.get_width()==int(grid.width) and poses.get_height()==int(grid.rows*view.meshes.R01.poses),"pose size")
 one.shader=view.pose_shader("R01",Titan)
 qa.check(one.get_shader_parameter("poses")==poses,"lord shader keeps the shared texture")
 for source in [Roster.ACTOR,Titan]:
  var shader:=view.pose_shader("R01",source)
  qa.check(shader.code.contains("CUSTOM0.x") and not shader.code.contains("VERTEX_ID"),"indexed "+source.resource_path)
  qa.check(view.pose_shader("blademaster",source)==source,"direct skill samples")
 var shared:=0
 for key in view.aliases:
  var base:String=view.aliases[key]
  view.prefetch([key,base])
  if view.picture(key)==view.picture(base):shared+=1
 qa.check(shared==view.aliases.size(),"shared pictures "+str(shared))
 view.free()
 quit(1 if qa.failed else 0)
 qa.free()
