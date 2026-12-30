# Decode private images off the scene tree. Only the main thread publishes a finished texture.
extends RefCounted

const READERS=3
# While a loading page is all there is to see.
const MANY=8
static var readers:=READERS
class Picture:
 var key:String
 var source:String
 var target:Dictionary
 var image:Image
 var texture:Texture
 var ticket:int

 func decode()->void:
  image=Image.load_from_file(source)
  if image and not image.is_empty():image.generate_mipmaps()

 # A big picture takes 10 ms to hand to the graphics card, so the worker does that too.
 func make()->void:
  decode()
  texture=pack()

 func pack()->Texture:
  return ImageTexture.create_from_image(image) if image and not image.is_empty() else null

 func upload()->void:
  if texture:target[key]=texture
  else:push_error("Missing picture "+source)

class Glyph extends Picture:
 func decode()->void:
  image=Image.new()
  image.load_svg_from_string(source,6.)
  image.generate_mipmaps()

var active:Array[Picture]=[]
var waiting:Array[Picture]=[]
var requested:={}

func request(folder:String,key:String,target:Dictionary)->void:
 if target.has(key) or requested.has(key):return
 requested[key]=true
 enqueue(Picture.new(),folder+key+".webp",key,target)

func enqueue(item:Picture,path:String,key:String,target:Dictionary)->void:
 item.key=key
 item.source=path
 item.target=target
 waiting.append(item)
 start()

func start()->void:
 while active.size()<readers and not waiting.is_empty():
  var item:Picture=waiting.pop_front()
  item.ticket=WorkerThreadPool.add_task(item.make)
  active.append(item)

func publish()->bool:
 for item in active:
  if not WorkerThreadPool.is_task_completed(item.ticket):continue
  WorkerThreadPool.wait_for_task_completion(item.ticket)
  active.erase(item)
  start()
  if not item.target.has(item.key):item.upload()
  return true
 return false

func finish()->void:
 waiting.clear()
 for item in active:WorkerThreadPool.wait_for_task_completion(item.ticket)
 active.clear()
