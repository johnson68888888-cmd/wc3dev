# Copy the local engine's notices into the portable build.
extends SceneTree
func _initialize()->void:
 var file:=FileAccess.open(OS.get_cmdline_user_args()[0],FileAccess.WRITE)
 file.store_line(Engine.get_license_text())
 file.store_line(JSON.stringify(Engine.get_copyright_info(),"  "))
 for item in Engine.get_license_info():
  file.store_line(item)
  file.store_line(Engine.get_license_info()[item])
 file.close()
 quit()
