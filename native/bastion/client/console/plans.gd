# Building categories, favourites and command descriptions.
extends "res://console/wards.gd"

# Core keys only. A building from a mod joins the group of its kind.
const GROUPS={"经济":["house","saw","well","dock","warehouse"],"军事":["barracks","altar","mercenaryCamp"],
 "防御":["wall","swall","tower","ballista","catapult","frost","gate"],"辅助":["shop","brazier"],"奇迹":["lordAltar"],
 "机械":["mech-cannon","storm-gun","sabot-gun","rocket-rack","thunder-spire","chain-spire","rail-lance","rain-battery",
  "siege-launcher","dragon-wrath"],
 "电力":["steam-plant","storm-reactor","repair-station","overloader","shock-pylon","aegis-spire"],
 "奥术":["arcane-well","frost-obelisk","storm-obelisk","ember-obelisk","arcane-lance","arcane-barrier",
  "doom-obelisk"],"常用":[]}
const FAVORITES=["house","saw","wall","swall","tower","ballista","barracks","altar","shop","brazier","frost","gate"]
const BUILD_LIMIT=15
const DIGITS=["1","2","3","4","5","6","7","8","9","0","[","]","\\",";","'"]
const SIGNS=["[","]","\\",";","'"]
const ORDER_ROWS=[["move","move","移动","走到目标点，路上不还手"],["stop","stop","停止","原地待命，射程内自动开火"],["hold","hold","保持",
 "原地不动，只打射程内的敌人"],
 ["assault","attack","攻击","点地面：攻击移动，遇敌停下射击；点敌人：只打它"],["patrol","patrol","巡逻","在当前位置和目标点之间来回，遇敌开火"]]
const TASTES="user://console.json"
var build_tab:="常用"
var favorites:=[]

func load_tastes()->void:
 tastes_read=true
 favorites=FAVORITES.duplicate()
 if game.qa or not FileAccess.file_exists(TASTES):return
 var kept=JSON.parse_string(FileAccess.get_file_as_string(TASTES))
 if not kept is Dictionary:return
 if kept.get("favorites") is Array:favorites=kept.favorites.filter(func(k):return k is String \
  and (Ids.places.has("core:"+k) or Ids.places.has(k))).slice(0,BUILD_LIMIT)
 if GROUPS.has(kept.get("tab","")):build_tab=kept.tab

func keep_tastes()->void:
 if game.qa:return
 var f:=FileAccess.open(TASTES,FileAccess.WRITE)
 if f:f.store_string(JSON.stringify({"favorites":favorites,"tab":build_tab}))

func plan_key(k:int)->String:
 return rules.buildings[k].uid.trim_prefix("core:")

func plan_id(key:String)->int:
 return Ids.places.get("core:"+key,Ids.places.get(key,-1))

func build_list()->Array:
 if favorites.is_empty() and not tastes_read:load_tastes()
 if not build_tab in tabs():build_tab="常用"
 var out:=[]
 for key in favorites if build_tab=="常用" else GROUPS[build_tab]:
  if plan_id(key)>=0:out.append(plan_id(key))
 if build_tab!="常用":
  for k in Ids.plans:
   if rules.buildings[k].uid.begins_with("core:"):continue
   if FAMILY[fort_kind(k,rules.buildings[k])]==build_tab:out.append(k)
 return out.slice(0,BUILD_LIMIT)
const FAMILY={"城墙":"防御","防御建筑":"防御","军事建筑":"军事","经济建筑":"经济","奇迹建筑":"奇迹","奥术塔":"奥术","机械塔":"机械","电力设施":"电力","辅助建筑":"辅助"}

func nothing_picked()->bool:
 return state.count==0 and site.is_empty() and state.orders.inspect==null

func build_shown()->bool:
 return tab==0 or nothing_picked()

var tastes_read:=false

# The towers of the court have a page only where its college stands, the machines where the works do.
func tabs()->Array:
 return GROUPS.keys().filter(func(t):return state.contracts.court if t=="奥术" else (state.contracts.forge \
  if t in ["机械","电力"] else true))

func build_tabs()->void:
 var x:=1547.
 var w:=minf(73.,wide-at.x-x-5.)
 var names:=tabs()
 var gap:=minf(43.3,260./names.size())
 for i in names.size():
  var box:=Rect2(x,639.+gap*i,w,gap-5.3)
  var on:bool=names[i]==build_tab
  note("sort%d"%i,box,[{"t":names[i]+"建筑","key":"Tab","lines":["点击切换分类，或按 Tab / Shift+Tab 循环切页（会记住上次分类）"]}])
  plate(box,box.has_point(pointer),on)
  tx(names[i],box.get_center().x,box.get_center().y,14,LIGHT if on else (INK if box.has_point(pointer) else DIM),
   title,true)

func turn_tab(i:int)->void:
 build_tab=tabs()[posmod(i,tabs().size())]
 keep_tastes()
 if placing>=0:game.controls.cancel(true)
 tab=0

func toggle_favorite(k:int)->void:
 var key:=plan_key(k)
 var name_text:String=rules.buildings[k].name
 if favorites.has(key):
  if placing==k and build_tab=="常用":game.controls.cancel()
  favorites.erase(key)
  say(name_text+"已移出常用")
 elif favorites.size()>=BUILD_LIMIT:
  say("常用已满，请先移出一项","warn")
  return
 else:
  favorites.append(key)
  say(name_text+"已加入常用")
 keep_tastes()

func weapon_line(d:Dictionary)->String:
 var far:=measure(d.range)
 if d.get("min",0)>0:far="%s–%s"%[measure(d.min),far]
 var words:="射程 %s，伤害 %s"%[far,measure(d.damage)]
 if d.get("multi",1)>1:words+=" ×%d 目标"%d.multi
 if d.splash>0:words+="，溅射 %s 米"%measure(d.splash)
 return words+"，每 %s 秒攻击一次"%measure(d.rate)

func plan_lines(k:int)->Array:
 var d:Dictionary=rules.buildings[k]
 var out:=[]
 if d.note!="":out.append(d.note)
 if d.damage>0:
  out.append(weapon_line(d)+"。")
  out.append(ATTACKS[kind_of(d.attack,ATTACKS)]+"攻击："+versus(kind_of(d.attack,ATTACKS))[0])
  out.append(versus(kind_of(d.attack,ATTACKS))[1])
 var gain:=[]
 if d.income[0]:gain.append("+%s 金"%measure(d.income[0]))
 if d.income[1]:gain.append("+%s 木"%measure(d.income[1]))
 if d.pop:out.append("+%d 人口。"%d.pop)
 if not gain.is_empty():out.append("每 %d 秒 %s。"%[rules.income," ".join(gain)])
 if k==Ids.site("saw"):out.append("%s 米内每 %s 棵树每 %d 秒 +1 木（最多 +%s）。"%[measure(d.saw[0]),measure(d.saw[2]),
  rules.income,measure(d.saw[3])])
 if k==Ids.site("barracks"):out.append("训练"+"、".join(d.train.map(func(u):return rules.units[u].name))+"。")
 if d.garrison>0:out.append("可驻军 %d 名。"%d.garrison)
 var arm:=kind_of(d.shield,ARMOURS)
 out.append("护甲：%s%s。"%[ARMOURS[arm]," %d"%d.armor if d.armor else ""])
 return out

func fighter_lines(k:int)->Array:
 var d:Dictionary=rules.units[k]
 var out:=[]
 if d.get("contract",false):out.append("雇佣兵，来自%s。"%HIRE_ORIGINS.get(d.origin,"营地") if site.k!=Ids.site("lordAltar")
  else "首领契约，来自%s。"%HIRE_ORIGINS.get(d.origin,"首领"))
 if k in Ids.heroes:out.append("英雄，只能有一位。阵亡后可在祭坛复活，保留等级和物品。")
 var words:String=ATTACKS[kind_of(d.attack,ATTACKS)]+"攻击，"+ARMOURS[kind_of(d.shield,ARMOURS)]
 if d.taunt>0:words+="，吸引 %s 米内的僵尸攻击自己"%measure(d.taunt)
 if d.crit>0:words+="，%d%% 几率造成 ×%s 暴击"%[roundi(d.crit*100.),measure(d.mul)]
 out.append(words+"。")
 if k==Ids.unit("priest"):out.append("每 %s 秒治疗 %s 米内生命比例最低的友军 %s 点，英雄减半。范围内阵亡的士兵不会尸变。"%[
  measure(rules.ministry.interval),measure(rules.ministry.radius),measure(rules.ministry.amount)])
 out.append("生命 %d，%s。"%[d.hp,weapon_line(d)])
 if d.get("cap",0)>0:out.append("最多 %d 名，含训练队列。"%d.cap)
 return out

func has_ready(k:int)->bool:
 return state.sites.any(func(b):return b.own and b.k==k and b.progress>=1.)

# What stands in the way, apart from money.
func barrier(d:Dictionary,k:int,build:bool)->String:
 if drafting and build:return ""
 for need in d.needs:
  if not has_ready(need):return "需要"+rules.buildings[need].name
 if build:
  if k==Ids.site("mercenaryCamp") and not state.contracts.camp:return "先占领一处招募据点"
  if k==Ids.site("lordAltar"):
   if not state.contracts.altar:return "先击败一名世界首领"
   if state.sites.any(func(b):return b.own and b.k==k):return "首领祭坛限建一座"
  if d.model.begins_with("mech-"):
   var tier:String=rules.sky.yard.works.filter(func(m):return m.site==d.uid)[0].tier
   if tier=="dragon" and not state.contracts.emperor:return "先击败野外的苍翼龙皇"
   if not state.contracts.works:return "先占领龙脊机械工坊"
   if tier=="high" and not state.contracts.shrine:return "先占领苍穹能源圣殿"
   if d.get("cap",0)>0 and state.sites.filter(func(b):return b.own and b.k==k).size()>=int( \
    d.cap):return "最多同时拥有 %d 座（含在建）"%int(d.cap)
  if rules.buildings[k].model.begins_with("spire-"):
   if d.cap==1 and not state.contracts.master:return "先击败万法之主"
   if not state.contracts.college:return "先占领大魔法学院"
   if d.get("cap",0)>0 and state.sites.filter(func(b):return b.own and b.k==k).size()>=int( \
    d.cap):return "最多建 %d 座"%int(d.cap)
  return ""
 var hall=state.console.workshops
 if hall==null or hall.kind!=site.k:return "请选择招募建筑"
 return hall.training.get(str(k),"")
