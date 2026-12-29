# Drive the packaged interface using player controls.
extends "res://thread_qa.gd"

var pictures:=0
func pic(id:String,p:=Vector2(-9,-9))->void:
 var ui=game.hud
 ui.pointer=p
 ui.expire=0
 ui.queue_redraw()
 await frames(5)
 save_picture(id,.95)
 pictures+=1

func entered()->bool:
 if not await battle():return false
 await frames(2)
 return true

func funded()->bool:
 if not await entered():return false
 var receipt:={"saved":false}
 if not game.save_game(6,func():receipt.saved=true):
  check(false,"write private setup")
  return false
 if not await wait_for(func():return receipt.saved and not game.writing,"private setup saved"):return false
 var file:=FileAccess.open(game.slot_path(6),FileAccess.READ)
 if not file:
  check(false,"read saved setup, error %d"%FileAccess.get_open_error())
  return false
 var doc:Dictionary=JSON.parse_string(file.get_as_text().split("\n",true,1)[-1])
 file.close()
 game.drop_slot(6)
 var owner:Dictionary=doc.state.seats[int(game.s.seat)]
 # Leave room to receive the lot bought at the keep.
 owner.gold=int(game.s.income[2])
 owner.wood=int(game.s.income[3]*.5)
 var path:=out+"construction.v9"
 if not save_fixture(path,encode_snapshot(doc)) or not await load_fixture(path):return false
 check(game.s.gold==owner.gold and game.s.wood==owner.wood,"construction budget %d / %d"%[owner.gold,owner.wood])
 await frames(2)
 return true

func construction_menu()->void:
 game.Prefs.rules={"preset":"core:standard","options":{}}
 game.level=1
 action("new")
 await frames()
 game.hud.region_select(0)
 game.hud.choose_format(0)
 game.hud.queue_redraw()
 await frames()

func export_replay(id:String,suffix:String)->void:
 var ui=game.hud
 ui.toast=""
 await button(id)
 var prefix:=tr("回放已保存到 {0}").format([""])
 if not await wait_for(func():return settled() and ui.toast.begins_with(prefix),"replay write receipt"):return
 var path:String=ui.toast.trim_prefix(prefix)
 var file:=FileAccess.open(path,FileAccess.READ)
 check(path.ends_with(suffix) and file!=null and file.get_length()>0,"nonempty "+suffix+" at "+path)

func stand(pos:Vector2,zoom:float)->void:
 game.world.focus=pos
 game.world.zoom=zoom
 game.controls.aim()
 await frames(6)

func complete_site(site:Dictionary)->bool:
 if site.is_empty():return false
 game.set_speed(4)
 game.set_pause(false)
 var ready:=func():
  return game.s.sites.any(func(b):return b.id==site.id and b.progress>=1.)
 var ok:=await wait_for(ready,"finished site %d"%site.id)
 game.set_pause(true)
 await wait_for(settled,"paused after construction")
 return ok

# Every tour starts from the menu, whatever the one before it left open.
func home_menu()->void:
 if game.mode=="menu":return
 game.dialog=false
 game.menu()
 await frames(6)

# Waits until the chart shows the land the options ask for.
func charted()->bool:
 return await wait_for(game.hud.settled,"map preview ready")

func act(id:String,n:=6)->void:
 game.controls.action(id)
 await wait_for(settled,id)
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

static func press_at(p:Vector2,button:int,down:bool,shift:=false)->InputEventMouseButton:
 var e:=InputEventMouseButton.new()
 e.position=p
 e.button_index=button
 e.pressed=down
 e.shift_pressed=shift
 return e

func mouse(p:Vector2,button:int,down:bool)->void:
 game.controls.process(press_at(p,button,down))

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
 game._input(press_at(p,MOUSE_BUTTON_LEFT,down,shift))

func body(k:String,i:=0)->Vector2:
 var rows:PackedFloat32Array=game.sim.batch(Ids.unit(k))
 return Vector2(rows[i*16+3],rows[i*16+11])
