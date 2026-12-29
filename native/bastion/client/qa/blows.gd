# Show each attack around the step it lands, with offsets in seconds.
extends "res://qa/driver.gd"
const SIDE:=560

func value(id:String,fallback:String)->PackedStringArray:
 for a in OS.get_cmdline_user_args():
  if a.begins_with(id+"="):return a.trim_prefix(id+"=").split(",")
 return fallback.split(",")

# The row of the exhibit in the newest step.
func body(k:int)->PackedFloat32Array:
 var rows:PackedFloat32Array=game.sim.batch(k)
 var best:=PackedFloat32Array()
 for i in range(0,rows.size(),16):
  var row:=rows.slice(i,i+16)
  if best.is_empty() or Vector2(row[3],row[11]).length()<Vector2(best[3],best[11]).length():best=row
 return best

func lands(k:int)->bool:
 var row:=body(k)
 return row.size()>0 and int(roundf(row[6]*1e7))&8!=0

func strike(k:int)->int:
 var last:int=game.world.current.step
 var deadline:=Time.get_ticks_msec()+20000
 while Time.get_ticks_msec()<deadline:
  await get_tree().process_frame
  var now:int=game.world.current.step
  if now!=last and lands(k):return now
  last=now
 check(false,"attack of %d after step %d"%[k,last])
 return -1

func frame_of(zoom:float)->Image:
 await RenderingServer.frame_post_draw
 var all:=get_viewport().get_texture().get_image()
 var n:=int(minf(all.get_height()*.9,all.get_width())*zoom)
 var cut:=all.get_region(Rect2i((all.get_width()-n)/2,(all.get_height()-n)/2,n,n))
 cut.resize(SIDE,SIDE,Image.INTERPOLATE_LANCZOS)
 cut.convert(Image.FORMAT_RGB8)
 return cut

func run(host,path:String)->void:
 game=host
 out=path+"/"
 if headless():
  print("SKIP blows requires a renderer")
  game.shutdown(1)
  return
 var ready:=func():return game.lab!=null and not game.lab.priming and game.mode=="battle"
 if not await wait_for(ready,"laboratory ready",30.):
  game.shutdown(1)
  return
 var lab=game.lab
 var at:=Array(value("at","-0.4,-0.2,-0.05,0.05,0.2,0.4")).map(func(v):return float(v))
 var close:=float(value("close","1")[0])
 var strips:Array[Image]=[]
 await contact_strips(lab,at,close,strips)
 if not strips.is_empty():
  var sheet:=Image.create(strips[0].get_width(),SIDE*strips.size(),false,Image.FORMAT_RGB8)
  for i in strips.size():sheet.blit_rect(strips[i],Rect2i(Vector2i.ZERO,strips[i].get_size()),Vector2i(0,SIDE*i))
  check(sheet.save_jpg(out+"strip.jpg",.88)==OK,"write contact sheet")
 else:check(false,"at least one strip")
 print("BLOWS failures=",failed)
 game.shutdown(1 if failed else 0)

func staged()->bool:
 await frames(1)
 return await wait_for(func():return not game.lab.busy and game.mode=="battle","exhibit ready",30.)

func contact_strips(lab,at:Array,close:float,strips:Array[Image])->void:
 for spot in value("who","human.0.0"):
  var way:=spot.split(".")
  var p:int=-1
  for i in lab.book.size():
   if lab.book[i].id==way[0]:p=i
  if p<0 or way.size()!=3:
   check(false,"known exhibit, found "+spot)
   continue
  lab.choose(p,int(way[1]),int(way[2]))
  if not await staged():return
  lab.act("do:attack")
  lab.looped=true
  lab.stage(true)
  if not await staged():return
  lab.look()
  var k:=int(Ids.troops[str(lab.seen().unit)])
  if close>1.:
   game.world.zoom/=close
   # Close by, the one who strikes is what matters, not the one struck.
   var row:=body(k)
   if row.is_empty():
    check(false,"visible body "+spot)
    continue
   lab.steered=true
   game.world.focus=Vector2(row[3],row[11])
   game.world.camera_update()
  if await strike(k)<0:continue
  var begun:=await strike(k)
  if begun<0:continue
  var next:=await strike(k)
  if next<=begun:
   check(false,"next hit after %d, found %d"%[begun,next])
   continue
  var strip:=await capture_swing(k,at,next-begun,spot)
  if strip==null:continue
  strips.append(strip)
  check(strip.save_jpg(out+spot+".jpg",.88)==OK,"write "+spot)

func capture_swing(k:int,at:Array,period:int,spot:String)->Image:
 var strip:=Image.create(SIDE*at.size(),SIDE,false,Image.FORMAT_RGB8)
 var hit:=-1
 for j in at.size():
  if j==0 or at[j]<0. or at[j]<=at[j-1] or at[j-1]<0.:hit=await strike(k)
  if hit<0:return null
  var goal:float=hit+at[j]*20.+(period if at[j]<0. else 0)
  var reached:=func():return game.world.current.step-game.world.rewind>=goal
  if not await wait_for(reached,"impact offset at step %.2f"%goal):return null
  var shown:float=game.world.current.step-game.world.rewind-goal
  game.paused=true
  strip.blit_rect(await frame_of(1.),Rect2i(0,0,SIDE,SIDE),Vector2i(SIDE*j,0))
  game.paused=false
  print("MEASURE ",spot," ",at[j]," late=",snappedf(shown*.05,.001)," pose=",snappedf(body(k)[12],.01),
   " period=",period*.05)
 return strip
