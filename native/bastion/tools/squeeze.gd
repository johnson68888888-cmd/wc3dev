# Pack the buildings' pictures as the troops' already are, with every level in BC7, so the card reads them as they are:
# out/engine.exe --headless --path out --script "$PWD/tools/squeeze.gd" -- "$PWD/out/data" [every]
# Without `every` only what is missing or older than its picture is made again.
extends SceneTree
const MAPS=["Normal-2","MetallicRoughness-1"]

func _initialize()->void:
 var args:=OS.get_cmdline_user_args()
 var folder:=args[0]+"/"
 var every:=args.has("every")
 var table:Dictionary=JSON.parse_string(FileAccess.get_file_as_string(folder+"works.json"))
 table.merge(JSON.parse_string(FileAccess.get_file_as_string(folder+"director.json")).works)
 var keys:={}
 for parts in table.values():
  for row in parts:
   if row.get("compressed",false) or row.has("spire") or row.has("mech"):continue
   for tail in [""]+MAPS:keys[row.paint+tail]=true
 var bad:=0
 for key in keys:
  if not squeeze(folder+key,every):bad+=1
 print("SQUEEZED ",keys.size()," failures=",bad)
 quit(int(bad>0))

func squeeze(path:String,every:bool)->bool:
 var from:=path+(".png" if FileAccess.file_exists(path+".png") else ".webp")
 var made:=path+".bc7"
 if not every and FileAccess.file_exists(made):
  if FileAccess.get_modified_time(made)>=FileAccess.get_modified_time(from):return true
 var img:=Image.load_from_file(from)
 if not img:return false
 img.convert(Image.FORMAT_RGBA8)
 img.generate_mipmaps()
 var size:=img.get_size()
 if img.compress(Image.COMPRESS_BPTC)!=OK or img.get_format()!=Image.FORMAT_BPTC_RGBA:return false
 var out:=FileAccess.open(made,FileAccess.WRITE)
 if not out:return false
 out.store_32(size.x)
 out.store_32(size.y)
 out.store_buffer(img.get_data())
 return out.get_error()==OK
