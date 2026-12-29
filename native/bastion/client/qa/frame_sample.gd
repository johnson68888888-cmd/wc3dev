# Record completed frame intervals, main work and packet costs into fixed buffers. Summarize after the clock stops.
extends Node

const CAPACITY=8192
var intervals:=PackedInt64Array()
var main:=PackedInt64Array()
var sim:=PackedFloat64Array()
var frames:=0
var steps:=0
var draws:=0
var triangles:=0
var memory:=0
var least:=0
var first:=0
var last:=0
var limit:=0
var began:=0
var work:=0
var issue:=""
var host
var active:=false
var deadline:=0
signal finished

func _ready()->void:
 intervals.resize(CAPACITY)
 main.resize(CAPACITY)
 sim.resize(CAPACITY)
 get_tree().process_frame.connect(before)
 RenderingServer.frame_post_draw.connect(after)

func before()->void:
 if active:began=Time.get_ticks_usec()

func _process(_delta:float)->void:
 if active:work=Time.get_ticks_usec()-began

func record(game,start:int,length:int)->Dictionary:
 host=game
 first=start
 limit=first+length
 last=0
 frames=0
 steps=0
 draws=0
 triangles=0
 memory=0
 least=2147483647
 issue=""
 active=true
 deadline=Time.get_ticks_usec()+10000000
 await finished
 host.paused=true
 var s:Dictionary=host.s
 print("SAMPLE ticks=",first,"..",s.step," frames=",frames," steps=",steps," min bodies=",least," issue=",issue)
 return {"issue":issue,"first":first,"last":int(s.step),"bodies":least,"steps":steps,
  "intervalUs":intervals.slice(0,frames),"mainUs":main.slice(0,frames),"simUs":sim.slice(0,steps),
  "draws":draws,"triangles":triangles,"videoBytes":memory}

func after()->void:
 if not active:return
 var now:=Time.get_ticks_usec()
 if now>deadline:
  issue="timeout, expected tick %d"%limit
  active=false
 else:sample_frame(now)
 if not active:finished.emit()

func sample_frame(now:int)->void:
 var s:Dictionary=host.s
 if host.mode!="battle" or host.dialog or host.paused or s.clock.paused or s.status!=0 or host.rate()!=1.:
  issue="expected live battle at 1x, mode=%s pause=%s status=%s rate=%s"%[
   host.mode,host.paused,s.status,host.rate()]
  active=false
  return
 if s.step<first:return
 least=mini(least,int(s.allies+s.foes))
 if not last:
  if s.step!=first:
   issue="missed start tick %d, got %d"%[first,s.step]
   active=false
  last=now
  return
 if frames>=CAPACITY or steps+host.steps>CAPACITY:
  issue="sample buffer exceeded"
  active=false
  return
 intervals[frames]=now-last
 main[frames]=work
 last=now
 frames+=1
 for i in host.steps:
  sim[steps]=float(host.cpu_usec)/host.steps
  steps+=1
 draws+=RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)
 triangles+=RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)
 memory=maxi(memory,RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED))
 if s.step>limit:issue="missed stop tick %d, got %d"%[limit,s.step]
 if s.step>=limit:active=false
