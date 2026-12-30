# Pack buildings and foreground props with every level in BC7, so the card reads them as they are:
# out/engine.exe --headless --path out --script "$PWD/tools/squeeze.gd" -- "$PWD/out/data" [every]
# Without `every` only what is missing or older than its picture is made again.
extends SceneTree
const MAPS=["Normal-2","MetallicRoughness-1"]

func _initialize()->void:
 var args:=OS.get_cmdline_user_args()
 var folder:=args[0]+"/"
 var every:=args.has("every")
 var keys:={}
 if not args.has("props"):buildings(folder,keys)
 if FileAccess.file_exists(folder+"mechs.json"):
  var mechs:Dictionary=JSON.parse_string(FileAccess.get_file_as_string(folder+"mechs.json"))
  for parts in mechs.values():
   for row in parts:
    if FileAccess.file_exists(folder+row.paint+".png"):maps(keys,row.paint)
 if FileAccess.file_exists(folder+"prop-detail.json"):
  var items:Dictionary=JSON.parse_string(FileAccess.get_file_as_string(folder+"prop-detail.json"))
  for piece in items.values():maps(keys,piece.paint)
 if FileAccess.file_exists(folder+"geometry.json"):
  var geometry:Dictionary=JSON.parse_string(FileAccess.get_file_as_string(folder+"geometry.json"))
  for key in geometry:
   if geometry[key].get("detail",false):
    maps(keys,key)
    if geometry[key].get("skin",{}).get("lit",false):keys[key+"-lit"]=true
   if key.begins_with("siege-") and geometry[key].has("levels"):maps(keys,key)
 if FileAccess.file_exists(folder+"rite-catalog.json"):
  var creatures:Dictionary=JSON.parse_string(FileAccess.get_file_as_string(folder+"rite-catalog.json"))
  for key in creatures:maps(keys,"rite-"+key)
 var bad:=0
 for key in args.slice(2):
  if not squeeze(folder+key,true):bad+=1
 for key in keys:
  if not squeeze(folder+key,every):bad+=1
 print("SQUEEZED ",keys.size()," failures=",bad)
 quit(int(bad>0))

func maps(keys:Dictionary,key:String)->void:
 for suffix in ["","-n","-orm"]:keys[key+suffix]=true

func buildings(folder:String,keys:Dictionary)->void:
 var table:Dictionary=JSON.parse_string(FileAccess.get_file_as_string(folder+"works.json"))
 table.merge(JSON.parse_string(FileAccess.get_file_as_string(folder+"director.json")).works)
 for parts in table.values():
  for row in parts:
   if row.get("compressed",false) or row.has("spire") or row.has("mech"):continue
   for tail in [""]+MAPS:keys[row.paint+tail]=true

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
