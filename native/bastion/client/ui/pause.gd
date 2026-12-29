# The pause menu, its questions and the save slots. All of them are sheets drawn over the battle or the launcher.
extends "res://ui/settings.gd"
@onready var ASK:={
 "exit":[tr("退出游戏？"),tr("未保存的进度将丢失"),tr("确认退出"),tr("存入快速存档并退出")],
 "restart":[tr("重新开始？"),tr("当前未保存的进度将丢失"),tr("确认重开"),""],
 "quit":[tr("返回主菜单？"),tr("当前未保存的进度将丢失"),tr("确认返回"),tr("存入快速存档并返回")]}

func finish_slide()->void:
 if sliding=="":return
 sliding=""
 Prefs.store()

func open_page(id:String)->void:
 sheet=id
 asking=""
 waiting=""
 finish_slide()
 key_note=""

func overlay()->void:
 if game.mode=="battle" and game.s.status!=0:
  end_page()
  return
 match sheet:
  "settings":settings_sheet()
  "saves":saves_sheet()
  "":pause_sheet()
  _:question(ASK[sheet])

# ---- End of a battle.
func end_page()->void:
 seat(0,0)
 draw_rect(Rect2(0,0,wide,tall),Color("#050402b0"))
 block_sheet()
 page()
 if not game.s.trial and not game.s.heavy:
  game.hud.scorecard()
  return
 frame(Rect2(590,234,420,400))
 tx(tr("战役胜利") if game.s.status==1 else tr("孤城失守"),800,288,34,TITLE,title,true)
 rule(630,330,340)
 jewel(800,330)
 tx(tr("共击杀 {0}    ·    阵亡 {1}").format([int(game.s.kills),int(game.s.deaths)]),800,392,18,INK,body,true)
 btn("retry",tr("再来一局"),Rect2(640,450,320,62),false,[],true)
 btn("exit",tr("返回主菜单"),Rect2(640,560,320,40))

# ---- Pause.
func match_line()->String:
 var wave_text:=tr("第 {0} 波").format([int(game.s.wave)]) if game.s.wave>0 else tr("备战中")
 var secs:=floori(game.s.step*.05)
 return " · ".join([game.place_name(),game.grade_name(),wave_text,"%d:%02d"%[floori(secs/60.),secs%60]])

func pause_sheet()->void:
 open_sheet(Vector2(433,409))
 spaced(tr("暂停"),30,46,33,3.3)
 tx(match_line(),30,81,12,DIM)
 btn("resume",tr("继 续"),Rect2(30,108,373,52),false,[],true)
 var recorded:bool=game.threaded
 plain_button("open_saves",tr("存档 / 读档"),Rect2(30,178,182.5,40))
 plain_button("open_settings",tr("设置"),Rect2(220.5,178,182.5,40))
 plain_button("replay",tr("保存回放"),Rect2(30,226,182.5,40),[tr("保存回放"),tr("把这一局的全部指令写入文档文件夹里的 Bastion3D")],recorded)
 plain_button("shot",tr("截图"),Rect2(220.5,226,182.5,40),[tr("截图"),tr("保存不含界面的战场画面到图片文件夹里的 Bastion3D")])
 draw_rect(Rect2(30,281,373,1),TRIM_DIM)
 plain_button("ask:restart",tr("重新开始"),Rect2(30,297,182.5,40))
 plain_button("ask:quit",tr("返回主菜单"),Rect2(220.5,297,182.5,40))
 plain_button("ask:exit",tr("退出游戏"),Rect2(30,345,373,40))

func question(words:Array)->void:
 var safe:bool=words[3]!="" and game.s.status==0
 open_sheet(Vector2(433,212. if safe else 164.))
 spaced(words[0],30,42,23,1.4)
 tx(words[1],30,73,12,DIM)
 plain_button("sheet_back",tr("取消"),Rect2(30,98,182.5,40))
 plain_button("sure:"+sheet,words[2],Rect2(220.5,98,182.5,40),[],true,DANGER)
 if safe:plain_button("safe:"+sheet,words[3],Rect2(30,146,373,40),[],not game.writing)

# ---- Save slots.
func slot_name(n:int)->String:
 return tr("存档位 {0}").format([int(n)]) if n>0 else tr("快速存档")

func date_of(t:int)->String:
 if t<=0:return tr("较早的存档")
 var d:=Time.get_datetime_dict_from_unix_time(t+Time.get_time_zone_from_system().bias*60)
 return "%d/%d/%d %02d:%02d:%02d"%[d.year,d.month,d.day,d.hour,d.minute,d.second]

func readable(head:Dictionary)->bool:
 var m=head.get("meta")
 if not m is Dictionary or not m.get("map") is String or not m.get("grade") is String:return false
 for k in ["wave","hero","time"]:
  if not Prefs.number(m.get(k)) or m[k]<0 or m[k]>9999999999:return false
 for k in ["camera","orbit"]:
  if not head.get(k) is Array or head[k].size()!=(3 if k=="camera" else 2):return false
  for v in head[k]:
   if not Prefs.number(v):return false
 var rules=head.get("rules")
 if not rules is Dictionary or not rules.get("preset") is String or not rules.get("options") is Dictionary:return false
 var opening=head.get("opening")
 return opening is Dictionary and (opening.is_empty() or
  (opening.get("id") is String and opening.get("start") is Dictionary))

# Keep damaged files visible for deletion but away from Continue and quick load.
func check_slots()->void:
 game.saved=false
 for i in game.slots.size():
  var head=game.slots[i]
  if head==null:continue
  if readable(head):game.saved=true
  elif not head.is_empty():game.slots[i]={}

func saves_sheet()->void:
 var inside:bool=game.mode=="battle"
 wide_sheet(tr("存档 / 读档") if inside else tr("存档管理"),tr("战役 · 快速存档与 6 个手动存档位"),tr("返回菜单") if inside else tr("返回主菜单"))
 var last:int=game.newest()
 for n in game.slots.size():saves_row(n,76+61.7*n,n==last,inside)

func saves_row(n:int,y:float,latest:bool,inside:bool)->void:
 var box:=Rect2(26.7,y,929.6,61.7)
 var head=game.slots[n]
 var mid:=y+30.
 if box.has_point(pointer):draw_rect(box,HOVER)
 draw_rect(Rect2(26.7,box.end.y-1,929.6,1),ROW_LINE)
 tx(slot_name(n),35,mid,14,INK if head!=null else DIM,title)
 if latest and not head.is_empty():
  var x:=35.+width_of(slot_name(n),14,title)+9
  rim(Rect2(x,mid-8.5,33,17),Color(GOLD,.5))
  tx(tr("最新"),x+16.5,mid,10,LIGHT,body,true)
 if head==null:tx(tr("空"),184,mid,12,FAINT)
 elif head.is_empty():tx(tr("存档无法读取"),184,mid,13,EMBER)
 else:
  var m:Dictionary=head.get("meta",{})
  var w:=int(m.get("wave",0))
  tx(tr("第 {0} 波").format([int(w)]) if w>0 else tr("备战中"),184,mid,13,INK,title)
  tx(fit("%s · %s · %s"%[tr(m.get("map",tr("未知地图"))),tr(m.get("grade","—")),tr("英雄 Lv{0}").format([
   int(m.hero)]) if m.get("hero",0)>0 else tr("尚无英雄")],
   250.,12),264,mid,12,DIM)
  tx(date_of(int(m.get("time",0))),530,mid,12,FAINT)
 var side:=Vector2(63,31)
 if asking.get_slice(":",1)==str(n) and asking.contains(":"):
  var over:=asking.begins_with("save")
  plain_button("do:"+asking,tr("确认覆盖") if over else tr("确认删除"),Rect2(Vector2(788,mid-15.5),Vector2(86,31)),[],
   not game.writing,DANGER)
  plain_button("dismiss_ask",tr("取消"),Rect2(Vector2(882,mid-15.5),side))
  return
 var none:=[tr("该存档位为空")]
 var usable:bool=head!=null and not head.is_empty()
 var load_hint:=tr("读取此存档并替换当前进度") if inside else tr("从此存档继续战役")
 if inside:plain_button("slot:save:%d"%n,tr("存档"),Rect2(Vector2(739,mid-15.5),side),
  [tr("存档"),tr("覆盖此槽位，会先确认") if head!=null else tr("把当前战局存入此槽位")],not game.writing)
 plain_button("slot:load:%d"%n,tr("读档"),Rect2(Vector2(811,mid-15.5),side),
  [tr("读档"),none[0] if head==null else load_hint if usable else tr("存档无法读取")],usable and not game.writing)
 plain_button("slot:drop:%d"%n,tr("删除"),Rect2(Vector2(882,mid-15.5),side),
  [tr("删除存档")]+(none if head==null else [tr("删除此槽位中的存档")]),head!=null and not game.writing)

func can_load(n:int)->bool:
 if n<0 or game.slots[n]==null or not readable(game.slots[n]):
  say(tr("存档无法读取"),"warn")
  return false
 game.hud.loading_as="load"
 game.hud.opened_at=0
 return true

func slot_act(act:String,n:int,sure:bool)->void:
 if game.writing:return
 match act:
  "load":
   if not can_load(n):return
   game.reading=n
   game.open_game("load")
  "save":
   if game.slots[n]!=null and not sure:asking="save:%d"%n
   else:
    asking=""
    game.save_game(n,check_slots)
  "drop":
   if not sure:asking="drop:%d"%n
   else:
    asking=""
    game.drop_slot(n)
    check_slots()

# ---- Files the player keeps.
func keep_path(place:OS.SystemDir,extension:String)->String:
 var dir:String=game.slot.get_base_dir() if game.qa else OS.get_system_dir(place).path_join("Bastion3D")
 DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dir))
 var d:=Time.get_datetime_dict_from_system()
 return ProjectSettings.globalize_path(dir).path_join("bastion3d-w%d-%04d%02d%02d-%02d%02d%02d.%s"%[game.s.wave,
  d.year,d.month,d.day,d.hour,d.minute,d.second,extension])

# The battlefield alone: the interface steps aside for one frame, and the file is written away from the picture.
func take_shot()->void:
 var path:=keep_path(OS.SYSTEM_DIR_PICTURES,"png")
 hide()
 await RenderingServer.frame_post_draw
 await RenderingServer.frame_post_draw
 var img:=get_viewport().get_texture().get_image()
 show()
 var done:=[false]
 var job:=WorkerThreadPool.add_task(func():done[0]=img.save_png(path)==OK)
 while not WorkerThreadPool.is_task_completed(job):await get_tree().process_frame
 WorkerThreadPool.wait_for_task_completion(job)
 say(tr("截图已保存") if done[0] else tr("截图失败"))

func leave(id:String)->void:
 match id:
  "restart":game.open_game("again")
  "quit":game.menu()
  "exit":game.shutdown(0)

func open_dialog(id:String)->void:
 if game.mode=="battle" and not game.dialog:
  game.controls.cancel()
  game.dialog=true
 if id=="open_saves":
  game.scan_slots()
  check_slots()
 open_page(id.trim_prefix("open_"))

# ---- Presses, keys and the mouse. Each answers whether it was meant for a sheet.
func menu_act(id:String)->bool:
 match id:
  "load":return not can_load(game.newest() if game.mode=="menu" and game.saved else 0)
  "open_settings","open_saves":
   open_dialog(id)
   return true
  "page_rules","page_legacy","page_archive","page_guide","page_reels":
   if game.mode!="menu":return false
   open_page("")
   game.choosing=false
   game.apocalypse=false
   game.hud.sheet_open=false
   game.hud.page_open=id.trim_prefix("page_")
   return true
  "sheet_back":
   open_page("")
   return true
  "dismiss_ask":
   asking=""
   return true
  "replay":
   game.write_record(keep_path(OS.SYSTEM_DIR_DOCUMENTS,"b3r"))
   return true
  "shot":
   take_shot()
   return true
 if id.begins_with("slot:") or id.begins_with("do:"):
  var part:=id.split(":")
  slot_act(part[1],int(part[2]),part[0]=="do")
  return true
 if id.begins_with("ask:"):
  open_page(id.substr(4))
  return true
 if id.begins_with("sure:"):
  leave(id.substr(5))
  return true
 if id.begins_with("safe:"):
  var after:=id.substr(5)
  if not game.save_game(0,func():leave(after)):say(tr("现在无法存档"))
  return true
 if id in ["new","siege","choose","back"]:
  game.hud.page_open=""
  if game.saved:check_slots()
  return false
 return settings_act(id)

func menu_key(e:InputEventKey)->bool:
 if waiting!="":
  rebind(Prefs.code_of(e))
  queue_redraw()
  return true
 var battle:bool=game.mode=="battle"
 if e.keycode==KEY_F11 or (sheet=="" and (not battle or not game.dialog)):return false
 if e.keycode==KEY_ESCAPE:
  if asking!="":asking=""
  elif sheet!="":open_page("")
  elif game.s.status==0:game.controls.action("resume")
  elif game.hud.replacing>=0:game.hud.replacing=-1
  elif game.hud.deposit>=0:game.hud.deposit=-1
  elif not game.hud.ledger_failure:game.controls.action("exit")
  queue_redraw()
 return true

func menu_mouse(e:InputEventMouse)->bool:
 if sliding!="":
  if e is InputEventMouseMotion:slide(e.position)
  elif e is InputEventMouseButton and not e.pressed and e.button_index==MOUSE_BUTTON_LEFT:
   finish_slide()
   queue_redraw()
  return true
 if asking=="reset" and e is InputEventMouseMotion and hit(e.position)!="page_reset":
  asking=""
  queue_redraw()
 return false
