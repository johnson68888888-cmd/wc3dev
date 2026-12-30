# Feed the session and the roster through the picture loader used by the HUD and terrain.
extends RefCounted

const Pictures=preload("res://ui/pictures.gd")
const Geometry=preload("res://geometry.gd")
const PAINT=".png"
const Yak=preload("res://frontier/yak.gd")
const Dressing=preload("res://frontier/dressing.gd")
const Shape=preload("res://war/frame_mesh.gd")
const TURN_BYTES=preload("res://war/frame_upload.gd").LIMIT
var reader:=Pictures.new()
var folder:String
var keys:={}
var scenery:Array[Shape]=[]
var ticket:=-1
# What the scene had to stop for, noted for the list world/needs.json.
var waited:={"tiles":{},"pictures":{},"poses":{},"meshes":{}}
var running:Array:
 get:return reader.active

class Paint extends Pictures.Picture:
 var owner

 func upload()->void:
  owner.worker_reads+=1
  if image:owner.texture_bytes+=image.get_data_size()
  super.upload()

class Packed extends Paint:
 func decode()->void:
  image=Geometry.unpack(source)

class Pose extends Paint:
 var grid:Dictionary
 var poses:int

 func decode()->void:
  var bytes:=FileAccess.get_file_as_bytes(source)
  image=Image.create_from_data(int(grid.width),int(grid.rows)*poses,false,Image.FORMAT_RGBAH,bytes)

static func pose_for(view,key:String)->Pose:
 var pose:=Pose.new()
 pose.owner=view
 pose.grid=view.tracks.get(key,view.meshes[key])
 pose.poses=int(view.meshes[key].poses)
 pose.source=view.folder+key+".vat"
 return pose

func queue(key:String,suffix:String)->void:
 keys[key]=suffix

func start(view)->void:
 view.images=self
 for key in keys:request(view,key,keys[key])
 keys.clear()

func request(view,key:String,suffix:=PAINT)->void:
 if view.surfaces.has(key) or reader.requested.has(key):return
 reader.requested[key]=true
 var path:=folder+key
 var compressed:=FileAccess.file_exists(path+".bc7")
 var picture:=Packed.new() if compressed else Paint.new()
 picture.owner=view
 reader.enqueue(picture,path if compressed else path+suffix,key,view.surfaces)

func step(_view)->bool:
 return reader.publish()

# The scene may reach a required material before the next loading-page frame.
func require(view,key:String)->void:
 if view.surfaces.has(key):return
 waited.pictures[key]=true
 request(view,key)
 take(key,view.surfaces)

func tile(view,key:String)->void:
 waited.tiles[key]=true
 queue_tile(view,key)
 take(key,view.tiles)

func queue_tile(view,key:String)->void:
 var picture:=Paint.new()
 picture.owner=view
 reader.enqueue(picture,folder+key+".webp",key,view.tiles)

func take(key:String,target:Dictionary)->void:
 for item in reader.waiting:
  if item.key!=key or not is_same(item.target,target):continue
  reader.waiting.erase(item)
  reader.waiting.push_front(item)
  if not reader.publish():finish_item(running.front())
  break
 for item in running:
  if item.key==key and is_same(item.target,target):
   finish_item(item)
   return

func finish_item(item:Pictures.Picture)->void:
 WorkerThreadPool.wait_for_task_completion(item.ticket)
 running.erase(item)
 reader.start()
 item.upload()

# Has workers read what the coming steps draw with, while the menu goes on.
func gather(view)->void:
 var needs:Dictionary=view.Ahead.needs()
 for key in needs.pictures:request(view,key)
 if not view.get_parent().behind:return
 for key in needs.tiles:
  if not view.tiles.has(key):queue_tile(view,key)
 for key in needs.poses:pose(view,key)
 for key in needs.meshes:
  if view.meshes.has(key):scenery.append(Shape.new(folder,key,view.meshes[key],false,view.tracks.has(key)))
 ticket=WorkerThreadPool.add_group_task(read,scenery.size(),1)
 await drain(view)

func pose(view,key:String)->void:
 if view.pose_textures.has(key):return
 var item:=pose_for(view,key)
 reader.enqueue(item,item.source,key,view.pose_textures)

func land(view,layer:Dictionary)->void:
 settle(view)
 var plants:=preload("res://world/understory.gd")
 for i in plants.KINDS.size():
  if i<plants.SHARED:request(view,"wild-"+plants.KINDS[i])
  else:maps(view,"siege-"+plants.KINDS[i])
 var names:={}
 for site in layer.sites:
  names[site.label]=true
  for part in site.parts:
   if part.key=="brazier":continue
   maps(view,part.key)
   if part.key==Yak.KEY:
    names[part.key]=true
    continue
   if part.key=="mine":names["oreCart"]=true
   for piece in part.pieces:names[piece.name]=true
 for detail in layer.get("dress",[]):maps(view,Dressing.key(detail[0]))
 if names.has(Yak.KEY):pose(view,Yak.KEY)
 for key in names:
  if not view.pieces.has(key):
   scenery.append(Shape.new(folder,key,view.meshes[key],false,view.tracks.has(key)))
 var readers:=1 if view.get_parent().behind else Pictures.READERS
 if not scenery.is_empty():ticket=WorkerThreadPool.add_group_task(read,scenery.size(),readers)

# Another map was chosen while the shapes of the last one were being read.
func settle(view)->void:
 if ticket>=0:WorkerThreadPool.wait_for_group_task_completion(ticket)
 ticket=-1
 for item in scenery:item.publish(view)
 scenery.clear()

func read(i:int)->void:
 scenery[i].build()

func maps(view,key:String)->void:
 for suffix in ["","-n","-orm"]:
  var name_key:String=key+suffix
  request(view,view.aliases.get(name_key,name_key))

func turn(view)->void:
 var before:int=view.texture_bytes
 while view.texture_bytes-before<TURN_BYTES and reader.publish():pass
 if scenery.is_empty():return
 if ticket>=0:
  if not WorkerThreadPool.is_group_task_completed(ticket):return
  WorkerThreadPool.wait_for_group_task_completion(ticket)
  ticket=-1
  view.worker_reads+=scenery.size()
 var bytes:int=view.texture_bytes-before
 while bytes<TURN_BYTES and not scenery.is_empty():
  var item:Shape=scenery.pop_back()
  item.publish(view)
  bytes+=int(item.row.n)*32+int(item.row.index)*4

func drain(view)->void:
 while not running.is_empty() or not scenery.is_empty():
  await view.turned
  turn(view)

func finish()->void:
 if ticket>=0:
  WorkerThreadPool.wait_for_group_task_completion(ticket)
  ticket=-1
 reader.finish()
