# Exercise the same mouse and keyboard paths available in an ordinary drill.
extends "res://city/qa.gd"

func run(host,path:String)->void:
 game=host
 out=path+"/"
 await frames(4)
 action("choose")
 await frames()
 action("drill"+str(Ids.unit("ranger")))
 if not await battle():
  check(false,"open hero drill")
  game.shutdown(1)
  return
 await frames(6)
 var w=game.world
 check(game.s.shop and game.s.sites.size()==2,"practice shop in reach")
 var shop:Dictionary=game.s.sites[1]
 click(w.pixel(Vector2(shop.x,shop.z)))
 await frames()
 check(game.hud.tab==4,"shop counter")
 await shot("native-store")
 await belt(w)
 var save:String=game.sim.snapshot()
 hotkey(KEY_KP_9)
 await play(4)
 check(game.s.belt[2]==null and game.s.leader.z<9.,"recall")
 await shot("native-return")
 check(game.restore_game() and save==game.sim.snapshot(),"restore belt")
 game.enter()
 await frames()
 await studies()
 await faces()
 print("INVENTORY QA failures=",failed)
 game.shutdown(0 if not failed else 1)

func belt(w)->void:
 var gold:float=game.s.gold
 for i in [0,0,1,2]:
  action("buy"+str(i))
  gold-=w.rules.stores.items[i].gold
  await frames()
 check(game.s.belt[0]!=null and game.s.belt[0].count==2 and game.s.gold==gold,"purchases")
 hotkey(KEY_F9)
 await frames()
 await shot("native-belt")
 game.controls.slot_click(12,true)
 await frames()
 check(game.s.belt[0].count==1 and game.s.gold==gold+20,"sell one")
 game.controls.move_item(12,13)
 await frames()
 check(game.s.belt[0].item==1 and game.s.belt[1].item==0,"swap belt")
 action("slot13")
 await frames()
 check(game.s.belt[1]!=null and game.s.item_cd[0]==0,"full health")
 hotkey(KEY_KP_7)
 await frames()
 check(game.s.haste>game.s.step and game.s.belt[0]==null,"bloodlust")
 check(game.save_game(),"save items")

# The gear itself is walked by `ui only=hero`; this file keeps the belt, one study and the living portraits.
func studies()->void:
 hotkey(KEY_F3)
 await frames()
 action("city-tab")
 await frames()
 action("study_go")
 await frames(4)
 check(game.s.tech.jobs.size()==1,"study begins")
 await play(60)
 await shot("native-study")
 action("abandon")
 await frames(4)
 check(game.s.tech.jobs.is_empty(),"study called off")
 hotkey(KEY_ESCAPE)
 await frames()

func faces()->void:
 if headless():
  print("SKIP headless portrait sheet")
  return
 var studio=game.hud.studio
 check(studio!=null,"portrait studio")
 if studio==null:return
 var sheet:=Image.create(288*8,288*6,false,Image.FORMAT_RGBA8)
 var n:=0
 var missing:=[]
 for k in game.world.rules.units.size():
  if not studio.show_body(game.world,k):
   missing.append(game.world.rules.units[k].key)
   continue
  studio.set_process(false)
  for ink in studio.inks:ink.set_shader_parameter("pose",float(studio.idle[0]))
  studio.view.render_target_update_mode=SubViewport.UPDATE_ONCE
  await frames(3)
  var picture:Image=studio.picture().get_image()
  picture.convert(Image.FORMAT_RGBA8)
  if n<48:sheet.blit_rect(picture,Rect2i(0,0,288,288),Vector2i(n%8*288,n/8*288))
  n+=1
 studio.set_process(true)
 print("FACES ",n," without a body here: ",missing)
 sheet.convert(Image.FORMAT_RGB8)
 check(n>0 and sheet.save_jpg(out+"native-faces.jpg",.92)==OK,"portrait sheet")
