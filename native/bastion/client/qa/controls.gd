# Drive the packaged interface using player controls.
extends "res://thread_qa.gd"

var pictures:=0
func pic(id:String,p:=Vector2(-9,-9))->void:
 var ui=game.hud
 ui.pointer=p
 ui.expire=0
 ui.queue_redraw()
 await frames(5)
 check(get_viewport().get_texture().get_image().save_jpg(out+id+".jpg",.95)==OK,id)
 pictures+=1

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

func play(seconds:float)->void:
 game.set_speed(4)
 game.set_pause(false)
 await get_tree().create_timer(seconds).timeout
 game.set_pause(true)
 await frames(6)

func raise_site(key:String,from:float)->Dictionary:
 var home:=Vector2(game.s.home[0],game.s.home[1])
 var k:int=Ids.site(key)
 var size:Vector2=game.hud.dims(game.world.rules.buildings[k],false)*.5
 for j in 90:
  var q:Vector2=(home+Vector2.from_angle(j*.7)*(from+j*.12)-size).round()+size
  if game.sim.check_site(k,q.x,q.y,false)!="":continue
  game.order({"op":"build","k":k,"p":[q.x,q.y]})
  await frames(8)
  for b in game.s.sites:
   if b.own and b.k==k:return b
 check(false,"no room for "+key)
 return {}

# Every tour starts from the menu, whatever the one before it left open.
func home_menu()->void:
 if game.mode=="menu":return
 game.dialog=false
 game.menu()
 await frames(6)

# Waits until the chart shows the land the options ask for.
func charted()->bool:
 for i in 240:
  await frames(1)
  if game.hud.settled():return true
 check(false,"land laid out")
 return false

func act(id:String,n:=6)->void:
 game.controls.action(id)
 await frames(n)

# Slot of the first piece that passes, or -1.
func find_gear(ok:Callable)->int:
 for i in 12:
  var g=game.s.items.slots[i]
  if g!=null and ok.call(g):return i
 return -1

func spot(i:int)->Vector2:
 for row in game.hud.slot_boxes:
  if row[0]==i:return row[1].get_center()
 return Vector2(-9,-9)

func pull(from:Vector2,to:Vector2,shot:="")->void:
 mouse(from,MOUSE_BUTTON_LEFT,true)
 slide(from.lerp(to,.5))
 slide(to)
 await frames(3)
 if shot!="":await pic(shot,to)
 mouse(to,MOUSE_BUTTON_LEFT,false)
 await frames(5)

func mouse(p:Vector2,button:int,down:bool)->void:
 var e:=InputEventMouseButton.new()
 e.position=p
 e.button_index=button
 e.pressed=down
 game.controls.process(e)

func slide(p:Vector2)->void:
 var e:=InputEventMouseMotion.new()
 e.position=p
 e.button_mask=MOUSE_BUTTON_MASK_LEFT
 game.controls.process(e)

func motion(p:Vector2)->void:
 var e:=InputEventMouseMotion.new()
 e.position=p
 game._input(e)

func button_at(p:Vector2,down:bool,shift:=false)->void:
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

# ---- Settings, saves, the pause menu and the launcher pages. Every setting is read back
# from the engine it should change.
func tap(code:int)->void:
 var e:=InputEventKey.new()
 e.keycode=code
 e.pressed=true
 game._input(e)

# A press on what the next picture shows.
func press(id:String)->void:
 await frames(3)
 action(id)
 await frames(1)
