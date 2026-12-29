# One trail per bearer. Fixed game-time samples survive a turn, a stop and the loss of the source.
extends RefCounted
const COUNT=5
const STEP=.32
const COOL=STEP*COUNT
var key:String
var seed:int
var reduced:=false
var marks:=PackedVector3Array()
var first:=0
var last:=-1
var previous:=Vector3.ZERO
var clock:=-1.
# A replay that can sample the path directly also recovers the marks that precede an arbitrary seek.
var path:Callable
var ground:Callable

func _init(name:String,id:int,project:Callable,route:=Callable())->void:
 key=name
 seed=posmod(id,65521)
 path=route
 ground=project
 marks.resize(COUNT)

func restart()->void:
 last=-1
 clock=-1.

func record(position:Vector3,t:float)->void:
 var tick:=floori(t/STEP)
 var start:=maxi(0,tick-COUNT+1)
 if path.is_valid():
  first=start
  # Deterministic tracks can reuse earlier heights until the caller seeks to a previous tick.
  var next:=start if tick<last else maxi(start,last+1)
  for i in range(next,tick+1):marks[i%COUNT]=ground.call(path.call(i*STEP))
 elif clock<0. or t<clock or clock+COOL<t:
  first=tick
  marks[tick%COUNT]=ground.call(position)
 else:
  first=maxi(first,start)
  for i in range(last+1,tick+1):
   var u:=clampf(inverse_lerp(clock,t,i*STEP),0.,1.)
   marks[i%COUNT]=ground.call(previous.lerp(position,u))
 last=tick
 previous=position
 clock=t
