# Compare every oversized BC7 atlas, including its smallest mips, with a transfer on the active GPU.
extends SceneTree

const Sheet=preload("res://war/frame_texture.gd")
const Upload=preload("res://war/frame_upload.gd")
const Geometry=preload("res://geometry.gd")
var inspected:=0
var failed:=0

func run(rd:RenderingDevice,path:String)->bool:
 var source:=Geometry.unpack(path)
 var sheet:=Sheet.new()
 sheet.divide(source,Upload.LIMIT)
 if sheet.failed or sheet.pieces.size()<2:return false
 var spec:=RDTextureFormat.new()
 spec.format=RenderingDevice.DATA_FORMAT_BC7_UNORM_BLOCK
 spec.width=source.get_width()
 spec.height=source.get_height()
 spec.mipmaps=source.get_mipmap_count()+1
 spec.usage_bits=RenderingDevice.TEXTURE_USAGE_CAN_COPY_TO_BIT|RenderingDevice.TEXTURE_USAGE_CAN_COPY_FROM_BIT
 spec.usage_bits|=RenderingDevice.TEXTURE_USAGE_SAMPLING_BIT
 var dest:=rd.texture_create(spec,RDTextureView.new())
 if not dest.is_valid():return false
 var total:=0
 var ok:=true
 for i in sheet.pieces.size():
  var bytes:=sheet.next_bytes(source)
  total+=bytes
  if bytes>Upload.LIMIT or not sheet.pieces[i].stamp(rd,dest):
   ok=false
   break
  if sheet.advance()!=(i+1==sheet.pieces.size()):ok=false
 if ok:
  rd.submit()
  rd.sync()
  ok=total==source.get_data_size() and rd.texture_get_data(dest,0)==source.get_data()
 rd.free_rid(dest)
 return ok

func _initialize()->void:
 var rd:=RenderingServer.create_local_rendering_device()
 if rd==null:
  push_error("Texture check requires a rendering device")
  quit(2)
  return
 var folder:=ProjectSettings.globalize_path("res://data/")
 for file in DirAccess.get_files_at(folder):
  if not file.ends_with(".bc7"):continue
  var path:=folder.path_join(file)
  if FileAccess.get_size(path)<=Upload.LIMIT+8:continue
  inspected+=1
  if not run(rd,path.trim_suffix(".bc7")):
   print("FAIL ",file)
   failed+=1
 rd.free()
 if inspected==0:failed+=1
 print("TEXTURES checked=",inspected," failures=",failed)
 quit(int(failed>0))
