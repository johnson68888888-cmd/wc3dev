# Run the HUD against the staged core without starting the renderer, a worker or a real profile.
extends SceneTree

class Host extends "res://main.gd":
 func _ready()->void:pass
 func _process(_delta:float)->void:pass

func _initialize()->void:
 run.call_deferred()

func run()->void:
 root.size=Vector2i(1600,900)
 var args:=OS.get_cmdline_user_args()
 var host:=Host.new()
 host.qa=true
 host.folder=args[1]
 host.slot=args[2].get_base_dir().path_join("check.v9")
 root.add_child(host)
 host.hud.free()
 host.hud=preload("res://words/pages.gd").new()
 var ui=host.hud
 host.Prefs.open(host,host.slot+".prefs")
 ui.settings_act("set:lang:1" if args[0]=="en" else "set:lang:0")
 host.Prefs.open(host,host.slot+".prefs")
 if not host.load_catalog():
  quit(1)
  return
 host.levels=host.catalog.levels
 for u in host.catalog.units:host.unit_names.append(u.name)
 ui.sheet_maps=host.catalog.maps.duplicate()
 ui.setup(host,host.folder)
 host.add_child(ui)
 ui.region_select(0)
 if args[0]=="en":
  if host.Prefs.Words.message("缺少回放检查点 23")!="Missing replay checkpoint 23":ui.errors["replay"]=true
  check_catalog(host.catalog,ui)
 await process_frame
 await process_frame
 var file:=FileAccess.open(args[2],FileAccess.WRITE)
 file.store_string(JSON.stringify(ui.dump))
 print("Boxes checked: ",ui.checks)
 print("pages=",ui.dump.size()," lines=",ui.count," failed=",ui.errors.size())
 for error in ui.errors:print(error)
 quit(int(ui.dump.is_empty() or not ui.errors.is_empty()))

func check_catalog(value,ui)->void:
 if value is Dictionary:
  for key in value:
   if key!="source_name":check_catalog(value[key],ui)
 elif value is Array:
  for entry in value:check_catalog(entry,ui)
 elif value is String:
  for i in value.length():
   if value.unicode_at(i)>=0x4e00 and value.unicode_at(i)<0xa000:
    ui.errors[value]=true
    break
