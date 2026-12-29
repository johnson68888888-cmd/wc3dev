# Grains and shapes that take long to work out. Other threads begin on them as soon as a battle starts to load, and
# later battles find them ready.
extends RefCounted
const Shapes=preload("res://deeds/father/shapes.gd")
const Watcher=preload("res://hero/watcher/kit.gd")
static var made:={}
static var tasks:={}
static var gate:=Mutex.new()

static func recipes()->Dictionary:
 var out:={"eddies":eddies,"fibre":fibre,"bell":Shapes.bell,"briars":Watcher.briars}
 for i in 4:out["boulder%d"%i]=Watcher.boulder.bind(i,3 if i<2 else 2)
 return out

static func begin()->void:
 var all:=recipes()
 for key in all:
  if not tasks.has(key):tasks[key]=WorkerThreadPool.add_task(work.bind(key,all[key]))

static func work(key:String,make:Callable)->void:
 var piece:Variant=make.call()
 gate.lock()
 made[key]=piece
 gate.unlock()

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

static func grain(seed:int,frequency:float,octaves:int)->FastNoiseLite:
 var noise:=FastNoiseLite.new()
 noise.seed=seed
 noise.noise_type=FastNoiseLite.TYPE_SIMPLEX_SMOOTH
 noise.frequency=frequency
 noise.fractal_octaves=octaves
 return noise

static func eddies()->Array[Image]:
 return grain(911,.075,3).get_image_3d(48,48,48)

static func fibre()->Image:
 var noise:=grain(4307,.035,5)
 noise.fractal_gain=.57
 var img:=noise.get_seamless_image(512,512)
 img.generate_mipmaps()
 return img
