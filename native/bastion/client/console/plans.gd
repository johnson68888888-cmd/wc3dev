# Building categories, favourites and command descriptions.
extends "res://console/wards.gd"

# Core keys only. A building from a mod joins the group of its kind.
@onready var TAB_NAMES:={"economy":tr("经济"),"army":tr("军事"),"defense":tr("防御"),"support":tr("辅助"),
 "wonder":tr("奇迹"),"machines":tr("机械"),"power":tr("电力"),"arcane":tr("奥术"),"favorites":tr("常用")}
const GROUPS={"economy":["house","saw","well","dock","warehouse"],"army":["barracks","altar","mercenaryCamp"],
 "defense":["wall","swall","tower","ballista","catapult","frost","gate"],"support":["shop","brazier"],
  "wonder":["lordAltar"],
 "machines":["mech-cannon","storm-gun","sabot-gun","rocket-rack","thunder-spire","chain-spire","rail-lance",
  "rain-battery",
  "siege-launcher","dragon-wrath"],
 "power":["steam-plant","storm-reactor","repair-station","overloader","shock-pylon","aegis-spire"],
 "arcane":["arcane-well","frost-obelisk","storm-obelisk","ember-obelisk","arcane-lance","arcane-barrier",
  "doom-obelisk"],"favorites":[]}
const FAVORITES=["house","saw","wall","swall","tower","ballista","barracks","altar","shop","brazier","frost","gate"]
const BUILD_LIMIT=15
const DIGITS=["1","2","3","4","5","6","7","8","9","0","[","]","\\",";","'"]
const SIGNS=["[","]","\\",";","'"]
@onready var ORDER_ROWS:=[["move","move",tr("移动"),tr("走到目标点，路上不还手")],["stop","stop",tr("停止"),tr("原地待命，射程内自动开火")],
 ["hold","hold",tr("保持"),
 tr("原地不动，只打射程内的敌人")],
 ["assault","attack",tr("攻击"),tr("点地面：攻击移动，遇敌停下射击；点敌人：只打它")],["patrol","patrol",tr("巡逻"),tr("在当前位置和目标点之间来回，遇敌开火")]]
const TASTES="user://console.json"
var build_tab:="favorites":
 set(key):
  # Older console preferences and the court QA send a source label.
  if GROUPS.has(key):build_tab=key
  else:
   var id=TAB_NAMES.find_key(tr(key))
   build_tab=id if id!=null else "favorites"
var favorites:=[]

func load_tastes()->void:
 tastes_read=true
 favorites=FAVORITES.duplicate()
 if game.qa or not FileAccess.file_exists(TASTES):return
 var kept=JSON.parse_string(FileAccess.get_file_as_string(TASTES))
 if not kept is Dictionary:return
 if kept.get("favorites") is Array:favorites=kept.favorites.filter(func(k):return k is String \
  and (Ids.places.has("core:"+k) or Ids.places.has(k))).slice(0,BUILD_LIMIT)
 if kept.get("tab") is String:build_tab=kept.tab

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
 if not build_tab in tabs():build_tab="favorites"
 var out:=[]
 for key in favorites if build_tab=="favorites" else GROUPS[build_tab]:
  if plan_id(key)>=0:out.append(plan_id(key))
 if build_tab!="favorites":
  for k in Ids.plans:
   if rules.buildings[k].uid.begins_with("core:"):continue
   var kind:=fort_kind(k,rules.buildings[k])
   if ("defense" if kind=="wall" else kind)==build_tab:out.append(k)
 return out.slice(0,BUILD_LIMIT)


func nothing_picked()->bool:
 return state.count==0 and site.is_empty() and state.orders.inspect==null

func build_shown()->bool:
 return tab==0 or nothing_picked()

var tastes_read:=false

# The towers of the court have a page only where its college stands, the machines where the works do.
func tabs()->Array:
 return GROUPS.keys().filter(func(t):return state.contracts.court if t=="arcane" else (state.contracts.forge \
  if t in ["machines","power"] else true))

func build_tabs()->void:
 var x:=1543. if Words.english else 1547.
 var w:=minf(73.,wide-at.x-x-(1. if Words.english else 5.))
 var names:=tabs()
 var gap:=minf(43.3,260./names.size())
 for i in names.size():
  var box:=Rect2(x,639.+gap*i,w,gap-5.3)
  var on:bool=names[i]==build_tab
  var tab_label:String=TAB_NAMES[names[i]]
  note("sort%d"%i,box,[{"t":tr("{0}建筑").format([tab_label]),"key":"Tab",
   "lines":[tr("点击切换分类，或按 Tab / Shift+Tab 循环切页（会记住上次分类）")]}])
  plate(box,box.has_point(pointer),on)
  caption(tab_label,box,14,LIGHT if on else (INK if box.has_point(pointer) else DIM),
   body if Words.english else title)

func turn_tab(i:int)->void:
 build_tab=tabs()[posmod(i,tabs().size())]
 keep_tastes()
 if placing>=0:game.controls.cancel(true)
 tab=0

func toggle_favorite(k:int)->void:
 var key:=plan_key(k)
 var name_text:String=rules.buildings[k].name
 if favorites.has(key):
  if placing==k and build_tab=="favorites":game.controls.cancel()
  favorites.erase(key)
  say(tr("{0}已移出常用").format([name_text]))
 elif favorites.size()>=BUILD_LIMIT:
  say(tr("常用已满，请先移出一项"),"warn")
  return
 else:
  favorites.append(key)
  say(tr("{0}已加入常用").format([name_text]))
 keep_tastes()

func plan_lines(k:int)->Array:
 var d:Dictionary=rules.buildings[k]
 var out:=[]
 if d.note!="":out.append(d.note)
 if d.damage>0:
  out.append(weapon_line(d)+tr("。"))
  out.append(tr("{0}攻击：{1}").format([ATTACKS[kind_of(d.attack,ATTACKS)],versus(kind_of(d.attack,ATTACKS))[0]]))
  out.append(versus(kind_of(d.attack,ATTACKS))[1])
 var gain:=[]
 if d.income[0]:gain.append(tr("+{0} 金").format([measure(d.income[0])]))
 if d.income[1]:gain.append(tr("+{0} 木").format([measure(d.income[1])]))
 if d.pop:out.append(tr("+{0} 人口。").format([int(d.pop)]))
 if not gain.is_empty():out.append(tr("每 {0} 秒 {1}。").format([int(rules.income)," ".join(gain)]))
 if k==Ids.site("saw"):out.append(tr("{0} 米内每 {1} 棵树每 {2} 秒 +1 木（最多 +{3}）。").format([
  measure(d.saw[0]),measure(d.saw[2]),int(rules.income),measure(d.saw[3])]))
 if k==Ids.site("barracks"):out.append(tr("训练{0}。").format([
  (tr("、").join(d.train.map(func(u):return rules.units[u].name)))]))
 if d.garrison>0:out.append(tr("可驻军 {0} 名。").format([int(d.garrison)]))
 var arm:=kind_of(d.shield,ARMOURS)
 out.append(tr("护甲：{0}{1}。").format([ARMOURS[arm]," %d"%d.armor if d.armor else ""]))
 return out

func fighter_lines(k:int)->Array:
 var d:Dictionary=rules.units[k]
 var out:=[]
 if d.get("contract",false):out.append(tr("雇佣兵，来自{0}。").format([HIRE_ORIGINS.get(d.origin,
  tr("营地"))]) if site.k!=Ids.site("lordAltar")
  else tr("首领契约，来自{0}。").format([HIRE_ORIGINS.get(d.origin,tr("首领"))]))
 if k in Ids.heroes:out.append(tr("英雄，只能有一位。阵亡后可在祭坛复活，保留等级和物品。"))
 var words:String=tr("{0}攻击，{1}").format([ATTACKS[kind_of(d.attack,ATTACKS)],ARMOURS[kind_of(d.shield,ARMOURS)]])
 if d.taunt>0:words+=tr("，吸引 {0} 米内的僵尸攻击自己").format([measure(d.taunt)])
 if d.crit>0:words+=tr("，{0}% 几率造成 ×{1} 暴击").format([roundi(d.crit*100.),measure(d.mul)])
 out.append(words+tr("。"))
 if k==Ids.unit("priest"):out.append(tr("每 {0} 秒治疗 {1} 米内生命比例最低的友军 {2} 点，英雄减半。范围内阵亡的士兵不会尸变。").format([
  measure(rules.ministry.interval),measure(rules.ministry.radius),measure(rules.ministry.amount)]))
 out.append(tr("生命 {0}，{1}。").format([int(d.hp),weapon_line(d)]))
 if d.get("cap",0)>0:out.append(tr("最多 {0} 名，含训练队列。").format([int(d.cap)]))
 return out

func has_ready(k:int)->bool:
 return state.sites.any(func(b):return b.own and b.k==k and b.progress>=1.)

# What stands in the way, apart from money.
func barrier(d:Dictionary,k:int,build:bool)->String:
 if drafting and build:return ""
 for need in d.needs:
  if not has_ready(need):return tr("需要{0}").format([rules.buildings[need].name])
 if build:
  if k==Ids.site("mercenaryCamp") and not state.contracts.camp:return tr("先占领一处招募据点")
  if k==Ids.site("lordAltar"):
   if not state.contracts.altar:return tr("先击败一名世界首领")
   if state.sites.any(func(b):return b.own and b.k==k):return tr("首领祭坛限建一座")
  if d.model.begins_with("mech-"):
   var tier:String=rules.sky.yard.works.filter(func(m):return m.site==d.uid)[0].tier
   if tier=="dragon" and not state.contracts.emperor:return tr("先击败野外的苍翼龙皇")
   if not state.contracts.works:return tr("先占领龙脊机械工坊")
   if tier=="high" and not state.contracts.shrine:return tr("先占领苍穹能源圣殿")
   if d.get("cap",0)>0 and state.sites.filter(func(b):return b.own and b.k==k).size()>=int( \
    d.cap):return tr("最多同时拥有 {0} 座（含在建）").format([int(d.cap)])
  if rules.buildings[k].model.begins_with("spire-"):
   if d.cap==1 and not state.contracts.master:return tr("先击败万法之主")
   if not state.contracts.college:return tr("先占领大魔法学院")
   if d.get("cap",0)>0 and state.sites.filter(func(b):return b.own and b.k==k).size()>=int( \
    d.cap):return tr("最多建 {0} 座").format([int(d.cap)])
  return ""
 var hall=state.console.workshops
 if hall==null or hall.kind!=site.k:return tr("请选择招募建筑")
 return tr(hall.training.get(str(k),""))
