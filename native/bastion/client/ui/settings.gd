# Draw preference pages and handle key bindings, resets and backups.
extends "res://ui/shortcuts.gd"
# ---- Pages.
func gfx_page()->void:
 group("显示")
 pick_row("gfx","画质","极致：全部效果，原生分辨率。自动：帧率不足时逐级降低分辨率、阴影与植被细节，恢复后再升回去。其他档位固定不变。",["自动","极致","高","中","低"])
 check_row("full","全屏","",game.get_window().mode in [Window.MODE_FULLSCREEN,Window.MODE_EXCLUSIVE_FULLSCREEN])
 pick_row("palette","色盲配色","改变小地图敌我点、战场血条和物品品质的颜色，立即生效",["关闭","红绿色盲","蓝黄色盲"])
 pen+=21.7
 group("特效")
 pick_row("weather","雨雪密度","",["关","少","中","多"])
 pref_row("shake","镜头震动","重击、建筑倒塌与大招时触发")
 pref_row("gearGlow","装备光效","强化武器、铠甲与头盔的光效")

func ui_page()->void:
 group("通用")
 pick_row("uiScale","界面缩放","放不下的部分会自动缩到窗口以内",["80%","100%","125%","150%"])
 pen+=21.7
 group("战场显示")
 pick_row("hpBars","血条","",["受伤才显示","总是显示","只显示英雄"])
 pick_row("lootMin","掉落显示","低于所选品质的掉落完全隐藏：光柱、宝石和名字都不显示，也点不到；按住 Alt 临时全部显示",["全部","绿+","蓝+","紫+","橙"])
 pref_row("dmgText","普通伤害数字","战场显示白字伤害与闪避飘字")
 pref_row("critText","暴击伤害数字","高亮放大显示红色暴击数字")

func sound_page()->void:
 group("音量")
 check_row("sound","声音","",Prefs.of("sound"))
 range_row("volMaster","总音量","调节全部游戏音量",0.,1.,100.)
 range_row("volFx","音效","射击、技能、建造与警报音效",0.,1.,100.)
 range_row("volAmbient","环境","风声、鸟鸣、虫鸣与雨雪环境声",0.,1.,100.)
 range_row("volMusic","音乐","背景音乐音量",0.,1.,100.)

func control_page()->void:
 group("镜头")
 pick_row("camSpeed","镜头速度","影响按键、屏幕边缘平移和滚轮缩放速度",PACE)
 range_row("camMax","镜头最大高度","",Prefs.CAM_LOW,Prefs.CAM_HIGH)
 range_row("camDefault","镜头默认高度","",Prefs.CAM_LOW,Prefs.of("camMax"))
 pen+=21.7
 group("鼠标")
 pick_row("mouseSens","鼠标灵敏度","调节 Ctrl 加中键拖动时旋转和俯仰镜头的速度",PACE)
 pref_row("lockMouse","鼠标锁定在窗口内","战斗中光标不会离开窗口，适合屏幕边缘平移；打开菜单时放开")

func game_page()->void:
 group("战局")
 pref_row("pauseOnBlur","切走窗口自动暂停","离开窗口时自动冻结战局进度")
 pick_row("salvage","拾取即分解","手动或自动拾取时，分解所选品质及以下的装备。保护锁定、铭刻中和特殊装备。与行囊里的自动分解同步，新开局沿用",["关闭","白装","绿及以下","蓝及以下"])
 pen+=21.7
 group("数据")
 var y:=row("backup","设置与档案备份","","",false)
 plain_button("backup_in","导入备份",Rect2(865,y-15,80,30),["导入备份"]+lines_of("读取 JSON 备份并覆盖当前的设置与档案"))
 plain_button("backup_out","导出备份",Rect2(781.7,y-15,80,30),["导出备份"]+lines_of("含全部设置、按键、世界规则、图鉴与成就"))

func rule_row(r:Array,box:Rect2)->void:
 tx(r[0],box.position.x+8,box.get_center().y,12)
 tx(fit(r[1],box.size.x-104,11),box.position.x+93,box.get_center().y,11,DIM)
 note("tip:rule",box,[r[0]]+lines_of(r[2]))

func n_of(v:float)->String:
 return measure(snappedf(v,.01))

# Every figure is read from the rule tables, so the page cannot fall behind them.
func rules_help()->void:
 var c:Dictionary=game.catalog
 var night:Dictionary=c.climate.night
 var sky:Array=c.climateMap.weather
 var elite:Dictionary=c.climate.elites
 var spit:Dictionary=c.climate.spit
 var well_of:Dictionary=c.climate.well
 var high:Dictionary=c.climateMap.height
 var refine:Dictionary=c.studies.refine
 var m:Dictionary=c.ministry
 var percent:=func(v:float)->String:return "%d%%"%roundi(v*100.)
 var sizes:Dictionary=c.storage
 info_grid([
  ["昼夜与天气",[["夜晚","尸速×%s · 伤×%s · 视野×%s"%[n_of(night.spd),n_of(night.dmg),n_of(night.sight)],
    "每波前 %s 秒入夜，开波后 %s 秒天亮；夜里僵尸移速 ×%s、伤害 ×%s，我方视野 ×%s"%[n_of(night.dusk),n_of(night.len),n_of(night.spd),
     n_of(night.dmg),n_of(night.sight)]],
   ["寒夜","雪夜尸速×%s · 我方免减速"%n_of(c.climateMap.cold),"雪地或下雪的夜里未燃烧僵尸移速 ×%s，我方士兵与英雄不受寒冷减速"%n_of(c.climateMap.cold)],
   ["天气·火势","雨×%s · 雪×%s 蔓延"%[n_of(sky[1].fireSpread),n_of(sky[2].fireSpread)],
    "蔓延概率 雨 ×%s、雪 ×%s；树木燃烧时间 雨 ×%s、雪 ×%s"%[n_of(sky[1].fireSpread),n_of(sky[2].fireSpread),n_of(sky[1].fireBurn),
    n_of(sky[2].fireBurn)]],
   ["天气·行动","雨尸×%s · 雪尸×%s · 我方全速"%[n_of(sky[1].zSpd),n_of(sky[2].zSpd)],"僵尸移速 雨 ×%s、雪 ×%s；士兵移速不变"%[n_of(sky[1].zSpd),
    n_of(sky[2].zSpd)]],
   ["雾","双方视野×%s"%n_of(sky[3].sight),"雾天我方视野 ×%s，僵尸察觉士兵的距离 ×%s"%[n_of(sky[3].sight),n_of(sky[3].zSee)]]]],
  ["地形与火情",[["高地","高打低伤 +%s · 低打高伤 −%s"%[percent.call(high.bonus),percent.call(high.penalty)],
   "高低相差 %s 米以上时，居高临下伤害 +%s，仰攻伤害 −%s"%[n_of(high.diff),percent.call(high.bonus),percent.call(high.penalty)]],
   ["火势","烧毁森林 · 引燃木质建筑","树木和可燃建筑会引燃附近的树，雨雪会减慢蔓延。石墙不会燃烧"],
   ["水井","%sm 减火势并给建筑降温"%n_of(well_of.r),"建好的水井让 %s 米内燃烧的树和地面更快熄灭，并给范围内的可燃建筑降温"%n_of(well_of.r)]]],
  ["士兵与后勤",[["随军治疗","每 %s 秒回 %s · 英雄减半"%[n_of(m.interval),n_of(m.amount)],
   "战地牧师每 %s 秒治疗 %s 米内的友军 %s 点生命，英雄为 %s 点"%[n_of(m.interval),n_of(m.radius),n_of(m.amount),
   n_of(m.amount*m.heroFactor)]],
   ["仓储上限","金 %d · 木 %d 起"%[sizes.gold[0],sizes.wood[0]],"每座物资仓库使金币上限 +%d、木材上限 +%d，达到上限后不再增加"%[sizes.gold[1],
    sizes.wood[1]]],
   ["科技升级","兵营攻防 · 指挥中心城防（各 %d 级）"%c.studies.max,
    "在兵营升级精钢武器与精炼重甲，在指挥中心升级石工城防（各 %d 级）。满级后可以一直精研，每级 %s 秒，价格逐级上涨，加成逐级减少"%[c.studies.max,n_of(refine.seconds)]],
   ["护甲","每点减伤递减 · %s 点后减半"%n_of(c.soft.at),"护甲越高，每点减去的伤害越少；超过 %s 点的部分只算 %s"%[n_of(c.soft.at),
    percent.call(c.soft.rate)]]]],
  ["尸潮与攻防",[["噪音","射击惊醒 %sm 内的尸群"%n_of(c.zombie.noiseR),
   "休眠的僵尸听见 %s 米内的射击会醒来，重武器传得更远。研究消音弦可以缩小半径"%n_of(c.zombie.noiseR)],
   ["精英来袭","第 %d 波起 · 每 %d 波一头巨尸"%[elite.from,elite.champEvery],
    "第 %d 波起夜里有精英疾尸混在尸潮中，数量随波次和难度增加；每逢 %d 的倍数波还有一头腐化巨尸"%[elite.from,elite.champEvery]],
   ["腐液喷吐者","第 %d 波起 · 约占 %s"%[spit.from,percent.call(spit.share)],"第 %d 波起占尸潮的 %s，最多 %d 只，在远处喷吐腐液"%[spit.from,
    percent.call(spit.share),spit.max]],
   ["尸王","最终波降临","最后一波尸王带队总攻，击退它就能守住孤城"]]]],rule_row)

func changed_on(tab_id:String)->int:
 if tab_id=="keys":return Prefs.keys.size()
 return PAGES.get(tab_id,[]).filter(func(id):return Prefs.of(id)!=Prefs.DEFAULTS[id]).size()

func settings_sheet()->void:
 wide_sheet("设置","","返回主菜单" if game.mode=="menu" else "返回菜单")
 tracks.clear()
 draw_rect(Rect2(185.6,75,1,511),TRIM_DIM)
 for i in TABS.size():
  var y:=79.+38.3*i if i<6 else 512.+38.3*(i-6)
  var on:bool=settings_tab==TABS[i][0]
  var box:=Rect2(30.2 if on else 26.7,y,142,33.4)
  note("page:"+TABS[i][0],box)
  var hot:=box.has_point(pointer)
  if on:
   draw_rect(box.grow(3.),Color(.91,.66,.353,.05))
   draw_rect(box,WELL)
   grad(box,Color(.91,.66,.353,.17),Color(.91,.66,.353,.04))
   rim(box,GOLD)
   draw_rect(Rect2(box.position,Vector2(2.5,box.size.y)),GOLD)
  else:plate(box,hot)
  tx(TABS[i][1],box.position.x+13.5,box.get_center().y,13,LIGHT if on else (INK if hot else Color("#aca28f")))
 pen=75.
 match settings_tab:
  "gfx":gfx_page()
  "ui":ui_page()
  "sound":sound_page()
  "control":control_page()
  "keys":keys_page()
  "game":game_page()
  "help":help_page()
  _:rules_help()
 if not PAGES.has(settings_tab):return
 var n:=changed_on(settings_tab)
 var words:="本页均为默认" if n==0 else ("确认恢复 %d 项"%n if asking=="reset" else "恢复本页默认 (%d)"%n)
 plain_button("page_reset",words,Rect2(728,614.5,113,35),["恢复本页默认","只恢复这一页，其他页不变" if n else "这一页没有改动过的设置"],n>0)

func reset_page()->void:
 if asking!="reset":
  asking="reset"
  return
 asking=""
 if settings_tab=="keys":
  Prefs.keys={}
  Prefs.store()
  key_note="已恢复全部默认按键"
  return
 for id in PAGES[settings_tab]:Prefs.now[id]=Prefs.DEFAULTS[id]
 Prefs.store()
 for id in PAGES[settings_tab]:Prefs.apply(id)

func rebind(code:int)->void:
 var id:=waiting
 waiting=""
 key_note=""
 if code==KEY_ESCAPE:return
 var other:=Prefs.bind(id,code)
 if other=="fixed":key_note="这个键不能使用（数字键、Esc、Shift、F4 到 F8 等是固定按键）"
 elif other!="":key_note="%s 改为 %s，%s 换成 %s"%[key_name(id),key_text(id),key_name(other),key_text(other)]
 else:key_note="%s 改为 %s"%[key_name(id),key_text(id)]

func restore_key(id:String)->void:
 waiting=""
 var other:=Prefs.bind(id,Prefs.row_of(id)[3])
 key_note="已恢复 %s 为默认 %s"%[key_name(id),key_text(id)]
 if other!="":key_note+="（%s 换成 %s）"%[key_name(other),key_text(other)]

func backup(write:bool)->void:
 var mode_of:=DisplayServer.FILE_DIALOG_MODE_SAVE_FILE if write else DisplayServer.FILE_DIALOG_MODE_OPEN_FILE
 DisplayServer.file_dialog_show("导出备份" if write else "导入备份",OS.get_system_dir(OS.SYSTEM_DIR_DOCUMENTS),
  "bastion3d-backup.json",false,mode_of,PackedStringArray(["*.json;JSON 备份"]),
  func(ok:bool,paths:PackedStringArray,_kind:int):
   if ok and not paths.is_empty():(write_backup if write else read_backup).call(paths[0]))

func write_backup(path:String)->void:
 var file:=FileAccess.open(path,FileAccess.WRITE)
 var data:=Prefs.pack()
 data.records=game.hud.export_records()
 if file:file.store_string(JSON.stringify(data," ",true,true))
 say("备份已导出" if file else "备份无法写入")

func read_backup(path:String)->void:
 var data=JSON.parse_string(FileAccess.get_file_as_string(path))
 if not data is Dictionary or not data.get("prefs") is Dictionary:
  say("这不是有效的备份文件")
  return
 if data.has("records") and not game.hud.adopt_records(data.records):return
 Prefs.read(data)
 Prefs.store()
 Prefs.apply_all()
 say("已导入")

# Answers whether the press was meant for a setting.
func settings_act(id:String)->bool:
 if id!="page_reset":asking=""
 if id.begins_with("tip:"):return true
 if id.begins_with("page:"):
  settings_tab=id.substr(5)
  waiting=""
  key_note=""
 elif id.begins_with("set:"):
  var part:=id.split(":")
  Prefs.put(part[1],Prefs.CHOICES[part[1]][int(part[2])])
 elif id=="flip:full":game.controls.action("full")
 elif id.begins_with("flip:"):Prefs.put(id.substr(5),not Prefs.of(id.substr(5)))
 elif id.begins_with("slide:"):
  sliding=id.substr(6)
  slide(pointer)
 elif id.begins_with("rebind:"):
  waiting="" if waiting==id.substr(7) else id.substr(7)
  key_note=""
 elif id.begins_with("keyback:"):restore_key(id.substr(8))
 elif id=="page_reset":reset_page()
 elif id=="backup_out" or id=="backup_in":backup(id=="backup_out")
 else:return false
 return true
