# Real clicks on the campaign HUD. Never use the player's save slot.
extends "res://tactics/qa.gd"

func picture(key:String)->void:
 game.hud.pointer=Vector2(-100,-100)
 game.hud.expire=0
 game.hud.queue_redraw()
 await frames(5)
 var image:=get_viewport().get_texture().get_image()
 check(image.save_jpg(out+key+".jpg",.97)==OK,key+" "+str(image.get_size()))

func button(key:String)->void:
 action(key)
 await frames(6)

func run(host,path:String)->void:
 game=host
 out=path+"/"
 game.Prefs.put("gfx","ultra")
 await frames()
 if not await enter(0,true):
  game.shutdown(1)
  return
 game.paused=true
 await frames()
 check(get_viewport().size==Vector2i(3840,2160) and game.Prefs.now.gfx=="ultra","4K ultra")
 var start:=Vector2(game.s.home[0],game.s.home[1])
 await centre(start+Vector2(2.,2.),32.)
 await button("deputy")
 await button("aide2")
 await button("pref_style_1")
 await button("pref_delay_3")
 await button("pref_keep_1")
 await button("pref_reserve_2")
 await button("duty3")
 var a:Dictionary=game.s.aide
 check(a.level==2 and a.pilot and a.style=="turtle","independent pilot and style")
 check(a.keep==1 and a.reserve==200 and a.delay==30,"policy edits")
 await button("plan_suggest")
 check(game.s.aide.reviewing and not game.s.aide.plans.is_empty(),"review before construction")
 await picture("deputy-review")
 await blueprint_review()
 await overrides()
 await train_medic(start)
 print("DEPUTY failures=",failed)
 game.shutdown(0 if not failed else 1)

func blueprint_review()->void:
 if not game.s.aide.plans.is_empty():
  var total:int=game.s.aide.plans.size()
  var end:Dictionary=game.s.aide.plans.back()
  await button("plan_edit")
  check(game.hud.drafting,"blueprint mode")
  var p:Vector2=game.world.pixel(Vector2(end.p[0],end.p[1]))
  check(game.world.ground(p).distance_to(Vector2(end.p[0],end.p[1]))<.1,"pick raised ground")
  click(p,MOUSE_BUTTON_RIGHT)
  await frames(5)
  check(game.s.aide.plans.size()==total-1,"erase single segment")
  await button("sort2")
  await button("build"+str(Ids.site("wall")))
  click(p)
  await frames(5)
  check(game.s.aide.plans.size()==total,"add back the segment")
  if total>1:
   var previous:Dictionary=game.s.aide.plans[total-2]
   var q:Vector2=game.world.pixel(Vector2(previous.p[0],previous.p[1]))
   click(p,MOUSE_BUTTON_RIGHT)
   await frames(5)
   click(q,MOUSE_BUTTON_RIGHT)
   await frames(5)
   check(game.s.aide.plans.size()==total-2,"erase a span for drag")
   select_area(q,p)
   await frames(5)
   check(game.s.aide.plans.size()==total,"restore the whole wall span by dragging")
  await picture("deputy-plans")
  await button("plan_adopt")
  check(not game.s.aide.reviewing,"accept blueprint")
  await button("plan_end")
  await button("deputy")

func overrides()->void:
 await button("aide4")
 await button("deputy")
 game.order({"op":"all"})
 await frames(5)
 check(game.s.aide.units.size()>1,"eligible soldiers")
 await button("hand_take")
 check(game.s.aide.manual==game.s.aide.units.size(),"take command of selection")
 await picture("deputy-control")
 await button("hand_give")
 check(game.s.aide.held.is_empty(),"return soldiers")
 var keep:Array=game.s.sites.filter(func(b):return b.own and int(b.k)==Ids.site("cc"))
 game.order({"op":"pick","id":int(keep[0].id)})
 await frames(5)
 key_event(KEY_J)
 await frames(5)
 check(game.s.aide.manual==1,"take the selected building")
 await picture("deputy-site")
 await button("deputy")
 await button("hand_all")
 await button("aide0")
 check(game.s.aide.pilot and game.s.aide.held.is_empty(),"pilot restored on leaving L4")
 await button("duty3")
 await button("deputy")

func build_near(home:Vector2,key:String)->int:
 var k:int=Ids.site(key)
 var size:Vector2=game.hud.dims(game.world.rules.buildings[k],false)*.5
 for j in 90:
  var q:Vector2=(home+Vector2.from_angle(j*.7)*(5.+j*.1)-size).round()+size
  if game.sim.check_site(k,q.x,q.y,false)!="":continue
  game.order({"op":"build","k":k,"p":[q.x,q.y]})
  await frames(8)
  for b in game.s.sites:
   if b.own and b.k==k:return int(b.id)
 check(false,"no room for "+key)
 return 0

func play_steps(n:int)->void:
 if not game.threaded:
  await play(n)
  return
 var end:=int(game.s.step)+n
 game.set_speed(4)
 game.set_pause(false)
 var from:=Time.get_ticks_msec()
 while game.s.step<end and Time.get_ticks_msec()-from<15000:await frames(1)
 game.set_pause(true)
 await frames(8)
 check(game.s.step>=end,"worker completed "+str(n)+" steps")

func train_medic(start:Vector2)->void:
 var b:=await build_near(start,"barracks")
 var a:=await build_near(start,"altar")
 if not b or not a:return
 await play_steps(340)
 game.order({"op":"pick","id":b})
 await frames(8)
 var k:int=Ids.unit("priest")
 await button("train"+str(k))
 check(not game.selected().queue.is_empty(),"cleric recruited through the barracks")
 await play_steps(230)
 game.order({"op":"all"})
 game.order({"op":"filter","k":k})
 await frames(8)
 check(game.s.aide.medics.size()==1 and game.s.aide.healing,"automatic healing defaults on")
 await button("hand_heal")
 check(not game.s.aide.healing,"disable healing")
 await picture("deputy-heal")
 await button("hand_heal")
 check(game.s.aide.healing,"resume healing")
