# The framed sheets over the battle and the launcher, and the settings inside them. Every value lives in ui/prefs.gd.
extends "res://skin.gd"
const Prefs=preload("res://ui/prefs.gd")
const Keys=preload("res://ui/prefs.gd").KEYS
const SHEET=Vector2(983,667)
const TABS=[["gfx","画面"],["ui","界面"],["sound","声音"],["control","操控"],["keys","按键"],["game","游戏"],["help","操作说明"],["rules","机制说明"]]
# Which settings each page owns, for the reset button.
const PAGES={"gfx":["gfx","palette","weather","shake"],"ui":["uiScale","hpBars","lootMin"],
 "sound":["volMaster","volFx","volAmbient","volMusic"],"control":["camSpeed","camMax","camDefault","mouseSens","lockMouse"],
 "keys":[],"game":["pauseOnBlur","salvage"]}
const PACE=["0.5×","0.75×","1×","1.5×","2×"]
const STRIDE=50.8
const DANGER=Color("#d98a7c")
const HOVER=Color(.722,.584,.353,.08)
const ROW_LINE=Color(.722,.584,.353,.13)
const KEY_HELP="点击按键后按下新键，Esc 取消；按到已占用的键会自动交换，改动过的键可点「还原」单项恢复。"
# What lies over the screen: settings, saves, restart, quit, exit, or nothing.
var sheet:=""
var settings_tab:="gfx"
var asking:=""
var waiting:=""
var key_note:=""
var sliding:=""
var tracks:={}

func key_text(id:String)->String:
 return Prefs.label(id)

# ---- Interface scale. A group that would be wider than the window shrinks as a whole, so nothing runs into anything.
var fitted:=1.
var span:=Vector2(1600,900)

func begin()->void:
 mouse=pointer
 span=get_viewport_rect().size
 zoomed(1.)
 seat(0.,0.)

func zoomed(f:float)->void:
 fitted=f
 wide=span.x/f
 tall=span.y/f

# Zero is the plain window, where the battlefield's own marks are drawn.
func seat(x:float,y:float)->void:
 if x==0. and y==0.:zoomed(1.)
 place(x,y)

func place(x:float,y:float)->void:
 at=Vector2(x,y).round()
 pointer=mouse/fitted-at
 draw_set_transform(at*fitted,0.,Vector2.ONE*fitted)

func bar_fit()->float:
 return minf(1.,span.x/1600.)

func left_side()->void:
 zoomed(bar_fit())
 place(0.,0.)

func right_side()->void:
 zoomed(bar_fit())
 place(wide-1600.,0.)

func middle()->void:
 zoomed(bar_fit())
 place((wide-1600.)*.5,0.)

func bottom()->void:
 zoomed(bar_fit())
 place((wide-1600.)*.5,tall-900.)

func page()->void:
 zoomed(minf(bar_fit(),span.y/900.) if game.mode=="battle" else 1.)
 place((wide-1600.)*.5,(tall-900.)*.5)

func on_field(p:Vector2)->bool:
 return p.y>40.*bar_fit() and p.y<span.y-277.*bar_fit()

func note(id:String,box:Rect2,help:=[])->void:
 var real:=Rect2((box.position+at)*fitted,box.size*fitted)
 buttons.append([real,id])
 if box.has_point(pointer):tip=[real,help] if not help.is_empty() else []

# The action behind the nth cell of the command card, whatever page it shows.
func cell_action(i:int)->String:
 var f:=bar_fit()
 var corner:=Vector2((span.x/f-1600.)*.5,span.y/f-900.).round()
 return hit((cell(i).get_center()+corner)*f)

# ---- Parts of a sheet.
func ink_plate(box:Rect2)->void:
 shade(box)
 grad(box,Color("#1c1814"),Color("#0d0b0a"))
 rim(box.grow(1.),Color.BLACK)
 rim(box,Color(GOLD,.7))
 rim(box.grow(-1.),Color.BLACK)
 rim(box.grow(-2.),Color(GOLD,.16))

# Dims what is behind, blocks it, and moves to the sheet's own corner.
func open_sheet(size_of:Vector2)->void:
 seat(0,0)
 draw_rect(Rect2(0,0,wide,tall),Color(.02,.024,.031,.72))
 buttons.clear()
 tip=[]
 note("block",Rect2(0,0,wide,tall))
 var grown:float=Prefs.of("uiScale")/game.get_window().content_scale_factor
 zoomed(minf(grown,minf((span.x-33.)/size_of.x,(span.y-37.)/size_of.y)))
 place((wide-size_of.x)*.5,(tall-size_of.y)*.5)
 ink_plate(Rect2(Vector2.ZERO,size_of))

func spaced(s:String,x:float,y:float,n:int,gap:float,col:=TITLE,font:Font=title)->float:
 for c in s:
  tx(c,x,y,n,col,font)
  x+=width_of(c,n,font)+gap
 return x

func wide_sheet(head:String,small:String,back_hint:String)->void:
 open_sheet(SHEET)
 var x:=spaced(head,26.7,34,23,1.4)
 if small!="":tx(small,x+12,39,12,DIM)
 draw_rect(Rect2(26.7,58,929.6,1),TRIM_DIM)
 draw_rect(Rect2(26.7,599.5,929.6,1),TRIM_DIM)
 var w:=keycap("Esc",26.7,632.)
 tx(back_hint,26.7+w+7,632,12,DIM)
 btn("sheet_back","返回",Rect2(849.5,614.5,106,35))

func keycap(s:String,x:float,y:float)->float:
 var w:=width_of(s,11)+14.
 var box:=Rect2(x,y-10.,w,20.)
 draw_rect(box,WELL)
 rim(box,Color(GOLD,.4))
 tx(s,x+w*.5,y,11,WARM,body,true)
 return w

func caps(list:Array,x:float,y:float)->float:
 for s in list:x+=keycap(s,x,y)+3.6
 return x

func option(id:String,s:String,box:Rect2,on:bool,live:=true,help:=[])->void:
 note(id if live else "tip:"+id,box,help)
 var hot:=live and box.has_point(pointer)
 if on:
  draw_rect(box.grow(3.),Color(.91,.66,.353,.05))
  plate(box,false,true)
 else:plate(box,hot,false,live)
 tx(s,box.get_center().x,box.get_center().y,12,LIGHT if on else (FAINT.darkened(.3) if not live else INK if hot else Color("#aca28f")),body,true)

func plain_button(id:String,s:String,box:Rect2,help:=[],live:=true,col:=INK)->void:
 note(id if live else "tip:"+id,box,help)
 plate(box,live and box.has_point(pointer),false,live)
 tx(s,box.get_center().x,box.get_center().y,12 if box.size.y<34. else 13,col if live else DIM.darkened(.38),body,true)

func lines_of(words:String)->Array:
 return game.hud.split_words(words,300.)

# The name of a row. A changed one is lit and carries a small diamond.
func row_name(id:String,s:String,x:float,y:float,help:Array,changed:bool)->void:
 var w:=width_of(s,13)
 var box:=Rect2(x-2,y-11,w+4,24)
 var hot:=box.has_point(pointer)
 tx(s,x,y,13,LIGHT if changed or hot else INK)
 if changed:jewel(x-7,y,3.,GOLD)
 if help.is_empty():return
 var step_x:=x
 while step_x<x+w:
  draw_rect(Rect2(step_x,y+11,1.6,1),Color(GOLD,.5))
  step_x+=3.4
 note("tip:"+id,box,[s]+help)

func switch(id:String,box:Rect2,on:bool)->void:
 var hot:=box.has_point(pointer)
 draw_rect(box,WELL)
 if on:grad(box,Color(.91,.66,.353,.3),Color(.91,.66,.353,.12))
 rim(box,GOLD if on else Color(GOLD,.8 if hot else .4))
 draw_rect(Rect2(box.position+Vector2(22.5 if on else 3.3,3.3),Vector2(16.7,box.size.y-6.6)),LIGHT if on else Color("#aca28f"))
 note(id,box)

# ---- Rows of the settings pages. `pen` runs down the page.
var pen:=75.
func group(s:String)->void:
 tx(s,217.6,pen+12,14,TITLE,title)
 draw_rect(Rect2(209,pen+27,746.5,1),TRIM_DIM)
 pen+=27.

func row(id:String,s:String,help:String,basic:String,changed:bool)->float:
 var box:=Rect2(209,pen,746.5,STRIDE)
 if box.has_point(pointer):draw_rect(box,HOVER)
 var info:=[]
 if help!="":info=lines_of(help)
 if basic!="":info.append("默认："+basic)
 row_name(id,s,222,pen+STRIDE*.5,info,changed)
 pen+=STRIDE
 draw_rect(Rect2(209,pen-1,746.5,1),ROW_LINE)
 return pen-STRIDE*.5

func pick_row(id:String,s:String,help:String,names:Array)->void:
 var values:Array=Prefs.CHOICES[id]
 var now=Prefs.of(id)
 var fallback:=0
 for i in values.size():if values[i]==Prefs.DEFAULTS[id]:fallback=i
 var y:=row(id,s,help,names[fallback],now!=Prefs.DEFAULTS[id])
 var w:=(382.-3.3*(names.size()-1))/names.size()
 for i in names.size():option("set:%s:%d"%[id,i],names[i],Rect2(563+i*(w+3.3),y-15,w,30),now==values[i])

func check_row(id:String,s:String,help:String,on:bool,basic:="",changed:=false)->void:
 note("flip:"+id,Rect2(209,pen,746.5,STRIDE))
 var y:=row(id,s,help,basic,changed)
 switch("flip:"+id,Rect2(901.7,y-10.8,43.3,21.6),on)
 # The whole row is one switch, its name included.
 for b in buttons:if b[1]=="tip:"+id:b[1]="flip:"+id

func pref_row(id:String,s:String,help:String)->void:
 check_row(id,s,help,Prefs.of(id),"开" if Prefs.DEFAULTS[id] else "关",Prefs.of(id)!=Prefs.DEFAULTS[id])

func range_row(id:String,s:String,help:String,low:float,high:float,scale_by:=1.)->void:
 var now:float=Prefs.of(id)
 var y:=row(id,s,help,str(roundi(Prefs.DEFAULTS[id]*scale_by)),not is_equal_approx(now,Prefs.DEFAULTS[id]))
 var track:=Rect2(563,y-1.7,341,3.4)
 var t:=clampf((now-low)/(high-low),0.,1.)
 var x:=track.position.x+5.+t*(track.size.x-10.)
 var reach:=Rect2(558,y-15,351,30)
 draw_rect(track,WELL)
 rim(track.grow(1.),Color(0,0,0,.8))
 draw_rect(Rect2(track.position,Vector2(x-track.position.x,3.4)),GOLD)
 var knob:=Rect2(x-5,y-9,10,18)
 draw_rect(knob,LIGHT if reach.has_point(pointer) or sliding==id else TITLE)
 rim(knob,Color("#0e0b09"))
 rtx(str(roundi(now*scale_by)),945,y,13,INK)
 note("slide:"+id,reach)
 tracks[id]=[(at.x+track.position.x+5.)*fitted,(track.size.x-10.)*fitted,low,high]

func slide(p:Vector2)->void:
 if not tracks.has(sliding):return
 var t:Array=tracks[sliding]
 var v:float=lerpf(t[2],t[3],clampf((p.x-t[0])/t[1],0.,1.))
 v=snappedf(v,.05) if sliding.begins_with("vol") else roundf(v)
 if not is_equal_approx(v,Prefs.of(sliding)):Prefs.put(sliding,v)
 queue_redraw()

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

func ui_page()->void:
 group("通用")
 pick_row("uiScale","界面缩放","放不下的部分会自动缩到窗口以内",["80%","100%","125%","150%"])
 pen+=21.7
 group("战场显示")
 pick_row("hpBars","血条","",["受伤才显示","总是显示","只显示英雄"])
 pick_row("lootMin","掉落显示","低于所选品质的掉落完全隐藏：光柱、宝石和名字都不显示，也点不到；按住 Alt 临时全部显示",["全部","绿+","蓝+","紫+","橙"])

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

func spell_name(slot:int)->String:
 var list:=[]
 for h in Ids.heroes.size():list.append(game.catalog.champion.spells[h*5+slot].name)
 return " / ".join(list)

func key_name(id:String)->String:
 return spell_name(int(id.right(1))) if id.begins_with("skill") else Prefs.row_of(id)[2]

func key_cell(id:String,x:float,y:float,w:float)->void:
 var box:=Rect2(x,y,w,31)
 if box.has_point(pointer):draw_rect(box,HOVER)
 draw_rect(Rect2(x,y+30,w,1),ROW_LINE)
 var changed:=Prefs.keys.has(id)
 var words:="按下新按键…" if waiting==id else key_text(id)
 var kw:=maxf(44.,width_of(words,11)+16.)
 var right:=x+w
 if changed:
  var undo:=Rect2(right-38,y+3,38,25)
  plain_button("keyback:"+id,"还原",undo,["恢复「%s」默认按键"%key_name(id),"恢复为 %s（若被占用会自动交换）"%Prefs.name_of(Prefs.row_of(id)[3])])
  right-=41
 tx(fit(key_name(id),right-kw-x-12,12),x+8,y+15.5,12)
 var b:=Rect2(right-kw,y+3,kw,25)
 note("rebind:"+id,b)
 plate(b,b.has_point(pointer),waiting==id)
 tx(words,b.get_center().x,b.get_center().y,11,LIGHT if changed or waiting==id else INK,body,true)

func key_column(groups:Array,x:float)->void:
 var y:=100.
 for g in groups:
  tx(Prefs.KEY_GROUPS[g][1],x+8,y+13,13,TITLE,title)
  draw_rect(Rect2(x,y+26,363,1),TRIM_DIM)
  y+=27
  var half:=0
  for spec in Prefs.KEYS:
   if spec[1]!=Prefs.KEY_GROUPS[g][0]:continue
   if spec[0].begins_with("skill"):
    key_cell(spec[0],x,y,363)
    y+=31
    continue
   key_cell(spec[0],x+half*187.4,y,175.6)
   if half==1:y+=31
   half=1-half
  if half==1:y+=31
  y+=9

func keys_page()->void:
 tx(key_note if key_note!="" else KEY_HELP,209,84,12,DIM)
 key_column([0,1],209.)
 key_column([2,3],592.)

# Two columns of groups, for the pages that only explain.
func info_grid(groups:Array,draw_row:Callable)->void:
 for i in groups.size():
  var x:=209.+383.*(i%2)
  var y:=75. if i<2 else 75.+27.+39.2*maxi(groups[0][1].size(),groups[1][1].size())+15.
  tx(groups[i][0],x+8,y+13,14,TITLE,title)
  draw_rect(Rect2(x,y+27,363,1),TRIM_DIM)
  y+=28.
  for r in groups[i][1]:
   var box:=Rect2(x,y,363,39.2)
   if box.has_point(pointer):draw_rect(box,HOVER)
   draw_rect(Rect2(x,y+38.2,363,1),ROW_LINE)
   draw_row.call(r,box)
   y+=39.2

func help_row(r:Array,box:Rect2)->void:
 caps(r[0],box.position.x+8,box.get_center().y)
 rtx(r[1],box.end.x-8,box.get_center().y,12)
 if r.size()>2:note("tip:help",box,[r[1]]+lines_of(r[2]))

func help_page()->void:
 var k:=key_text
 var pan:String=k.call("camUp")+k.call("camLeft")+k.call("camDown")+k.call("camRight")
 var skills:=[]
 for i in 5:skills.append(k.call("skill%d"%i))
 var trains:=[]
 for i in 4:trains.append(k.call("train%d"%i))
 info_grid([
  ["镜头与视角",[[[pan,"屏边"],"平移镜头","方向键或鼠标移至屏幕边缘平移，按住中键拖动也可以"],[["滚轮"],"缩放镜头距离"],
   [[k.call("turnLeft"),k.call("turnRight")],"左右旋转视角","按住 Ctrl 和鼠标中键拖动亦可旋转和俯仰，%s 恢复正北"%k.call("north")],
   [[k.call("home")],"回到指挥中心"],
   [[k.call("focus"),"F5–F8"],"聚焦选中 · 镜头书签","Shift 加书签键存储当前视角"]]],
  ["单位与编队",[[["move","assault","stop","hold","patrol"].map(k),"移动 / 攻击 / 停止 / 保持 / 巡逻"],
   [["1–9"],"选中编队（双击跳转）","Ctrl 加数字覆盖编队，Ctrl + Shift 加数字追加编队，Shift 加数字追加选择"],
   [[k.call("hero"),k.call("all"),k.call("idle")],"选中英雄 / 全军 / 闲置士兵","Shift + %s 选中全部闲置士兵"%k.call("idle")],
   [["左键","右键"],"框选单位 · 移动或攻击","双击选中同类，按住 Shift 追加选择或排队下令"]]],
  ["建造与生产",[[[k.call("tab0"),"1–0"],"按当前页的格子建造","打开建造菜单后，没有编队的数字键直接选取对应格子的建筑"],
   [["按住拖动"],"成排放置城墙","按住 Shift 放置完毕后保持建造状态"],
   [["repair","upgrade","remove"].map(k),"修理 / 升级 / 拆除"],[trains,"训练所选建筑的前四种士兵"]]],
  ["英雄与战局",[[skills,"施放英雄技能","Shift 加技能键或右键按钮开关自动施放"],
   [[k.call("learn"),k.call("inventory")],"按住并按技能键加点 · 装备与背包"],
   [["pause","faster","slower"].map(k),"暂停 / 加速 / 减速"],[["skip","save","load"].map(k),"提前来袭 · 快速存档 / 读档"]]]],help_row)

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
    "每波前 %s 秒入夜，开波后 %s 秒天亮；夜里僵尸移速 ×%s、伤害 ×%s，我方视野 ×%s"%[n_of(night.dusk),n_of(night.len),n_of(night.spd),n_of(night.dmg),n_of(night.sight)]],
   ["寒夜","雪夜尸速×%s · 我方免减速"%n_of(c.climateMap.cold),"雪地或下雪的夜里未燃烧僵尸移速 ×%s，我方士兵与英雄不受寒冷减速"%n_of(c.climateMap.cold)],
   ["天气·火势","雨×%s · 雪×%s 蔓延"%[n_of(sky[1].fireSpread),n_of(sky[2].fireSpread)],"蔓延概率 雨 ×%s、雪 ×%s；树木燃烧时间 雨 ×%s、雪 ×%s"%[n_of(sky[1].fireSpread),n_of(sky[2].fireSpread),n_of(sky[1].fireBurn),n_of(sky[2].fireBurn)]],
   ["天气·行动","雨尸×%s · 雪尸×%s · 我方全速"%[n_of(sky[1].zSpd),n_of(sky[2].zSpd)],"僵尸移速 雨 ×%s、雪 ×%s；士兵移速不变"%[n_of(sky[1].zSpd),n_of(sky[2].zSpd)]],
   ["雾","双方视野×%s"%n_of(sky[3].sight),"雾天我方视野 ×%s，僵尸察觉士兵的距离 ×%s"%[n_of(sky[3].sight),n_of(sky[3].zSee)]]]],
  ["地形与火情",[["高地","高打低伤 +%s · 低打高伤 −%s"%[percent.call(high.bonus),percent.call(high.penalty)],"高低相差 %s 米以上时，居高临下伤害 +%s，仰攻伤害 −%s"%[n_of(high.diff),percent.call(high.bonus),percent.call(high.penalty)]],
   ["火势","烧毁森林 · 引燃木质建筑","树木和可燃建筑会引燃附近的树，雨雪会减慢蔓延。石墙不会燃烧"],
   ["水井","%sm 减火势并给建筑降温"%n_of(well_of.r),"建好的水井让 %s 米内燃烧的树和地面更快熄灭，并给范围内的可燃建筑降温"%n_of(well_of.r)]]],
  ["士兵与后勤",[["随军治疗","每 %s 秒回 %s · 英雄减半"%[n_of(m.interval),n_of(m.amount)],"战地牧师每 %s 秒治疗 %s 米内的友军 %s 点生命，英雄为 %s 点"%[n_of(m.interval),n_of(m.radius),n_of(m.amount),n_of(m.amount*m.heroFactor)]],
   ["仓储上限","金 %d · 木 %d 起"%[sizes.gold[0],sizes.wood[0]],"每座物资仓库使金币上限 +%d、木材上限 +%d，达到上限后不再增加"%[sizes.gold[1],sizes.wood[1]]],
   ["科技升级","兵营攻防 · 指挥中心城防（各 %d 级）"%c.studies.max,"在兵营升级精钢武器与精炼重甲，在指挥中心升级石工城防（各 %d 级）。满级后可以一直精研，每级 %s 秒，价格逐级上涨，加成逐级减少"%[c.studies.max,n_of(refine.seconds)]],
   ["护甲","每点减伤递减 · %s 点后减半"%n_of(c.soft.at),"护甲越高，每点减去的伤害越少；超过 %s 点的部分只算 %s"%[n_of(c.soft.at),percent.call(c.soft.rate)]]]],
  ["尸潮与攻防",[["噪音","射击惊醒 %sm 内的尸群"%n_of(c.zombie.noiseR),"休眠的僵尸听见 %s 米内的射击会醒来，重武器传得更远。研究消音弦可以缩小半径"%n_of(c.zombie.noiseR)],
   ["精英来袭","第 %d 波起 · 每 %d 波一头巨尸"%[elite.from,elite.champEvery],"第 %d 波起夜里有精英疾尸混在尸潮中，数量随波次和难度增加；每逢 %d 的倍数波还有一头腐化巨尸"%[elite.from,elite.champEvery]],
   ["腐液喷吐者","第 %d 波起 · 约占 %s"%[spit.from,percent.call(spit.share)],"第 %d 波起占尸潮的 %s，最多 %d 只，在远处喷吐腐液"%[spit.from,percent.call(spit.share),spit.max]],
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
 DisplayServer.file_dialog_show("导出备份" if write else "导入备份",OS.get_system_dir(OS.SYSTEM_DIR_DOCUMENTS),"bastion3d-backup.json",false,mode_of,PackedStringArray(["*.json;JSON 备份"]),
  func(ok:bool,paths:PackedStringArray,_kind:int):
   if ok and not paths.is_empty():(write_backup if write else read_backup).call(paths[0]))

func write_backup(path:String)->void:
 var file:=FileAccess.open(path,FileAccess.WRITE)
 var data:=Prefs.pack()
 data.records=game.hud.records
 if file:file.store_string(JSON.stringify(data," "))
 say("备份已导出" if file else "备份无法写入")

func read_backup(path:String)->void:
 var data=JSON.parse_string(FileAccess.get_file_as_string(path))
 if not data is Dictionary or not data.get("prefs") is Dictionary:
  say("这不是有效的备份文件")
  return
 Prefs.read(data)
 Prefs.store()
 Prefs.apply_all()
 game.hud.adopt_records(data.get("records"))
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
