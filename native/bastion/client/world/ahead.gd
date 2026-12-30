# Work that other threads begin as soon as a battlefield is wanted: grains, shapes, long files and shaders.
# What never changes is kept, so later battlefields find it ready.
extends RefCounted
const Watcher=preload("res://hero/watcher/kit.gd")
const Hearth=preload("res://fire/hearth.gd")
const Leader=preload("res://skills/leader.gd")
const Father=preload("res://deeds/father/parts.gd")
static var made:={}
static var tasks:={}
static var gate:=Mutex.new()

# The engine builds shaders under a lock, about 10 ms each, and the menu's picture needs that lock too. So one is
# built after each picture that goes out, and is mostly done by the time the next one wants the lock.
static var shaders:=[]
static var next:=0
static var builder:=-1
static var resting:=true
# Behind a loading page they are built one after the other.
static var rushing:=false

# What a battlefield asks for while it is prepared, in that order: the step `needs` of qa/boot.gd writes the lists.
static func needs()->Dictionary:return parse("res://world/needs.json")

# `changed` are the rewritten shaders.
static func compile(changed:Array,hurry:bool)->void:
 resting=true
 # A change of language starts over while a builder may still be at work.
 if builder>=0:WorkerThreadPool.wait_for_task_completion(builder)
 builder=-1
 shaders.assign(changed)
 shaders.append_array(needs().shaders)
 next=0
 rushing=hurry
 resting=false
 if not RenderingServer.frame_post_draw.is_connected(turn):RenderingServer.frame_post_draw.connect(turn)

static func turn()->void:
 if builder>=0:
  if not WorkerThreadPool.is_task_completed(builder):return
  WorkerThreadPool.wait_for_task_completion(builder)
  builder=-1
 if compiled():RenderingServer.frame_post_draw.disconnect(turn)
 else:builder=WorkerThreadPool.add_task(build,true)

static func build()->void:
 while not compiled():
  if shaders[next] is String:shaders[next]=load(shaders[next])
  shaders[next].get_rid()
  next+=1
  if not rushing:return

static func compiled()->bool:
 return resting or next>=shaders.size()

# Whether nothing is being made any more, and the collection of what was.
static func ended()->bool:
 return (builder<0 or WorkerThreadPool.is_task_completed(builder)) and tasks.keys().all(done)

static func close()->void:
 if builder>=0:WorkerThreadPool.wait_for_task_completion(builder)
 builder=-1
 for key in tasks:
  if tasks[key]>=0:WorkerThreadPool.wait_for_task_completion(tasks[key])
 tasks.clear()
 made.clear()
 shaders.clear()

static func recipes()->Dictionary:
 var out:={"eddies":eddies,"fibre":cloth.bind(grain(4307,.035,5),.57,512),
  "flame":cloth.bind(grain(9127,.045,4),.55,256),"briars":Watcher.briars}
 out.merge(Father.recipes())
 for row in Hearth.WIDE:out["strips%d"%row[0]]=Hearth.tongues.bindv(row)
 for i in 4:out["boulder%d"%i]=Watcher.boulder.bind(i,3 if i<2 else 2)
 for i in Leader.KEYS.size():
  for low in [false,true]:out[Leader.KEYS[i]+("-low" if low else "")]=Leader.shape.bind(i+1,low)
 return out

static func begin()->void:
 if tasks.has("flame"):return
 var all:=recipes()
 for key in all:ask(key,all[key])

static func ask(key:String,make:Callable)->void:
 if not tasks.has(key):tasks[key]=WorkerThreadPool.add_task(work.bind(key,make))

static func work(key:String,make:Callable)->void:
 var piece:Variant=make.call()
 gate.lock()
 made[key]=piece
 gate.unlock()

static func done(key:String)->bool:
 return tasks[key]<0 or WorkerThreadPool.is_task_completed(tasks[key])

## Waits for `key` if it is not ready yet.
static func take(key:String)->Variant:
 begin()
 if tasks[key]>=0:
  WorkerThreadPool.wait_for_task_completion(tasks[key])
  tasks[key]=-1
 gate.lock()
 var piece:Variant=made[key]
 gate.unlock()
 return piece

## The same for a piece that its first taker goes on to change.
static func hand(key:String)->Variant:
 var piece:Variant=take(key)
 made.erase(key)
 tasks.erase(key)
 return piece

static func parse(path:String)->Variant:
 return JSON.parse_string(FileAccess.get_file_as_string(path))

# Every recording of the field by the name of its file.
const TAPES=["combat","casts","calamity"]
static func tapes(folder:String)->Dictionary:
 var out:={}
 for key in TAPES:out[key]=FileAccess.get_file_as_bytes(folder+key+".pcm")
 for entry in parse(folder+"soundscape.json").clips.values():
  if not out.has(entry.file):out[entry.file]=FileAccess.get_file_as_bytes(folder+entry.file+".pcm")
 return out

static func grain(seed:int,frequency:float,octaves:int)->FastNoiseLite:
 var noise:=FastNoiseLite.new()
 noise.seed=seed
 noise.noise_type=FastNoiseLite.TYPE_SIMPLEX_SMOOTH
 noise.frequency=frequency
 noise.fractal_octaves=octaves
 return noise

static func eddies()->Array[Image]:
 return grain(911,.075,3).get_image_3d(48,48,48)

# A grain that repeats without a seam.
static func cloth(noise:FastNoiseLite,gain:float,side:int)->Image:
 noise.fractal_gain=gain
 var img:=noise.get_seamless_image(side,side)
 img.generate_mipmaps()
 return img
