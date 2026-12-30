# Capture native frames or check every cast, both cameras and disposal on leaving the library.
extends "res://lab/skill_checks.gd"
var serial:=0
var fps:=60
var output:FileAccess
var prior:=PackedStringArray()
var resumed:=0

# Let repeated timing and contact checks exercise every frame without writing the whole image set to disk.
func shot(id:String)->void:
 if OS.get_cmdline_user_args().has("no-stills"):await RenderingServer.frame_post_draw
 else:await super.shot(id)

func run(host,path:String)->void:
 game=host
 folder=path
 await settled()
 var lab=game.lab
 var args:=OS.get_cmdline_user_args()
 var movie:=args.has("movie")
 var panel=lab.skills
 for a in args:
  if a.begins_with("fps="):fps=clampi(int(a.substr(4)),1,120)
 if args.has("probe"):
  await inspect(lab,panel)
  game.shutdown(1 if failures else 0)
  return
 if movie:
  panel.lens.reduced=args.has("quiet")
  print("CAPTURE resolution=",get_viewport().size," fps=",fps)
  var log:=folder.path_join("takes.csv")
  if args.has("resume") and FileAccess.file_exists(log):
   prior=FileAccess.get_file_as_string(log).strip_edges().split("\n")
  output=FileAccess.open(log,FileAccess.WRITE)
  output.store_line("skill,first,count,fps")
  lab.bare=true
  lab.queue_redraw()
 else:await check_clock(lab,panel)
 for key in selections(args):
  if panel.key!=key:
   choose_item(lab,key)
   await settled()
  var row:Dictionary=Book.ROWS[key]
  if movie:await capture(panel,key,row)
  else:
   check_book(panel,key,row)
   const Check=preload("res://lab/retinue/checks.gd")
   if row.has("section"):Check.verify_cast(self,panel,key)
   await check_views(panel,key,row)
   if panel.orders.supports(key):await Check.orders(self,lab,panel)
 if output:output.close()
 if not movie:await preload("res://lab/aura_checks.gd").run(self,lab,panel)
 lab.choose(0)
 await settled()
 verify(not panel.visible and not panel.player.playing and not panel.stage.visible,"active after exit")
 verify(panel.stage.pool.render_target_update_mode==SubViewport.UPDATE_DISABLED,"reflection still active")
 print("SKILLS failures=",failures," frames=",serial," reused=",resumed)
 game.shutdown(1 if failures else 0)

func selections(args:PackedStringArray)->Array:
 for section in ["auras","arts","summons"]:
  if args.has(section):return [] if section=="auras" else Book.section(section).keys()
 if args.has("new"):return Book.section("arts").keys()+Book.section("summons").keys()
 return Book.ROWS.keys()

func choose_item(lab,key:String)->void:
 var shelf:=Book.tab(key)
 var tab:=Book.opening(lab.book[-1].groups,[shelf])
 lab.choose(lab.book.size()-1,tab,Book.section(shelf).keys().find(key))

func complete(line:String,count:int)->bool:
 if not prior.has(line):return false
 for i in count:
  var path:=folder.path_join("v%04d.jpg"%(serial+i))
  var f:=FileAccess.open(path,FileAccess.READ)
  if not f or f.get_length()<4:return false
  f.seek_end(-2)
  if f.get_8()!=255 or f.get_8()!=217:return false
  if i==0 or i==count-1:
   var img:=Image.load_from_file(path)
   if not img or img.get_size()!=get_viewport().size:return false
 return true

func capture(view,key:String,row:Dictionary)->void:
 view.fixed=0.
 await get_tree().process_frame
 await get_tree().process_frame
 var n:=ceili(row.life*fps)
 var line:="%s,%d,%d,%d"%[key,serial,n,fps]
 output.store_line(line)
 output.flush()
 if complete(line,n):
  serial+=n
  resumed+=n
  print("REUSE ",key," ",serial)
  return
 for step in n:
  view.fixed=step/float(fps)
  view.draw_at(view.fixed)
  await RenderingServer.frame_post_draw
  var frame:=get_viewport().get_texture().get_image()
  verify(frame.save_jpg(folder.path_join("v%04d.jpg"%serial),.982)==OK,"output "+str(serial))
  serial+=1
 print("TAKE ",key," ",serial)

func inspect(lab,view)->void:
 var args:=OS.get_cmdline_user_args()
 var names:=Book.AURAS.keys() if args.has("auras") else selections(args)
 var times:=[]
 for a in args:
  if a.begins_with("only="):names=Array(a.substr(5).split(","))
  if a.begins_with("at="):times=Array(a.substr(3).split(",")).map(func(s):return float(s))
 lab.bare=not args.has("ui")
 lab.queue_redraw()
 for key in names:
  if view.key!=key:
   choose_item(lab,key)
   await settled()
  if args.has("day") and lab.night:
   lab.act("night")
   await settled()
  if args.has("quiet"):view.lens.reduced=true
  if args.has("still") and not view.player.still:lab.act("stay")
  for a in args:
   if a.begins_with("band="):lab.act("band"+a.substr(5))
   if a.begins_with("focus="):lab.act("focus"+a.substr(6))
   if a.begins_with("yaw="):view.lens.orbit.x=float(a.substr(4))
   if a.begins_with("pitch="):view.lens.orbit.y=float(a.substr(6))
   if a.begins_with("scale="):view.lens.scale_by=float(a.substr(6))
   if a.begins_with("pan="):view.lens.pan.y=float(a.substr(4))
   if a.begins_with("zoom=") and not view.studio:
    view.world.zoom=float(a.substr(5))
    view.world.camera_update()
  if args.has("back"):view.lens.orbit.x=PI
  if args.has("tint"):view.hue=Color(.26,1.58,.89)
  if args.has("solo"):view.bank.hide()
  var points:=times if times else [view.row.hit+.5]
  if args.has("relative"):points=points.map(func(t):return t+view.row.hit)
  for i in points.size():
   view.fixed=points[i]
   view.draw_at(view.fixed)
   await get_tree().process_frame
   await get_tree().process_frame
   await shot(key+str(i))
 print("PROBE ",names)
