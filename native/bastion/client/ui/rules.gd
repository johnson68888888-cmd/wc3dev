# Launcher rule groups and preset choices.
extends "res://ui/vault.gd"

const Build=preload("res://console/build.gd")
@onready var RULE_ROWS:={
 "endless":[tr("无尽试炼"),tr("摧毁主巢即获胜。第 13 波起，双王阵亡后主巢可以复活他们。拆掉禁忌祭坛可暂停复活。"),[false,true],[tr("关闭 · 守 12 波"),
  tr("开启 · 拆主巢")]],
 "waves":[tr("总波次数"),tr("设置本局总尸潮波数，最后一波触发全图总攻与尸王降临"),[5.,7.,9.,12.,15.],[tr("5 波"),tr("7 波"),tr("9 波"),
  tr("12 波"),tr("15 波")]],
 "firstWave":[tr("开局备战"),tr("第一波尸潮到来前的准备时间"),[90.,120.,180.,240.,300.],[tr("1.5 分"),tr("2 分"),tr("3 分"),
  tr("4 分"),tr("5 分")]],
 "incomeMul":[tr("产出倍率"),tr("民居税收、指挥中心与伐木场的每轮产出倍率"),[.75,1.,1.5,2.,3.],["0.75×","1×","1.5×","2×","3×"]],
 "zombieHp":[tr("僵尸血量"),tr("全体僵尸与尸王的生命值倍率（叠加在难度之上）"),[.5,.75,1.,1.5,2.],["0.5×","0.75×","1×","1.5×","2×"]],
 "horde":[tr("尸潮统帅"),tr("自动随难度启用。固定波次不建巢，只调兵会选择进攻方向。完整势力会建巢、增援和夜袭。"),["auto","off","commander","full"],
  [tr("自动"),tr("固定波次"),tr("只调兵"),
  tr("完整势力")]],
 "lootRate":[tr("装备掉率"),tr("野怪营地、精英与尸潮掉落装备的概率与额外件数倍率"),[1.,1.5,2.,3.],["1×","1.5×","2×","3×"]]}
@onready var RULE_WORDS:={"core:standard":tr("魔兽快节奏 · 9 波 · 2 分备战 · 无限木材"),
 "core:builder":tr("5 分备战 · 2× 领土 · 禁火蔓延 · 6 兵开局"),
 "core:arcade":tr("全图建造 · 8 兵 · 2× 经验/掉率 · 无限木材"),"core:hardcore":tr("12 波高压 · 2 兵开局 · 有限林地 · 标准火势")}
@onready var FIRES:={"off":tr("关闭"),"low":tr("减缓"),"normal":tr("标准")}

# ---- World rules.
func base_rules(key:String)->Dictionary:
 for row in game.catalog.presets:if row.key==key:return row
 return game.catalog.presets[0]

func hell()->bool:
 return game.levels[game.level].hell

func rule_value(k:String):
 return Prefs.rules.options.get(k,base_rules(Prefs.rules.preset)[k])

func custom_rules()->int:
 var plain:=base_rules("core:standard")
 var n:=0
 for k in plain:
  if k not in ["key","name"] and Prefs.rules.options.get(k,base_rules(Prefs.rules.preset)[k])!=plain[k]:n+=1
 return n

func rules_page()->void:
 sheet_title(tr("世界规则"),tr("波次、资源与战斗"))
 var list:Array=game.catalog.presets.filter(func(p):return RULE_WORDS.has(p.key))
 list.sort_custom(func(a,b):return RULE_WORDS.keys().find(a.key)<RULE_WORDS.keys().find(b.key))
 var untouched:bool=Prefs.rules.options.is_empty()
 for i in list.size():
  var p:Dictionary=list[i]
  var box:=Rect2(389+257.7*i,104,251,68)
  var on:bool=untouched and p.key==Prefs.rules.preset
  var hot:=box.has_point(pointer)
  note("preset:"+p.key,box,[p.name]+lines_of(RULE_WORDS[p.key]))
  plate(box,hot,on)
  var words:Array=game.hud.split_words(RULE_WORDS[p.key],272.)
  tx(p.name,box.position.x+12,137-9*words.size(),14,LIGHT if on or hot else Color("#c4b8a2"),title)
  for j in words.size():tx(words[j],box.position.x+12,158-9*words.size()+17*j,11,DIM)
 var n:=custom_rules()
 plain_button("rules_reset",tr("恢复默认 ({0})").format([int(n)]) if n else tr("已为默认"),Rect2(1421,104,106,68),
  [tr("恢复默认规则"),tr("重置 {0} 项自定义规则").format([int(n)]) if n else tr("当前所有规则均为默认值")],n>0)
 rule_group(tr("时长与波次"),389,199,["endless" if hell() else "waves","firstWave"])
 rule_group(tr("资源与森林"),389,199+122,["incomeMul"])
 rule_group(tr("战斗与掉落"),977,199,["zombieHp","lootRate"])
 if rule_value("endless"):
  rule_group(tr("尸潮势力"),977,321,[])
  tx(tr("完整势力"),987,367,13,LIGHT)
  tx(tr("摧毁主巢获胜，禁忌祭坛可复活双王"),1074,367,13,DIM)
 else:rule_group(tr("尸潮势力"),977,321,["horde"])
 # The other values come with the preset, so the page says what they are.
 var b:=base_rules(Prefs.rules.preset)
 section(389,437,1138,tr("预设自带"),tr("来自「{0}」，改换上方预设会一起更换").format([b.name]))
 var facts:=[[tr("波次间隔"),tr("{0} 分").format([measure(b.waveGap/60.)])],[tr("黑夜时长"),"%s×"%measure(b.nightLen)],
  [tr("初始金币"),str(int(b.startGold))],
  [tr("初始木材"),str(int(b.startWood))],[tr("单树含木"),tr("无限") if b.woodPerTree==0 else str(int(b.woodPerTree))],[tr("领土扩充"),
   tr("全图") if b.terrMul==0 else "%s×"%measure(b.terrMul)],
  [tr("建造速度"),"%s×"%measure(b.buildSpeed)],[tr("火势蔓延"),FIRES.get(b.fireSpread,str(b.fireSpread))],[tr("开局士兵"),
   tr("{0} 兵").format([int(b.startRangers)])],[tr("英雄经验"),"%s×"%measure(b.heroXpMul)]]
 for i in facts.size():
  var x:=399.+228.*(i%5)
  var y:=484.+34.*floori(i/5.)
  tx(facts[i][0],x,y,12,DIM)
  tx(facts[i][1],x+(116 if Words.english else 72),y,13)

func rule_matches(a,b)->bool:
 return a==b if a is String or a is bool else is_equal_approx(a,b)

func rule_group(s:String,x:float,y:float,ids:Array)->void:
 tx(s,x,y,15,TITLE,title)
 draw_rect(Rect2(x,y+19,550,1),TRIM_DIM)
 for i in ids.size():
  var k:String=ids[i]
  var spec:Array=RULE_ROWS[k]
  var mid:=y+46+37.6*i
  var plain=base_rules("core:standard")[k]
  var now=rule_value(k)
  var help:=lines_of(spec[1])
  for j in spec[2].size():if rule_matches(spec[2][j],plain):help.append(tr("默认：{0}").format([spec[3][j]]))
  row_name("rule",spec[0],x+10,mid,help,not rule_matches(now,plain))
  var left:=104. if Words.english else 97.
  var w:float=(550.-left-6.7*(spec[2].size()-1))/spec[2].size()
  for j in spec[2].size():option("rule:%s:%d"%[k,j],spec[3][j],Rect2(x+left+j*(w+6.7),mid-14.5,w,29),rule_matches(now,
   spec[2][j]))

func set_rules(key:String,options:Dictionary)->void:
 Prefs.rules={"preset":key,"options":options}
 Prefs.store()
