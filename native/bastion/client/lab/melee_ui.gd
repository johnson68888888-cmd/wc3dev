# The page of the big fights as a visitor meets it: how long it takes to open, whether the panel tells what the rules
# hold, whether every button answers the pointer, and where rings of reach are drawn.
extends "res://lab/qa.gd"
var lost:=[]
var rings:=0

func complain(what:String)->void:
 lost.append(what)
 print("LOST ",what)

func pages(id:String)->int:
 return range(game.lab.book.size()).filter(func(p):return game.lab.book[p].id==id)[0]

func move(at:Vector2)->void:
 var e:=InputEventMouseMotion.new()
 e.position=at
 game.lab.handle(e)

# The longest pictures while a page opens and in the seconds after its fight has begun.
func timed(id:String,what:String)->void:
 var stamps:=[]
 var note:=func():stamps.append([Time.get_ticks_usec(),game.lab.busy or game.mode!="battle"])
 get_tree().process_frame.connect(note)
 var from:=Time.get_ticks_usec()
 game.lab.act(id)
 await settled()
 var begun:=Time.get_ticks_usec()
 await wait(4.)
 get_tree().process_frame.disconnect(note)
 var worst:=[0,0]
 var late:=0
 for i in range(1,stamps.size()):
  var us:int=stamps[i][0]-stamps[i-1][0]
  var k:=int(not stamps[i-1][1])
  worst[k]=maxi(worst[k],us)
  late+=int(k==1 and us>33000)
 print("MEASURE open %s: %d ms, worst picture %.1f ms while loading, %.1f ms after, over 33 ms after %d"%[what,
  (begun-from)/1000,worst[0]*.001,worst[1]*.001,late])

# The living in the drawn batches beside the numbers of the panel, at one and the same step.
func numbers(name_of:String)->void:
 var n:Dictionary=game.lab.lab_state()
 var asked_for:=[game.lab.army("ours"),game.lab.army("theirs")]
 for side in 2:
  var alive:=0
  var men:=0
  for row in n.kinds[side]:
   alive+=int(row[1])
   men+=int(row[2])
   if row[1]>row[2]:complain("%s: %d of %d stand"%[name_of,row[1],row[2]])
  var told:Array=n.sides[side].slice(0,2).map(func(v):return int(v))
  if [alive,men]!=told:complain("%s side %d: kinds add up to %s, the panel says %s"%[name_of,side,[alive,men],told])
  var wanted:=0
  for a in asked_for[side]:wanted+=int(a[1])
  if men<wanted:complain("%s side %d: %d asked for, %d staged"%[name_of,side,wanted,men])

func hover(name_of:String)->int:
 var lab=game.lab
 await drawn_twice()
 var list:Array=lab.buttons.filter(func(b):return b[1]!="block" and b[1]!="none")
 for b in list:
  var at:Vector2=b[0].get_center()
  if not lab.get_viewport_rect().encloses(b[0]):complain("%s: %s lies outside"%[name_of,b[1]])
  if lab.hit(at)!=b[1]:
   complain("%s: %s is covered by %s"%[name_of,b[1],lab.hit(at)])
   continue
  move(Vector2(lab.wide*.5,lab.tall*.4))
  await drawn_twice()
  var before:=patch(b[0])
  move(at)
  await drawn_twice()
  if before==patch(b[0]) and not chosen(b[1]):complain("%s: %s does not answer the pointer"%[name_of,b[1]])
 move(Vector2(lab.wide*.5,lab.tall*.4))
 return list.size()

# A chosen button is lit already.
func chosen(id:String)->bool:
 var lab=game.lab
 if id in ["page%d"%lab.leaf,"shelf%d"%lab.shelf,"item%d"%lab.item]:return true
 return (lab.mass_bar()+lab.setup_bar()).any(func(b):return b[0]==id and b[2]) or id=="pause" and game.paused

func drawn_twice()->void:
 for i in 2:await RenderingServer.frame_post_draw

# The upper right corner of a button, where neither text nor portrait is.
func patch(box:Rect2)->PackedByteArray:
 var t:Transform2D=get_viewport().get_final_transform()*game.lab.get_global_transform_with_canvas()
 var at:=Vector2i(t*(Vector2(box.end.x-6.,box.position.y+4.)))
 return get_viewport().get_texture().get_image().get_region(Rect2i(at,Vector2i(3,3))).get_data()

func run(host,path:String)->void:
 game=host
 folder=path
 await opened()
 var lab=game.lab
 # Straight from the first picture, as an impatient visitor does.
 var melee:=pages("melee")
 await timed("page%d"%melee,"the page")
 var items:Array=lab.book[melee].groups[0].items
 for i in items.size():
  if i:await timed("item%d"%i,items[i].name)
  for k in 3:
   numbers(items[i].name)
   await wait(.7)
 game.set_pause(true)
 print("MEASURE buttons ",await hover("fight"))
 await shot("fight")
 game.set_pause(false)
 await reach()
 print("MELEE failures=",lost.size())
 game.shutdown(1 if lost.size() else 0)

# Rings belong to one fighter or a pair of them, follow the camera and are gone in a big fight.
func reach()->void:
 var lab=game.lab
 lab.field_sheet.draw.connect(func():rings+=1)
 lab.act("page%d"%pages("human"))
 await settled()
 lab.act("mode:duel")
 await settled()
 await wait(1.)
 await shot("ring-duel")
 rings=0
 game.world.bearing+=.6
 game.world.camera_update()
 await drawn_twice()
 if rings==0:complain("the rings stay behind when the camera turns")
 await shot("ring-turned")
 lab.act("marks")
 await drawn_twice()
 await shot("ring-off")
 lab.act("marks")
 lab.act("page%d"%pages("melee"))
 await settled()
 await wait(.5)
 rings=0
 await wait(.5)
 await shot("ring-fight")
 if rings>1:complain("rings are drawn %d times in a big fight"%rings)
