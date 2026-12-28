# Film strips of ordinary blows: every exhibit asked for strikes in the laboratory, and each picture of its row is one
# moment of the swing, counted from the step in which the blow lands (at=-0.4,-0.1,0,0.2).
extends "res://lab/qa.gd"
const SIDE:=560
const Ids=preload("res://identity.gd")

func value(id:String,fallback:String)->PackedStringArray:
 for a in OS.get_cmdline_user_args():
  if a.begins_with(id+"="):return a.trim_prefix(id+"=").split(",")
 return PackedStringArray([fallback]) if fallback!="" else PackedStringArray()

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
 for i in 2400:
  await get_tree().process_frame
  var now:int=game.world.current.step
  if now!=last and lands(k):return now
  last=now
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
 folder=path
 while game.lab==null or game.lab.priming or game.mode!="battle":await get_tree().process_frame
 var lab=game.lab
 var at:=Array(value("at","-0.4,-0.2,-0.05,0.05,0.2,0.4")).map(func(v):return float(v))
 if value("at","").is_empty():at=[-.4,-.2,-.05,.05,.2,.4]
 var close:=float(value("close","1")[0])
 var strips:Array[Image]=[]
 for spot in value("who","human.0.0"):
  var way:=spot.split(".")
  var p:int=-1
  for i in lab.book.size():
   if lab.book[i].id==way[0]:p=i
  lab.choose(p,int(way[1]),int(way[2]))
  await settled()
  lab.act("do:attack")
  lab.looped=true
  lab.stage(true)
  await settled()
  lab.look()
  var k:=int(Ids.troops[str(lab.seen().unit)])
  if close>1.:
   game.world.zoom/=close
   # Close by, the one who strikes is what matters, not the one struck.
   var row:=body(k)
   lab.steered=true
   game.world.focus=Vector2(row[3],row[11])
   game.world.camera_update()
  var strip:=Image.create(SIDE*at.size(),SIDE,false,Image.FORMAT_RGB8)
  await strike(k)
  var begun:=await strike(k)
  var next:=await strike(k)
  var period:=maxi(next-begun,1)
  var hit:=-1
  for j in at.size():
   # Rising moments after the blow all belong to one swing: the clock stands still while a picture is taken.
   if j==0 or at[j]<0. or at[j]<=at[j-1] or at[j-1]<0.:hit=await strike(k)
   if hit<0:
    failures+=1
    print("FAIL no blow of ",spot)
    break
   var goal:float=hit+at[j]*20.+(period if at[j]<0. else 0)
   while game.world.current.step-game.world.rewind<goal:await get_tree().process_frame
   var shown:float=game.world.current.step-game.world.rewind-goal
   game.paused=true
   strip.blit_rect(await frame_of(1.),Rect2i(0,0,SIDE,SIDE),Vector2i(SIDE*j,0))
   game.paused=false
   print("MEASURE ",spot," ",at[j]," late=",snappedf(shown*.05,.001)," pose=",snappedf(body(k)[12],.01)," period=",period*.05)
  strips.append(strip)
  strip.save_jpg(folder.path_join(spot+".jpg"),.88)
 if not strips.is_empty():
  var sheet:=Image.create(strips[0].get_width(),SIDE*strips.size(),false,Image.FORMAT_RGB8)
  for i in strips.size():sheet.blit_rect(strips[i],Rect2i(Vector2i.ZERO,strips[i].get_size()),Vector2i(0,SIDE*i))
  sheet.save_jpg(folder.path_join("strip.jpg"),.88)
 print("BLOWS failures=",failures)
 game.shutdown(1 if failures else 0)
