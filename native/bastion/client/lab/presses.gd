# Presses every button of every exhibit as a visitor would, and compares what is then seen with the exhibit at rest. A
# button that changes nothing in the picture is of no use. `all=1` presses the general ones on every exhibit too.
extends "res://lab/qa.gd"
const TIMES=[.35,.9,1.6]
# What is judged by its state, not by its picture: how it is played, not what.
const SETTINGS=["pause","slow","replay","looped","look","shaking","marks"]
var rows:=[]
var lost:=[]
var kept:=0
# What only chooses, or is judged with something else.
const PASSED=["block","mode:show","foes","swap","none","stand:","body:","count0"]
const LISTS=["page","shelf","item"]
const OWN=["do:","move","chore:","level"]
const TWOFOLD=["night","marks","live","sturdy","skills_on"]
const BUDGET=55.

func click(at:Vector2)->void:
 for down in [true,false]:
  var e:=InputEventMouseButton.new()
  e.button_index=MOUSE_BUTTON_LEFT
  e.pressed=down
  e.position=at
  game.lab.handle(e)

# Presses the button where it is drawn. Whatever lies over it would take the click.
func press(id:String)->bool:
 var lab=game.lab
 lab.queue_redraw()
 await RenderingServer.frame_post_draw
 for b in lab.buttons:
  if b[1]!=id:continue
  if lab.hit(b[0].get_center())!=id:
   lost.append("%s covered: %s"%[lab.seen().name,id])
   return false
  click(b[0].get_center())
  await settled()
  return true
 lost.append("%s has no %s"%[lab.seen().name,id])
 return false

func film()->Array:
 var lab=game.lab
 var from:=world_time()
 var out:=[]
 game.set_speed(3)
 lab.bare=true
 lab.queue_redraw()
 for t in TIMES:
  while world_time()-from<t:await get_tree().process_frame
  await RenderingServer.frame_post_draw
  var img:=get_viewport().get_texture().get_image()
  if OS.get_cmdline_user_args().has("keep"):
   kept+=1
   if kept<=12:img.save_jpg(folder.path_join("film%02d.jpg"%kept),.8)
  # Averaged over many pixels, or fine grain would count as change.
  for i in 4:img.shrink_x2()
  img.convert(Image.FORMAT_RGB8)
  out.append(img.get_data())
 lab.bare=false
 return out

# How many patches of the picture look different, at the moment when most do.
func change(a:Array,b:Array)->float:
 var most:=0
 for t in a.size():
  var x:PackedByteArray=a[t]
  var y:PackedByteArray=b[t]
  var n:=0
  for i in range(0,x.size(),3):
   n+=int(absi(x[i]-y[i])+absi(x[i+1]-y[i+1])+absi(x[i+2]-y[i+2])>15)
  most=maxi(most,n)
 return most

# The buttons in the bar: those of this very exhibit, or the general ones.
func bar(own:bool)->Array:
 var out:=[]
 for b in game.lab.buttons:
  var id:String=b[1]
  if id in PASSED or LISTS.any(func(l):return id.begins_with(l)):continue
  var special:bool=id=="worn" or OWN.any(func(l):return id.begins_with(l))
  if special==own and id not in out:out.append(id)
 return out

func drawn()->void:
 game.lab.queue_redraw()
 await RenderingServer.frame_post_draw

func run(host,path:String)->void:
 game=host
 folder=path
 var part:Array=Array((asked("part")+["0/1"])[0].split("/")).map(func(v):return int(v))
 await opened()
 var lab=game.lab
 lab.marks=false
 var left:=[]
 var begun:=Time.get_ticks_msec()
 var general:={}
 var all:=exhibits(asked("page"))
 for n in all.size():
  var e:Array=all[n]
  var d:Dictionary=lab.book[e[0]].groups[e[1]].items[e[2]]
  if d.has("effect") or n%int(part[1])!=int(part[0]):continue
  if Time.get_ticks_msec()-begun>BUDGET*1000.:
   left.append(d.name)
   continue
  var id:="%s.%d.%d %s"%[lab.book[e[0]].id,e[1],e[2],d.name]
  var noise:float=await own_buttons(e,id)
  var sort:=sort_of(d)
  if general.has(sort) or not OS.get_cmdline_user_args().has("general"):continue
  general[sort]=true
  for by in (["do:idle","do:attack","mode:duel"] if d.has("unit") else [""]):
   await settings(e,by,noise,"%s [%s %s]"%[id,sort,by])
  lab.arena=false
 rows.sort_custom(func(a,b):return a[0]<b[0])
 for r in rows.slice(0,40):print("FAINT %5.1f (rest %4.1f) %s: %s"%r)
 for l in lost:print("LOST ",l)
 var seconds:=(Time.get_ticks_msec()-begun)*.001
 print("MEASURE presses=%d exhibits=%d lost=%d seconds=%.1f"%[rows.size(),all.size(),lost.size(),seconds])
 if left.size():print("LOST time for ",left.size(),": ",left)
 game.shutdown(0)

func sort_of(d:Dictionary)->String:
 if d.has("unit"):
  if game.world.current.war.actors.size()>0:return "lord"
  return "hero" if game.lab.Ids.hero_index(game.lab.request().unit)>=0 else "unit"
 return "site" if d.has("site") else "colony" if d.has("colony") else "other"

# What belongs to this exhibit alone. Returns how much its picture changes by itself.
func own_buttons(e:Array,id:String)->float:
 var lab=game.lab
 lab.choose(e[0],e[1],e[2])
 await settled()
 # The camera stays where it is, or every button would seem to change the picture.
 lab.steered=true
 await drawn()
 var rest:=await film()
 # The same again: what moves by itself is no effect of a button.
 lab.stage()
 await settled()
 var noise:=change(rest,await film())
 await drawn()
 for b in bar(true):
  if b in ["do:idle","chore:idle","level%d"%lab.level]:continue
  if not await press(b):continue
  rows.append([change(rest,await film())-noise,noise,id,b])
  lab.steered=true
 return noise

# Settings, once for every sort of exhibit.
func settings(e:Array,by:String,noise:float,id:String)->void:
 game.lab.choose(e[0],e[1],e[2])
 await settled()
 if by!="" and not await press(by):return
 await drawn()
 var base:=await film()
 await drawn()
 for b in bar(false):
  if b.begins_with("mode") or b in SETTINGS:continue
  if not await press(b):continue
  rows.append([change(base,await film())-noise,noise,id,b])
  await drawn()
  if b in TWOFOLD:await press(b)
