# The map picker and battle controls are the player's. Only the fire conditions use a private save.
extends "res://qa/deputy.gd"

func pointer(p:Vector2)->void:
 var e:=InputEventMouseMotion.new()
 e.position=p
 game._input(e)
 game.hud.pointer=p
 game.controls.hush=0
 game.controls.looked=Vector2(-10.,-10.)
 game.controls.watch()
 game.hud.queue_redraw()
 await frames(10)

func hover(b:Dictionary,key:String)->void:
 var p:Vector2=game.world.pixel(Vector2(b.x,b.z),1.)
 await pointer(p)
 var hit:Dictionary=game.controls.under
 check(hit.get("id",-1)==b.id,"hover "+key)
 await capture_tip(key)

func capture_tip(key:String)->void:
 game.hud.expire=0
 game.hud.queue_redraw()
 await frames(5)
 var image:=get_viewport().get_texture().get_image()
 check(image.save_jpg(out+key+".jpg",.97)==OK,key+" "+str(image.get_size()))

func schools()->Array:
 return game.s.sites.filter(func(b):return b.own and int(b.k)==Ids.site("barracks"))

func fires(home:Vector2)->void:
 var fixture:Dictionary=JSON.parse_string(game.sim.snapshot())
 var lots:Array=schools()
 var lit:Dictionary=lots[1]
 for b in fixture.state.sites:
  if lots.any(func(row):return row.id==b.id):
   b.hp*=.65
   if b.id!=lit.id:b.heat=game.world.rules.build.igniteHeat*.62
 var cell:=int(floor(lit.x)+256)+512*int(floor(lit.z)+256)
 fixture.state.land.flame[str(cell)]={"tree":false,"safe":false,"fuel":5}
 var exp:=RegEx.new()
 exp.compile("\\.0(?=[,}\\]])")
 var accepted:bool=game.sim.restore(exp.sub(JSON.stringify(fixture,"",false,true),"",true))
 check(accepted,"restore fire and heat")
 if not accepted:return
 game.enter()
 await frames()
 await centre(home+Vector2(1,2),23.)
 lots=schools()
 check(lots[0].heat>.6 and lots[1].burnLeft>0,"fire forecast")
 await hover(lots[0],"heat")
 await hover(lots[1],"burning")
 game.order({"op":"pick","id":int(lots[0].id)})
 game.order({"op":"pick","id":int(lots[1].id),"add":true})
 await frames(5)
 check(game.s.console.selectedBill[0]==2,"joint repair quote")
 await button("repair")
 check(schools().any(func(b):return b.repair),"joint repair")

func landmark()->void:
 var ui=game.hud
 var models=game.world.field.monuments
 var domain:Dictionary=ui.realm_rows()[0]
 var i:int=domain.sites[0]
 var d:Dictionary=models.rows[i]
 await centre(Vector2(d.x,d.z),26.)
 var cam:Camera3D=game.world.cam
 var top:=cam.unproject_position(models.masts[i][0].position)
 var bottom:=cam.unproject_position(models.figures[i].position)
 await pointer((top+bottom)*.5)
 check(models.pick(ui.pointer)==i and not ui.tip.is_empty(),"hover known landmark")
 var lines:Array=ui.domain_lines(i)
 check(lines.size()==2 and "还差" in lines[1],"territory objectives")
 print("DOMAIN ",lines)
 await capture_tip("territory")

func grid_click(id:String,shift:=false,ctrl:=false)->void:
 for pair in game.hud.buttons:
  if pair[1]!=id:continue
  var e:=InputEventMouseButton.new()
  e.position=pair[0].get_center()
  e.button_index=MOUSE_BUTTON_LEFT
  e.shift_pressed=shift
  e.ctrl_pressed=ctrl
  e.pressed=true
  game._input(e)
  e.pressed=false
  game._input(e)
  await frames(7)
  return
 check(false,"absent "+id)

func formation()->void:
 game.order({"op":"all"})
 await frames(5)
 var soldiers=game.sim.batch(-6)
 var target:=0
 var point:=Vector2.ZERO
 for j in range(0,soldiers.size(),4):
  var id:=int(soldiers[j])
  var at:Vector2=game.sim.whereabouts(int(id))
  var p:Vector2=game.world.pixel(at,.8)
  if game.controls.actor_at(p)==int(id):
   target=int(id)
   point=p
   break
 check(target>0,"visible friendly unit")
 var lots:=schools()
 for i in lots.size():
  var b:Dictionary=lots[i]
  var p:Vector2=game.world.pixel(Vector2(b.x,b.z),1.)
  press(p,MOUSE_BUTTON_LEFT,i>0)
  await frames(6)
 check(game.controls.alike().size()==2,"shift select two barracks")
 if target<=0 or game.controls.alike().size()!=2:return
 press(point,MOUSE_BUTTON_RIGHT)
 await frames(7)
 check(schools().all(func(b):return b.follow==target),"two rally flags follow the same soldier")
 var key:="train"+str(Ids.unit("ranger-unit"))
 await button(key)
 check(schools().all(func(b):return b.queue.size()==1),"one click trains two")
 await picture("formation")
 key_event(KEY_BACKSPACE)
 await frames(6)
 check(schools().size()==2 and schools().all(func(b):return b.queue.is_empty()),"backspace refunds both")
 await hover(schools()[0],"follow")
 var b:Dictionary=schools()[0]
 var keep:Dictionary=game.s.sites.filter(func(s):return s.own and s.k==Ids.site("cc"))[0]
 game.order({"op":"pick","id":int(keep.id),"add":true})
 await frames(7)
 await grid_click("ward_tab_%d"%b.id)
 check(game.s.console.workshops.total==3 and game.s.selected==b.id,"focus preserves mixed selection")
 await picture("subgroup")
 await grid_click("ward_one_%d"%b.id,false,true)
 check(game.s.console.workshops.total==2,"control click filters the kind")
 await grid_click("ward_one_%d"%lots[1].id,true)
 check(game.s.selected==b.id and game.s.console.workshops.total==1,"shift click drops just one")
 game.order({"op":"pick","id":int(lots[1].id),"add":true})
 await frames(7)
 await grid_click("ward_one_%d"%b.id)
 check(game.controls.alike().size()==1,"ordinary click keeps one")
 await picture("follow-card")

func run(host,path:String)->void:
 game=host
 out=path+"/"
 game.Prefs.put("gfx","ultra")
 await frames()
 if not await enter(0,false):
  game.shutdown(1)
  return
 if game.threaded:game.set_pause(true)
 else:game.paused=true
 await frames(7)
 check(get_viewport().size==Vector2i(3840,2160) and game.Prefs.now.gfx=="ultra","4K ultra")
 var home:=Vector2(game.s.home[0],game.s.home[1])
 await centre(home+Vector2(1,2),27.)
 await build_near(home,"barracks")
 await build_near(home,"barracks")
 check(schools().size()==2,"two foundations")
 if schools().size()==2:
  var start:=int(game.s.step)
  await play_steps(87)
  check(game.s.step>=start+87 and schools()[0].progress>0 and schools()[0].buildLeft>0,"remaining seconds")
  await hover(schools()[0],"construction")
  await play_steps(221)
  check(schools().all(func(b):return b.progress>=1.),"two finished barracks")
  await formation()
  if not game.threaded:await fires(home)
 await landmark()
 print("SHOPS failures=",failed)
 game.shutdown(0 if not failed else 1)
