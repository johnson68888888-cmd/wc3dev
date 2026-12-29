# First HUD draw of each page in the live UI tour. Frame intervals include the world and display pacing too.
extends RefCounted

var host
var ui
var first:={}
var previous:=0
var pending:=false
var probe:=""

func watch(game)->void:
 if "timings" not in OS.get_cmdline_user_args():return
 host=game
 ui=game.hud
 previous=Time.get_ticks_usec()
 ui.draw.connect(mark)
 var headless:=DisplayServer.get_name()=="headless"
 print("PAGES headless=",headless," window=",host.get_window().size," graphics=",game.Prefs.now.gfx)
 var boundary:Signal=host.get_tree().process_frame if headless else RenderingServer.frame_post_draw
 boundary.connect(sample)
 ui.tree_exiting.connect(boundary.disconnect.bind(sample),CONNECT_ONE_SHOT)

func mark()->void:
 pending=true

func sample()->void:
 var now:=Time.get_ticks_usec()
 var interval:=now-previous
 previous=now
 if not pending:return
 pending=false
 record(page(),interval)
 if probe!="":
  print("PROBE ",probe," hud_us=",ui.draw_us," interval_us=",interval)
  probe=""
 if ui.tip.size()>2:record("rich-tip",interval)
 elif ui.tip.size()==2 and not ui.tip[1].is_empty():record("tooltip",interval)
 if host.mode!="battle" or host.viewing() or host.s.status!=0:return
 if host.s.orders.inspect!=null:record("enemy",interval)
 if ui.grab>=0 and ui.lifted:record("drag-item",interval)

func record(key:String,interval:int)->void:
 if first.has(key):return
 first[key]=true
 print("PAGE ",key," hud_us=",ui.draw_us," interval_us=",interval)

func page()->String:
 if host.mode=="loading":return "loading/"+ui.loading_as
 if host.mode=="battle" and host.s.status!=0:return "result/"+str(int(host.s.status))
 if ui.sheet=="settings":
  if ui.asking=="reset":return "settings/reset"
  if ui.waiting!="":return "settings/rebind"
  return "settings/"+ui.settings_tab
 if ui.sheet!="":return ui.sheet+("/"+ui.asking if ui.asking!="" else "")
 if host.mode=="menu":return launcher()
 if host.dialog:return "pause"
 if host.viewing():return "cinema"
 if ui.academy:return "research/city" if ui.study_city else "research/army"
 if ui.deputy_open:return "deputy"
 if ui.chronicle_open:return "messages/"+str(ui.chronicle_page)
 if ui.tier_open>=0:return "talents"
 if ui.menu_open!="":return "choice/"+ui.menu_open
 if ui.forge=="promote" and ui.route<0:return "forge/offer"
 if ui.forge!="":return "forge/"+ui.forge
 if ui.drawer!="":return "drawer/"+ui.drawer
 if not host.s.items.offers.is_empty():return "legend"
 if not ui.herald.is_empty():return "wave"
 if host.s.company.multiple:
  if not ui.company_open:return "company/closed"
  if ui.marking:return "company/mark"
  return "company/rivals" if host.s.company.allies.size()==1 else "company/allies"
 if host.s.war.mode>0:return "siege"
 if ui.placing>=0:return "placement"
 if ui.intent!="":return "aim"
 if ui.drag:return "box"
 if ui.build_shown():return "build/"+ui.build_tab
 if not ui.site.is_empty():return "building/"+ui.rules.buildings[ui.site.k].key
 if host.s.count>1:return "group"
 if ui.picked_hero():return "hero/"+str(int(host.s.hero))
 return "unit"

func launcher()->String:
 if ui.page_open=="archive":return "archive/"+ui.book
 if ui.page_open!="":return ui.page_open
 if host.choosing:return "heroes"
 if host.apocalypse:return "drills"
 if not ui.sheet_open:return "title"
 if ui.editing>=0:return "town/"+ui.FIELDS[ui.editing]
 if ui.lords_page:return "lobby/"+str(ui.active_format())
 if ui.typing:return "seed"
 return "custom" if ui.front<0 else "map"

func towns(driver)->void:
 for i in [1,2,3]:await driver.button("format%d"%i)
 for i in ui.FIELDS.size():
  await driver.button("edit1%d"%i)
  await driver.button("dismiss")
 await driver.button("format0")

func panels(driver)->void:
 # As in the layout checks, unlock all tabs in the view only.
 var old:Dictionary=host.s.contracts
 host.s.contracts=old.merged({"forge":true,"court":true},true)
 var tab:String=ui.build_tab
 for key in ui.tabs():
  ui.build_tab=key
  ui.queue_redraw()
  await driver.frames(2)
 ui.build_tab=tab
 host.s.contracts=old
 await driver.button("academy")
 await driver.button("city-tab")
 driver.hotkey(KEY_ESCAPE)
 await driver.frames(2)
 for id in ["messages","chronicle1","messages"]:
  await driver.button(id)
 await driver.wait_for(func():return ui.pictures.active.is_empty(),"HUD uploads")
 driver.check(ui.photos.has("studies") and ui.photos.has("portraits-buildings"),"research and build art")

func recording(driver)->void:
 await driver.button("page_reels")
 var i:int=ui.reels.find_custom(func(row):return row.path.ends_with(".b3r"))
 driver.check(i>=0,"private recording")
 if i<0:return
 await driver.button("reel_open:"+str(i))
 if not await driver.wait_for(host.viewing,"show playback"):return
 await driver.frames(3)
 driver.hotkey(KEY_ESCAPE)
 await driver.frames(3)
 driver.check(host.mode=="menu","left playback")

func companies(driver)->void:
 for preset in ["format1","format2"]:
  await driver.button("new")
  await driver.button(preset)
  await driver.button("found")
  if not await driver.entered():return
  driver.check(host.s.company.multiple,"team panel")
  if not ui.company_open:await driver.button("company")
  if preset=="format1":
   await driver.button("point_call")
   driver.check(ui.marking,"team marker")
   host.controls.cancel()
   await driver.button("company")
   await driver.button("company")
  await driver.home_menu()
