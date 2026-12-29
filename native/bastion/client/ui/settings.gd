# Draw preference pages and handle key bindings, resets and backups.
extends "res://ui/shortcuts.gd"
# ---- Pages.
func gfx_page()->void:
 group(tr("显示"))
 pick_row("gfx",tr("画质"),tr("极致：全部效果，原生分辨率。自动：帧率不足时逐级降低分辨率、阴影与植被细节，恢复后再升回去。其他档位固定不变。"),[tr("自动"),tr("极致"),
  tr("高"),tr("中"),tr("低")])
 check_row("full",tr("全屏"),"",game.get_window().mode in [Window.MODE_FULLSCREEN,Window.MODE_EXCLUSIVE_FULLSCREEN])
 pick_row("palette",tr("色盲配色"),tr("改变小地图敌我点、战场血条和物品品质的颜色，立即生效"),[tr("关闭"),tr("红绿色盲"),tr("蓝黄色盲")])
 pen+=21.7
 group(tr("特效"))
 pick_row("weather",tr("雨雪密度"),"",[tr("关"),tr("少"),tr("中"),tr("多")])
 pref_row("shake",tr("镜头震动"),tr("重击、建筑倒塌与大招时触发"))
 pref_row("gearGlow",tr("装备光效"),tr("强化武器、铠甲与头盔的光效"))

func ui_page()->void:
 group(tr("通用"))
 pick_row("lang",tr("语言"),tr("返回主菜单或重新启动游戏后生效"),["中文","English"])
 pick_row("uiScale",tr("界面缩放"),tr("放不下的部分会自动缩到窗口以内"),["80%","100%","125%","150%"])
 pen+=21.7
 group(tr("战场显示"))
 pick_row("hpBars",tr("血条"),"",[tr("受伤才显示"),tr("总是显示"),tr("只显示英雄")])
 pick_row("lootMin",tr("掉落显示"),tr("低于所选品质的掉落完全隐藏：光柱、宝石和名字都不显示，也点不到；按住 Alt 临时全部显示"),[tr("全部"),tr("绿+"),
  tr("蓝+"),tr("紫+"),tr("橙")])
 pref_row("dmgText",tr("普通伤害数字"),tr("战场显示白字伤害与闪避飘字"))
 pref_row("critText",tr("暴击伤害数字"),tr("高亮放大显示红色暴击数字"))

func sound_page()->void:
 group(tr("音量"))
 check_row("sound",tr("声音"),"",Prefs.of("sound"))
 range_row("volMaster",tr("总音量"),tr("调节全部游戏音量"),0.,1.,100.)
 range_row("volFx",tr("音效"),tr("射击、技能、建造与警报音效"),0.,1.,100.)
 range_row("volAmbient",tr("环境"),tr("风声、鸟鸣、虫鸣与雨雪环境声"),0.,1.,100.)
 range_row("volMusic",tr("音乐"),tr("背景音乐音量"),0.,1.,100.)

func control_page()->void:
 group(tr("镜头"))
 pick_row("camSpeed",tr("镜头速度"),tr("影响按键、屏幕边缘平移和滚轮缩放速度"),PACE)
 range_row("camMax",tr("镜头最大高度"),"",Prefs.CAM_LOW,Prefs.CAM_HIGH)
 range_row("camDefault",tr("镜头默认高度"),"",Prefs.CAM_LOW,Prefs.of("camMax"))
 pen+=21.7
 group(tr("鼠标"))
 pick_row("mouseSens",tr("鼠标灵敏度"),tr("调节 Ctrl 加中键拖动时旋转和俯仰镜头的速度"),PACE)
 pref_row("lockMouse",tr("鼠标锁定在窗口内"),tr("战斗中光标不会离开窗口，适合屏幕边缘平移；打开菜单时放开"))

func game_page()->void:
 group(tr("战局"))
 pref_row("pauseOnBlur",tr("切走窗口自动暂停"),tr("离开窗口时自动冻结战局进度"))
 pick_row("salvage",tr("拾取即分解"),tr("手动或自动拾取时，分解所选品质及以下的装备。保护锁定、铭刻中和特殊装备。与行囊里的自动分解同步，新开局沿用"),[tr("关闭"),
  tr("白装"),tr("绿及以下"),tr("蓝及以下")])
 pen+=21.7
 group(tr("数据"))
 var y:=row("backup",tr("设置与档案备份"),"","",false)
 var add:=16. if Words.english else 0.
 plain_button("backup_in",tr("导入备份"),Rect2(865-add,y-15,80+add,30),[tr("导入备份")]+lines_of(tr("读取 JSON 备份并覆盖当前的设置与档案")))
 plain_button("backup_out",tr("导出备份"),Rect2(781.7-add*2,y-15,80+add,30),
  [tr("导出备份")]+lines_of(tr("含全部设置、按键、世界规则、图鉴与成就")))

func rule_row(r:Array,box:Rect2)->void:
 tx(r[0],box.position.x+8,box.get_center().y,12)
 row_text(r[1],box.grow_individual(-93,0,-11,0),11,DIM)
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
  [tr("昼夜与天气"),[[tr("夜晚"),tr("尸速×{0} · 伤×{1} · 视野×{2}").format([n_of(night.spd),n_of(night.dmg),n_of(night.sight)]),
    tr("每波前 {0} 秒入夜，开波后 {1} 秒天亮；夜里僵尸移速 ×{2}、伤害 ×{3}，我方视野 ×{4}").format([n_of(night.dusk),n_of(night.len),
     n_of(night.spd),n_of(night.dmg),n_of(night.sight)])],
   [tr("寒夜"),tr("雪夜尸速×{0} · 我方免减速").format([n_of(c.climateMap.cold)]),
    tr("雪地或下雪的夜里未燃烧僵尸移速 ×{0}，我方士兵与英雄不受寒冷减速").format([n_of(c.climateMap.cold)])],
   [tr("天气·火势"),tr("雨×{0} · 雪×{1} 蔓延").format([n_of(sky[1].fireSpread),n_of(sky[2].fireSpread)]),
    tr("蔓延概率 雨 ×{0}、雪 ×{1}；树木燃烧时间 雨 ×{2}、雪 ×{3}").format([n_of(sky[1].fireSpread),n_of(sky[2].fireSpread),
     n_of(sky[1].fireBurn),n_of(sky[2].fireBurn)])],
   [tr("天气·行动"),tr("雨尸×{0} · 雪尸×{1} · 我方全速").format([n_of(sky[1].zSpd),n_of(sky[2].zSpd)]),
    tr("僵尸移速 雨 ×{0}、雪 ×{1}；士兵移速不变").format([n_of(sky[1].zSpd),n_of(sky[2].zSpd)])],
   [tr("雾"),tr("双方视野×{0}").format([n_of(sky[3].sight)]),tr("雾天我方视野 ×{0}，僵尸察觉士兵的距离 ×{1}").format([
    n_of(sky[3].sight),n_of(sky[3].zSee)])]]],
  [tr("地形与火情"),[[tr("高地"),tr("高打低伤 +{0} · 低打高伤 −{1}").format([percent.call(high.bonus),percent.call(high.penalty)]),
   tr("高低相差 {0} 米以上时，居高临下伤害 +{1}，仰攻伤害 −{2}").format([n_of(high.diff),percent.call(high.bonus),
    percent.call(high.penalty)])],
   [tr("火势"),tr("烧毁森林 · 引燃木质建筑"),tr("树木和可燃建筑会引燃附近的树，雨雪会减慢蔓延。石墙不会燃烧")],
   [tr("水井"),tr("{0}m 减火势并给建筑降温").format([n_of(well_of.r)]),tr("建好的水井让 {0} 米内燃烧的树和地面更快熄灭，并给范围内的可燃建筑降温").format([
    n_of(well_of.r)])]]],
  [tr("士兵与后勤"),[[tr("随军治疗"),tr("每 {0} 秒回 {1} · 英雄减半").format([n_of(m.interval),n_of(m.amount)]),
   tr("战地牧师每 {0} 秒治疗 {1} 米内的友军 {2} 点生命，英雄为 {3} 点").format([n_of(m.interval),n_of(m.radius),n_of(m.amount),
    n_of(m.amount*m.heroFactor)])],
   [tr("仓储上限"),tr("金 {0} · 木 {1} 起").format([int(sizes.gold[0]),int(sizes.wood[0])]),
    tr("每座物资仓库使金币上限 +{0}、木材上限 +{1}，达到上限后不再增加").format([int(sizes.gold[1]),int(sizes.wood[1])])],
   [tr("科技升级"),tr("兵营攻防 · 指挥中心城防（各 {0} 级）").format([int(c.studies.max)]),
    tr("在兵营升级精钢武器与精炼重甲，在指挥中心升级石工城防（各 {0} 级）。满级后可以一直精研，每级 {1} 秒，价格逐级上涨，加成逐级减少").format([
     int(c.studies.max),n_of(refine.seconds)])],
   [tr("护甲"),tr("每点减伤递减 · {0} 点后减半").format([n_of(c.soft.at)]),tr("护甲越高，每点减去的伤害越少；超过 {0} 点的部分只算 {1}").format([
    n_of(c.soft.at),percent.call(c.soft.rate)])]]],
  [tr("尸潮与攻防"),[[tr("噪音"),tr("射击惊醒 {0}m 内的尸群").format([n_of(c.zombie.noiseR)]),
   tr("休眠的僵尸听见 {0} 米内的射击会醒来，重武器传得更远。研究消音弦可以缩小半径").format([n_of(c.zombie.noiseR)])],
   [tr("精英来袭"),tr("第 {0} 波起 · 每 {1} 波一头巨尸").format([int(elite.from),int(elite.champEvery)]),
    tr("第 {0} 波起夜里有精英疾尸混在尸潮中，数量随波次和难度增加；每逢 {1} 的倍数波还有一头腐化巨尸").format([int(elite.from),int(elite.champEvery)])],
   [tr("腐液喷吐者"),tr("第 {0} 波起 · 约占 {1}").format([int(spit.from),percent.call(spit.share)]),
    tr("第 {0} 波起占尸潮的 {1}，最多 {2} 只，在远处喷吐腐液").format([int(spit.from),percent.call(spit.share),int(spit.max)])],
   [tr("尸王"),tr("最终波降临"),tr("最后一波尸王带队总攻，击退它就能守住孤城")]]]],rule_row)

const SOUND_FIELDS=PAGES.sound+["sound"]
const VIDEO_FIELDS=PAGES.gfx+["full"]

func page_fields(id:String)->Array:
 if id=="sound":return SOUND_FIELDS
 if id=="gfx":return VIDEO_FIELDS
 return PAGES[id]

func changed_on(tab_id:String)->int:
 if tab_id=="keys":return Prefs.keys.size()
 if not PAGES.has(tab_id):return 0
 var count:=0
 for id in page_fields(tab_id):
  if Prefs.of(id)!=Prefs.DEFAULTS[id]:count+=1
 return count

func settings_sheet()->void:
 wide_sheet(tr("设置"),"",tr("返回主菜单") if game.mode=="menu" else tr("返回菜单"))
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
 var words:=tr("本页均为默认") if n==0 else (tr("确认恢复 {0} 项").format([
  int(n)]) if asking=="reset" else tr("恢复本页默认 ({0})").format([int(n)]))
 plain_button("page_reset",words,Rect2(728,614.5,113,35),[tr("恢复本页默认"),tr("只恢复这一页，其他页不变") if n \
  else tr("这一页没有改动过的设置")],n>0)

func reset_page()->void:
 if asking!="reset":
  asking="reset"
  return
 asking=""
 if settings_tab=="keys":
  Prefs.keys={}
  Prefs.store()
  key_note=tr("已恢复全部默认按键")
  return
 for id in page_fields(settings_tab):Prefs.now[id]=Prefs.DEFAULTS[id]
 Prefs.store()
 for id in page_fields(settings_tab):Prefs.apply(id)
 if settings_tab=="gfx":apply_window()

func rebind(code:int)->void:
 var id:=waiting
 waiting=""
 key_note=""
 if code==KEY_ESCAPE:return
 var other:=Prefs.bind(id,code)
 if other=="fixed":key_note=tr("这个键不能使用（数字键、Esc、Shift、F4 到 F8 等是固定按键）")
 elif other!="":key_note=tr("{0} 改为 {1}，{2} 换成 {3}").format([key_name(id),key_text(id),key_name(other),key_text(other)])
 else:key_note=tr("{0} 改为 {1}").format([key_name(id),key_text(id)])

func restore_key(id:String)->void:
 waiting=""
 var other:=Prefs.bind(id,Prefs.row_of(id)[3])
 key_note=tr("已恢复 {0} 为默认 {1}").format([key_name(id),key_text(id)])
 if other!="":key_note=tr("已恢复 {0} 为默认 {1}（{2} 换成 {3}）").format([
  key_name(id),key_text(id),key_name(other),key_text(other)])

func backup(write:bool)->void:
 var mode_of:=DisplayServer.FILE_DIALOG_MODE_SAVE_FILE if write else DisplayServer.FILE_DIALOG_MODE_OPEN_FILE
 DisplayServer.file_dialog_show(tr("导出备份") if write else tr("导入备份"),OS.get_system_dir(OS.SYSTEM_DIR_DOCUMENTS),
  "bastion3d-backup.json",false,mode_of,PackedStringArray([tr("*.json;JSON 备份")]),
  func(ok:bool,paths:PackedStringArray,_kind:int):
   if ok and not paths.is_empty():(write_backup if write else read_backup).call(paths[0]))

func apply_window()->void:
 if game.qa:return
 var win:Window=game.get_window()
 var full:bool=win.mode in [Window.MODE_FULLSCREEN,Window.MODE_EXCLUSIVE_FULLSCREEN]
 if full!=Prefs.now.full:win.mode=Window.MODE_FULLSCREEN if Prefs.now.full else Window.MODE_WINDOWED

func write_json(path:String,data:Dictionary,backup_file:=false)->bool:
 var dest:=ProjectSettings.globalize_path(path)
 var tmp:=dest+".tmp"
 var out:=FileAccess.open(tmp,FileAccess.WRITE)
 if out:
  var bytes:=JSON.stringify(data,"",true,true).to_utf8_buffer()
  var ok:=out.store_buffer(bytes)
  out.flush()
  ok=ok and out.get_error()==OK
  out.close()
  if ok and FileAccess.get_file_as_bytes(tmp)==bytes and DirAccess.rename_absolute(tmp,dest)==OK:return true
  DirAccess.remove_absolute(tmp)
 say(tr("备份无法写入") if backup_file else tr("保存失败，原存档保留"),"warn")
 return false

func write_backup(path:String)->void:
 var data:=Prefs.pack()
 data.records=game.hud.export_records()
 if write_json(path,data,true):say(tr("备份已导出"))

func valid_rules(r)->bool:
 if not r is Dictionary or not r.get("preset") in game.hud.PRESETS or not r.get("options") is Dictionary:return false
 var rows:Dictionary=game.hud.RULE_ROWS
 for k in r.options:
  if not rows.has(k) or not rows[k][2].has(r.options[k]):return false
 return true

func read_backup(path:String)->void:
 var data=Prefs.load_json(path)
 var old:=Prefs.pack()
 if not data is Dictionary or not valid_rules(data.get("rules")) or not Prefs.read(data):
  say(tr("这不是有效的备份文件"),"warn")
  return
 if data.has("records") and not game.hud.adopt_records(data.records):
  Prefs.read(old)
  say(tr("这不是有效的备份文件"),"warn")
  return
 Prefs.apply_all()
 apply_window()
 if game.mode=="battle":
  for id in ["lootMin","camMax","salvage"]:Prefs.apply(id)
 if Prefs.store():say(tr("已导入"))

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
 elif id in ["flip:full","full"]:
  Prefs.put("full",not Prefs.of("full"))
  apply_window()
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
