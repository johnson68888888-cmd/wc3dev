# Live frame timing. One server reset per trial, no image readback or writing inside the measured window.
extends Node
var host
var sock:=StreamPeerTCP.new()
var port:int
var name_tag:String
var order:String
var stage:="preheat"
var ticks:=0
var step:=0
var rows:=[]
var updates:=[]
var results:=[]
var start:int
var last:int
var received:int
var metrics:Dictionary
var due:int

func setup(arena,args)->void:
 host=arena
 name_tag=args[2]
 order=args[3]
 port=int(args[4])
 metrics={"gpu":RenderingServer.get_video_adapter_name(),"renderer":RenderingServer.get_current_rendering_method(),"size":str(get_viewport().size),"trials":results}
 var err:=sock.connect_to_host("127.0.0.1",port)
 due=Time.get_ticks_msec()+45000
 if err!=OK:get_tree().quit(4)

func _process(_dt:float)->void:
 sock.poll()
 if sock.get_status()==StreamPeerTCP.STATUS_ERROR or Time.get_ticks_msec()>due:
  push_error("No battle data "+stage)
  get_tree().quit(3)
  return
 if sock.get_status()!=StreamPeerTCP.STATUS_CONNECTED:return
 if stage=="preheat":
  host.show_frame(float(ticks)*.05)
  ticks+=1
  if ticks>120:reset()
  return
 if stage=="sync" and sock.get_available_bytes()>0:
  step=host.actors.unpack(sock.get_data(host.PACKET)[1])
  host.draw_clock(0.,0.)
  stage="settle"
  ticks=0
 elif stage=="settle":
  ticks+=1
  if ticks==80:
   stage="record"
   rows=[]
   updates=[]
   start=Time.get_ticks_usec()
   last=start
   received=start
   sock.put_u8(71)
 elif stage=="record":frame()

func reset()->void:
 host.set_effects(int(order[results.size()]))
 due=Time.get_ticks_msec()+20000
 stage="sync"
 sock.put_u8(82)

func frame()->void:
 var now:=Time.get_ticks_usec()
 if step>=120:
  rows.append([(now-start)/1000.,(now-last)/1000.,step])
  finish()
  return
 while sock.get_available_bytes()>0:
  var old:=step
  step=host.actors.unpack(sock.get_data(host.PACKET)[1])
  if step!=old+1:push_error("Skipped a simulation step")
  if step>0:updates.append([step,host.actors.population.x,host.actors.population.y,host.actors.ms_sim])
  received=now
 var lag:=clampf(1.-(now-received)/50000.,0.,1.) if step>0 and step<120 else 0.
 host.draw_clock(maxf(0.,(step-lag)*.05),lag)
 rows.append([(now-start)/1000.,(now-last)/1000.,step])
 last=now

func finish()->void:
 var elapsed:float=rows[-1][0]
 results.append({"fx":host.fxlevel,"rows":rows,"updates":updates,"triangles":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME),"calls":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME),"vram":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED)})
 print("SIEGE ",host.fxlevel," ",rows.size()," frames ",elapsed," ms, ",rows.size()*1000./elapsed," fps ",step," steps")
 if results.size()==order.length():
  var f:=FileAccess.open(host.root+name_tag+".json",FileAccess.WRITE)
  f.store_string(JSON.stringify(metrics))
  f.close()
  sock.disconnect_from_host()
  stage="done"
  print("SIEGE_OK")
  get_tree().quit()
 else:reset()
