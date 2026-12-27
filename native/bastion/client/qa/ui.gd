# Walks every screen of the interface once and keeps a picture of each.
extends "res://thread_qa.gd"
func pic(id:String,p:=Vector2(-9,-9))->void:
 var ui=game.hud
 ui.pointer=p
 ui.expire=0
 ui.queue_redraw()
 await frames(5)
 check(get_viewport().get_texture().get_image().save_jpg(out+id+".jpg",.95)==OK,id)

func over(id:String)->Vector2:
 for b in game.hud.buttons:
  if b[1]==id:return b[0].get_center()
 return Vector2(-9,-9)

func entered()->void:
 for i in 160:
  await frames(1)
  if game.mode=="battle":break
 check(game.mode=="battle","enter")
 await frames(8)

func stand(pos:Vector2,zoom:float)->void:
 game.world.focus=pos
 game.world.zoom=zoom
 game.controls.aim()
 await frames(6)

func run(host,path:String)->void:
 game=host
 out=path+"/"
 var ui=game.hud
 var only:=""
 for a in OS.get_cmdline_user_args():
  if a.begins_with("only="):only=a.trim_prefix("only=")
 await frames(6)
 if only in ["","menu"]:
  await pic("menu")
  action("siege")
  await pic("menu-siege")
  action("choose")
  await pic("menu-heroes")
  var stamp:=Time.get_ticks_msec()
  action("new")
  print("MEASURE sheet ms=",Time.get_ticks_msec()-stamp)
  await frames(16)
  await pic("sheet")
  action("format3")
  await pic("sheet-war")
  action("edit00")
  await pic("sheet-list")
  action("dismiss")
  await frames()
  action("format0")
 if only in ["","city"]:
  action("new")
  await frames()
  var spot:Vector2=ui.sheet_maps[ui.region].starts.map(func(v):return Vector2(v[0],v[1])).back()
  click(ui.on_chart(spot)+ui.page_shift())
  check(ui.home==spot,"a click on the map picks the town under it")
  action("recommend")
  await frames()
  action("found")
  await entered()
  var home:=Vector2(game.s.home[0],game.s.home[1])
  await stand(home+Vector2(0,1.3),25.)
  await pic("open",over("build"+str(Ids.site("barracks"))))
  action("all")
  await frames()
  await pic("squad",over("hold"))
  action("home")
  await frames()
  game.controls.action("tab1")
  await pic("keep")
  for key in ["barracks","tower"]:
   var k:int=Ids.site(key)
   var size:Vector2=ui.dims(game.world.rules.buildings[k],false)*.5
   for j in 60:
    var q:Vector2=(home+Vector2.from_angle(j*.7)*(6.+j*.12)-size).round()+size
    if game.sim.check_site(k,q.x,q.y,false)=="":
     game.order({"op":"build","k":k,"p":[q.x,q.y]})
     break
   await frames(20)
   if key=="barracks":await pic("works")
   game.set_speed(4)
   game.set_pause(false)
   await get_tree().create_timer(3.6).timeout
   game.set_pause(true)
   if key=="barracks":
    game.controls.action("tab1")
    await frames(4)
    action("train"+str(Ids.unit("ranger-unit")))
    await frames(10)
    await pic("barracks",over("train"+str(Ids.unit("guardsman"))))
   else:await pic("tower")
  var one:PackedFloat32Array=game.sim.batch(Ids.unit("ranger-unit"))
  if one.size()>12:
   click(game.world.pixel(Vector2(one[3],one[11]),.8))
   await frames(6)
   await pic("soldier")
  action("deputy")
  await pic("deputy")
  action("academy")
  await pic("tech")
  action("topic2")
  await pic("tech-city")
  game.controls.cancel()
  game.controls.action("menu")
  await pic("pause")
  game.dialog=false
  game.menu()
  await frames(4)
 if only in ["","hero"]:
  action("choose")
  await frames()
  action("drill"+str(Ids.unit("ranger")))
  await entered()
  var shop:Dictionary=game.s.sites[1]
  click(game.world.pixel(Vector2(shop.x,shop.z)))
  await frames(4)
  await pic("shop",over("buy1"))
  game.controls.action("hero")
  await frames()
  await pic("hero",over("skill0"))
  action("learn0")
  await frames()
  action("talents")
  await pic("talents")
  game.controls.cancel()
  action("inventory")
  await frames()
  if ui.buttons.any(func(b):return b[1]=="sample"):action("sample")
  await frames(4)
  game.controls.cancel()
  game.controls.action("sweep")
  game.set_pause(false)
  await get_tree().create_timer(3.).timeout
  await pic("hero-drops")
  action("inventory")
  await frames()
  await pic("bag",over("wear0"))
  action("smith")
  await pic("smith")
  action("bagPage1")
  await pic("legends")
  game.controls.cancel()
  game.menu()
  await frames(4)
 if only in ["","field"]:await field()
 if only in ["","spoils"]:await spoils()
 if only in ["","siege"]:
  action("siege")
  await frames()
  action("five")
  await entered()
  action("all")
  await frames(4)
  await pic("army")
  action("boss1")
  await frames(4)
  await pic("lord")
 print("UI QA failures=",failed)
 game.shutdown(0 if not failed else 1)

func motion(p:Vector2)->void:
 var e:=InputEventMouseMotion.new()
 e.position=p
 game._input(e)

func press(p:Vector2,down:bool,shift:=false)->void:
 var e:=InputEventMouseButton.new()
 e.position=p
 e.button_index=MOUSE_BUTTON_LEFT
 e.pressed=down
 e.shift_pressed=shift
 game._input(e)

func strike_key(code:Key,shift:=false,ctrl:=false)->void:
 var e:=InputEventKey.new()
 e.keycode=code
 e.pressed=true
 e.shift_pressed=shift
 e.ctrl_pressed=ctrl
 game._input(e)

func body(k:String,i:=0)->Vector2:
 var rows:PackedFloat32Array=game.sim.batch(Ids.unit(k))
 return Vector2(rows[i*16+3],rows[i*16+11])

func found()->void:
 var ui=game.hud
 action("new")
 await frames()
 var spot:Vector2=ui.sheet_maps[ui.region].starts.map(func(v):return Vector2(v[0],v[1])).back()
 click(ui.on_chart(spot)+ui.page_shift())
 action("recommend")
 await frames()
 action("found")
 await entered()

func clear_view(q:Vector2)->bool:
 var p:Vector2=game.world.pixel(q)
 return p.x>200. and p.x<1500. and p.y>240. and p.y<500.

# A place near home where this may stand.
func free_place(k:int,home:Vector2,from:float)->Vector2:
 var size:Vector2=game.hud.dims(game.world.rules.buildings[k],false)*.5
 for j in 90:
  var q:Vector2=(home+Vector2.from_angle(j*.7)*(from+j*.12)-size).round()+size
  if game.sim.check_site(k,q.x,q.y,false)=="" and clear_view(q):return q
 return home

# What the hand draws on the field, and that every press is answered in the same picture.
func field()->void:
 await found()
 var ui=game.hud
 var w=game.world
 var home:=Vector2(game.s.home[0],game.s.home[1])
 game.set_pause(true)
 w.stand(home+Vector2(0,3),30.,.55)
 game.controls.aim()
 await frames(8)
 var man:=body("ranger-unit")
 click(w.pixel(man,.9))
 check(game.sim.chosen()[0]==1,"a click selects before the next step")
 await pic("one")
 check(w.signs.rings.multimesh.instance_count==1,"one ring")
 action("all")
 await frames(6)
 await pic("group",w.pixel(body("ranger-unit",1),.9))
 check(game.controls.cursor=="select","cursor over an own soldier")
 click(Vector2(700,250),MOUSE_BUTTON_RIGHT)
 await get_tree().create_timer(.12).timeout
 ui.pointer=Vector2(-9,-9)
 check(get_viewport().get_texture().get_image().save_jpg(out+"move.jpg",.95)==OK,"move")
 game.set_pause(true)
 strike_key(KEY_A)
 check(ui.intent=="assault","A aims")
 await pic("aim",Vector2(700,330))
 check(game.controls.cursor=="target","cursor while aiming")
 strike_key(KEY_ESCAPE)
 check(ui.intent=="" and game.sim.chosen()[0]>0,"Esc drops the aim and keeps the selection")
 strike_key(KEY_ESCAPE)
 check(game.sim.chosen()[0]==0,"Esc clears the selection")
 press(Vector2(420,180),true)
 motion(Vector2(1010,560))
 ui.pointer=Vector2(1010,560)
 await frames(4)
 check(get_viewport().get_texture().get_image().save_jpg(out+"box.jpg",.95)==OK,"box")
 press(Vector2(1010,560),false)
 check(game.sim.chosen()[0]>=2,"box takes the soldiers")
 strike_key(KEY_1,false,true)
 await frames(4)
 strike_key(KEY_ESCAPE)
 strike_key(KEY_1)
 check(game.sim.chosen()[0]>=2,"a digit recalls the squad")
 strike_key(KEY_SPACE)
 strike_key(KEY_F)
 strike_key(KEY_F)
 check(ui.trailing,"F twice follows")
 await pic("follow")
 strike_key(KEY_ESCAPE)
 ui.trailing=false
 w.stand(home+Vector2(0,3),30.,.55)
 game.controls.aim()
 click(w.pixel(home,1.5))
 await frames(4)
 await pic("keep",w.pixel(home,1.5))
 var tower:=Ids.site("tower")
 var spot:=free_place(tower,home,6.)
 game.order({"op":"build","k":tower,"p":[spot.x,spot.y]})
 await frames(8)
 click(w.pixel(spot,.4))
 await pic("works")
 game.set_speed(4)
 game.set_pause(false)
 await get_tree().create_timer(4.).timeout
 game.set_pause(true)
 await frames(6)
 await pic("tower")
 var barracks:=Ids.site("barracks")
 var hall:=free_place(barracks,home,8.)
 game.controls.action("build%d"%barracks)
 motion(w.pixel(hall))
 await frames(30)
 await pic("ghost",w.pixel(hall))
 check(game.controls.cursor=="default","cursor over a free place")
 motion(w.pixel(home))
 await pic("refused",w.pixel(home))
 check(game.controls.cursor=="invalid","cursor over a taken place")
 motion(w.pixel(hall))
 press(w.pixel(hall),true)
 press(w.pixel(hall),false)
 check(ui.placing<0,"placement ends with the building")
 await frames(8)
 check(game.s.sites.any(func(b):return int(b.k)==barracks),"barracks laid")
 var wall:=Ids.site("wall")
 game.controls.action("build%d"%wall)
 var a:=home+Vector2(-9,6)
 var b:=home+Vector2(-3,8)
 motion(w.pixel(a))
 press(w.pixel(a),true)
 motion(w.pixel(b))
 await frames(20)
 await pic("wall",w.pixel(b))
 press(w.pixel(b),false)
 check(ui.placing==wall,"walls stay in hand")
 strike_key(KEY_ESCAPE)
 await frames(8)
 check(game.s.sites.filter(func(s):return int(s.k)==wall).size()>1,"a drag lays a row")
 action("all")
 await frames(4)
 for q in [Vector2(6,-9),Vector2(14,-2),Vector2(12,9)]:
  var e:=InputEventMouseButton.new()
  e.position=w.pixel(home+q)
  e.button_index=MOUSE_BUTTON_RIGHT
  e.pressed=true
  e.shift_pressed=true
  game._input(e)
 game.set_pause(true)
 await frames(8)
 await pic("queue")
 game.set_speed(4)
 game.set_pause(false)
 await get_tree().create_timer(5.).timeout
 game.set_pause(true)
 for s in game.s.sites:
  if int(s.k)==barracks:click(w.pixel(Vector2(s.x,s.z),.8))
 click(w.pixel(home+Vector2(1,7)),MOUSE_BUTTON_RIGHT)
 game.set_pause(true)
 await frames(10)
 print("FIELD rally ",ui.toast," ",game.controls.chosen()," ",game.controls.alike().map(func(b):return b.rally))
 await pic("rally")
 game.controls.cancel()
 game.menu()
 await frames(4)
 action("siege")
 await frames()
 action("invasion")
 await entered()
 w.stand(Vector2(0.,24.),42.,0.)
 game.controls.aim()
 action("all")
 await frames(8)
 await pic("army-near")
 game.set_speed(2)
 game.set_pause(false)
 await get_tree().create_timer(6.).timeout
 await pic("fight")
 w.stand(Vector2(0.,8.),130.,0.)
 game.controls.aim()
 await frames(6)
 await pic("army-far")
 # A press while the battle is at its worst: how long until the ring data holds it, and what the search costs.
 var worst:=0
 var total:=0
 for i in 40:
  var start:=Time.get_ticks_usec()
  game.controls.hand()
  var took:=Time.get_ticks_usec()-start
  worst=maxi(worst,took)
  total+=took
  ui.pointer=Vector2(300+i*22,200+i*7)
 print("MEASURE pick mean us=",total/40," worst us=",worst)
 var start:=Time.get_ticks_usec()
 for i in 20:w.signs.lay()
 print("MEASURE rings us=",(Time.get_ticks_usec()-start)/20," chosen=",game.sim.chosen()[0])
 start=Time.get_ticks_usec()
 for i in 20:w.upload(w.signs.bars,game.sim.bars(0))
 print("MEASURE bars us=",(Time.get_ticks_usec()-start)/20," shown=",w.signs.bars.multimesh.instance_count)
 start=Time.get_ticks_usec()
 game.order({"op":"clear"})
 print("MEASURE clear us=",Time.get_ticks_usec()-start," left=",game.sim.chosen()[0])
 check(game.sim.chosen()[0]==0,"cleared at once in battle")
 game.set_pause(true)
 game.controls.cancel()
 game.menu()
 await frames(4)

# Names over what lies on the ground, and the numbers of a fight.
func spoils()->void:
 var ui=game.hud
 action("choose")
 await frames()
 action("drill"+str(Ids.unit("ranger")))
 await entered()
 action("inventory")
 await frames()
 action("sample")
 await frames(4)
 game.controls.cancel()
 var w=game.world
 var h=game.s.leader
 game.set_pause(true)
 w.stand(Vector2(h.x,h.z),24.,.55)
 game.controls.aim()
 game.controls.action("hero")
 await frames(6)
 await pic("hero-ring")
 for near in game.s.items.ground:
  var p:Vector2=w.pixel(Vector2(near.p[0],near.p[1]),.58)
  if ui.on_field(p) and game.controls.actor_at(p)==0:
   await pic("loot",p)
   break
 check(game.controls.cursor=="pickup","cursor over a drop")
 game.controls.action("sweep")
 game.set_speed(2)
 game.set_pause(false)
 for i in 6:
  await get_tree().create_timer(1.2).timeout
  await pic("blows%d"%i)
 game.set_pause(true)
 var foe:=PackedFloat32Array()
 for k in w.rules.units.size():
  if w.rules.units[k].uid.contains("walker"):foe=game.sim.batch(k)
  if not foe.is_empty():break
 if not foe.is_empty():
  var q:=Vector2(foe[3],foe[11])
  w.stand(q,24.,.55)
  game.controls.aim()
  await frames(4)
  motion(w.pixel(q,.9))
  await frames(12)
  await pic("foe-hover",w.pixel(q,.9))
  check(game.controls.cursor=="attack","cursor over a foe")
  click(w.pixel(q,.9))
  await frames(6)
  await pic("foe-picked")
  check(game.s.orders.inspect!=null,"a foe can be looked at")
 game.controls.cancel()
 game.menu()
 await frames(4)
