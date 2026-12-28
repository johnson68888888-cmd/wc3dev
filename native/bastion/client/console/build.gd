# The 4 × 4 card at the right: the building page with its tabs, a building's commands, the troops' orders.
extends "res://console/wards.gd"
# Core keys only. A building from a mod joins the group of its kind.
const GROUPS={"经济":["house","saw","well","dock","warehouse"],"军事":["barracks","altar","mercenaryCamp"],
 "防御":["wall","swall","tower","ballista","catapult","frost","gate"],"辅助":["shop","brazier"],"奇迹":["lordAltar"],
 "机械":["mech-cannon","storm-gun","sabot-gun","rocket-rack","thunder-spire","chain-spire","rail-lance","rain-battery","siege-launcher","dragon-wrath"],
 "电力":["steam-plant","storm-reactor","repair-station","overloader","shock-pylon","aegis-spire"],
 "奥术":["arcane-well","frost-obelisk","storm-obelisk","ember-obelisk","arcane-lance","arcane-barrier","doom-obelisk"],"常用":[]}
const FAVORITES=["house","saw","wall","swall","tower","ballista","barracks","altar","shop","brazier","frost","gate"]
const BUILD_LIMIT=15
const DIGITS=["1","2","3","4","5","6","7","8","9","0","[","]","\\",";","'"]
const SIGNS=["[","]","\\",";","'"]
const ORDER_ROWS=[["move","move","移动","走到目标点，路上不还手"],["stop","stop","停止","原地待命，射程内自动开火"],["hold","hold","保持","原地不动，只打射程内的敌人"],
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
 if kept.get("favorites") is Array:favorites=kept.favorites.filter(func(k):return k is String and (Ids.places.has("core:"+k) or Ids.places.has(k))).slice(0,BUILD_LIMIT)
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

func command_card()->void:
 if build_shown():
  build_card()
  return
 if state.orders.inspect!=null:return
 if state.count>0:
  for i in ORDER_ROWS.size():order_button(i)
  if picked_hero():skill_bar()
 elif site.k==Ids.site("shop") and site.progress>=1.:
  store_card()
  site_ops(site,4)
 else:
  var n:=0
  if site.progress>=1. or state.console.workshops!=null and state.console.workshops.ready>0:n=trade_card() if int(site.k) in [Ids.site("cc"),Ids.site("warehouse")] else hire_card()
  site_ops(site,n)

# ---- What can be built.
func build_card()->void:
 var list:=build_list()
 for i in list.size():command_icon(i,int(list[i]),true,DIGITS[i])
 if list.is_empty():
  tx("右键其他分类的建筑",DECK.get_center().x,740,12,DIM,body,true)
  tx("加入常用",DECK.get_center().x,758,12,DIM,body,true)
 if placing>=0 or not nothing_picked():
  order_cell(15,"leave","back","ESC",[{"t":"返回","key":"Esc"}])
 build_tabs()
var tastes_read:=false

# The towers of the court have a page only where its college stands, the machines where the works do.
func tabs()->Array:
 return GROUPS.keys().filter(func(t):return state.contracts.court if t=="奥术" else (state.contracts.forge if t in ["机械","电力"] else true))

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
  tx(names[i],box.get_center().x,box.get_center().y,14,LIGHT if on else (INK if box.has_point(pointer) else DIM),title,true)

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
  out.append(ATTACKS[kind_of(d.attack,ATTACKS)]+"攻击："+matrix_lines(kind_of(d.attack,ATTACKS))[0])
  out.append(matrix_lines(kind_of(d.attack,ATTACKS))[1])
 var gain:=[]
 if d.income[0]:gain.append("+%s 金"%measure(d.income[0]))
 if d.income[1]:gain.append("+%s 木"%measure(d.income[1]))
 if d.pop:out.append("+%d 人口。"%d.pop)
 if not gain.is_empty():out.append("每 %d 秒 %s。"%[rules.income," ".join(gain)])
 if k==Ids.site("saw"):out.append("%s 米内每 %s 棵树每 %d 秒 +1 木（最多 +%s）。"%[measure(d.saw[0]),measure(d.saw[2]),rules.income,measure(d.saw[3])])
 if k==Ids.site("barracks"):out.append("训练"+"、".join(d.train.map(func(u):return rules.units[u].name))+"。")
 if d.garrison>0:out.append("可驻军 %d 名。"%d.garrison)
 var arm:=kind_of(d.shield,ARMOURS)
 out.append("护甲：%s%s。"%[ARMOURS[arm]," %d"%d.armor if d.armor else ""])
 return out

func fighter_lines(k:int)->Array:
 var d:Dictionary=rules.units[k]
 var out:=[]
 if d.get("contract",false):out.append("雇佣兵，来自%s。"%HIRE_ORIGINS.get(d.origin,"营地") if site.k!=Ids.site("lordAltar") else "首领契约，来自%s。"%HIRE_ORIGINS.get(d.origin,"首领"))
 if k in Ids.heroes:out.append("英雄，只能有一位。阵亡后可在祭坛复活，保留等级和物品。")
 var words:String=ATTACKS[kind_of(d.attack,ATTACKS)]+"攻击，"+ARMOURS[kind_of(d.shield,ARMOURS)]
 if d.taunt>0:words+="，吸引 %s 米内的僵尸攻击自己"%measure(d.taunt)
 if d.crit>0:words+="，%d%% 几率造成 ×%s 暴击"%[roundi(d.crit*100.),measure(d.mul)]
 out.append(words+"。")
 if k==Ids.unit("priest"):out.append("每 %s 秒治疗 %s 米内生命比例最低的友军 %s 点，英雄减半。范围内阵亡的士兵不会尸变。"%[measure(rules.ministry.interval),measure(rules.ministry.radius),measure(rules.ministry.amount)])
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
   if d.get("cap",0)>0 and state.sites.filter(func(b):return b.own and b.k==k).size()>=int(d.cap):return "最多同时拥有 %d 座（含在建）"%int(d.cap)
  if rules.buildings[k].model.begins_with("spire-"):
   if d.cap==1 and not state.contracts.master:return "先击败万法之主"
   if not state.contracts.college:return "先占领大魔法学院"
   if d.get("cap",0)>0 and state.sites.filter(func(b):return b.own and b.k==k).size()>=int(d.cap):return "最多建 %d 座"%int(d.cap)
  return ""
 var hall=state.console.workshops
 if hall==null or hall.kind!=site.k:return "请选择招募建筑"
 return hall.training.get(str(k),"")

func command_icon(i:int,k:int,build:bool,key:="")->void:
 var d:Dictionary=rules.buildings[k] if build else rules.units[k]
 var id:=("build" if build else "train")+str(k)
 var revive:bool=not build and k in Ids.heroes and state.hero==k
 var cost:Dictionary=rules.champion.revive if revive else d
 var need:=barrier(d,k,build)
 var poor:bool=cost.gold>state.gold or cost.wood>state.wood
 # A building short of money can still be aimed, as on the web. Its price turns red.
 var live:=need=="" and (build or not poor)
 var on:=build and placing==k
 var help:=[]
 if cell(i).has_point(pointer):
  var h:={"t":("复活" if revive else "")+d.name,"key":key,"cost":[cost.gold,cost.wood,d.seconds,0 if build else d.pop],"lines":plan_lines(k) if build else fighter_lines(k)}
  if need!="":h.need=[need]
  elif poor:h.need=["资源不足"]
  if not build and state.console.workshops!=null and state.console.workshops.ready>1:
   h.foot="已选 %d 座同类建筑，每座各招募一名，按可用资源和队列依次执行"%state.console.workshops.ready
  if build:h.foot="右键移出常用" if favorites.has(plan_key(k)) else "右键加入常用"
  help=[h]
 var box:=open_cell(i,id,help,live,on)
 if build and not live:buttons.back()[1]="shut%d"%k
 var art:=portrait_art(build,k)
 tile(art[0],int(art[1]),int(art[2]),int(art[3]),box.grow(-1.),Color.WHITE if live else Color(.27,.27,.27))
 if not build:
  var waiting:int=site.queue.count(float(k))
  if waiting>0 and int(site.queue[0])==k:sweep(box.grow(-1.),1.-site.train)
  if waiting>1:rank_disc(box.end.x-10,box.end.y-10,str(waiting),8.)
 if poor and need=="":draw_rect(box.grow(-1.),Color(.45,.05,.02,.28))
 seal(box,"" if key in SIGNS else key,live,on)
 # The number face has no brackets, they would read as a one.
 if key in SIGNS:
  draw_rect(Rect2(box.position+Vector2(2,2),Vector2(12,12)),Color(0,0,0,.8))
  tx(key,box.position.x+8,box.position.y+7.5,9,INK,body,true)

# ---- A building: what it trains, then repair, upgrade, release and demolition packed after full rows.
func hire_card()->int:
 var troops:Array=[]
 if int(site.k) in Ids.halls:
  var list:=hire_factions()
  if not list.is_empty():troops=list[allegiance]
 else:troops=rules.buildings[site.k].train
 for i in mini(12,troops.size()):command_icon(i,int(troops[i]),false,key_of("train%d"%i) if i<4 else "")
 var n:=mini(12,troops.size())
 if n<12 and site.k==Ids.site("altar") and state.leader!=null:
  craft_cell(n)
  n+=1
 return ceili(n/4.)*4

func craft_cell(i:int)->void:
 var k:=Ids.hero_index(state.leader.k)
 var a:Dictionary=rules.stores.artifacts[k]
 var live:bool=state.leader.craft==null
 var lines:=artifact_lines(k)
 lines.push_front("英雄达到 %d 级，距已建成的祭坛不超过 %s 米"%[a.heroLv,measure(rules.stores.altarReach)])
 var h:={"t":"合成神器 · "+a.name,"cost":[a.gold,0],"lines":lines,"foot":"消耗 %d 枚升品石，现有 %d 枚"%[a.essence,state.items.mats[2]]}
 if not live:h.need=[state.leader.craft]
 var box:=open_cell(i,"craft",[h],live)
 artifact_icon(k,box.grow(-1.),live)
 seal(box,"",live)

# One good for the other at the keep and the warehouse.
func trade_card()->int:
 var rule:Dictionary=rules.storage.barter
 for i in 2:
  var wood:bool=i==1
  var gain:=floori(state.income[2 if wood else 3]*rule.lot/rule.rate)
  var give:int=gain*int(rule.rate)
  var need:=""
  if (state.gold if wood else state.wood)<give:need="资源不足"
  elif (state.wood if wood else state.gold)+gain>state.income[3 if wood else 2]:need="仓储已满"
  var box:=open_cell(i,"barter%d"%i,[{"t":"金换木" if wood else "木换金","cost":[give,0] if wood else [0,give],"need":[need] if need!="" else [],
   "lines":["立即换得 %d %s，%s 比 1。仓库越大，一次换得越多。"%[gain,"木" if wood else "金",measure(rule.rate)]]}],need=="")
  icon("wood" if wood else "gold",box.grow(-1.),need=="")
  seal(box,"",need=="")
 return 4

func wall_upgrade(b:Dictionary)->Dictionary:
 if b.k==Ids.site("wall"):return {"t":"升级","cost":rules.studies.wall,"lines":["木栅栏改建为石墙，相连的整段逐段升级（价格按段计）"]}
 if b.k==Ids.site("swall"):return {"t":"改城门","cost":rules.studies.gate,"lines":["连续三段完好石墙改建为城门，选中间一段"]}
 if b.k==Ids.site("frost") and state.console.workshops!=null and state.console.workshops.frost:
  return {"t":"凛冬","cost":rules.designs[b.k][0],"lines":["永久升级本塔，命中减速 40%%，耗时 %d 秒"%rules.studies.winter],"need":"" if has_ready(Ids.site("altar")) else "需要英雄祭坛"}
 return {}

func site_ops(b:Dictionary,from:=0)->void:
 var i:=from
 var halls=state.console.workshops
 if b.progress<1. and (halls==null or halls.ready==0) and state.console.selectedBill[0]==0:
  order_cell(i,"remove","demolish",key_of("remove"),[{"t":"取消","key":key_of("remove"),"lines":["取消施工，返还 %d%% 造价"%roundi(rules.build.cancelRefund*100.)]}])
  return
 var bill:Array=state.console.selectedBill
 if bill[0]>0:
  var need:=[]
  if bill[4]==0:need=["修理资源不足"]
  elif bill[1]>state.gold or bill[2]>state.wood:need=["只修理付得起的部分"]
  order_cell(i,"repair","repair",key_of("repair"),[{"t":"修理","key":key_of("repair"),"cost":[bill[1],bill[2]],
   "lines":["共 %d 处，含相连城墙。优先修理损伤最重的建筑。"%bill[0]],"need":need}],bill[4]>0)
  i+=1
 elif b.repair:
  order_cell(i,"repair","repair","",[{"t":"修理中","lines":["正在恢复生命"]}],false,true)
  sweep(cell(i).grow(-1.),1.-b.hp/b.max)
  i+=1
 if b.mech!=null and b.mech.power<0:i=switches(b.mech,i)
 var up:=wall_upgrade(b)
 if not up.is_empty():
  var c:Dictionary=up.cost
  var poor:bool=c.gold>state.gold or c.wood>state.wood
  var need:String=up.get("need","资源不足" if poor else "")
  if need=="" and poor:need="资源不足"
  order_cell(i,"upgrade","upgrade",key_of("upgrade"),[{"t":up.t,"key":key_of("upgrade"),"cost":[c.gold,c.wood],"lines":up.lines,"need":[need] if need!="" else []}],need=="")
  i+=1
 if not b.crew.is_empty():
  order_cell(i,"unload","unload","",[{"t":"全部撤出","lines":["驻军离开这座建筑"]}])
  i+=1
 if halls!=null and halls.canRemove:order_cell(i,"remove","demolish",key_of("remove"),[{"t":"拆除","key":key_of("remove"),"lines":["拆除建筑，返还 %d%% 造价"%roundi(rules.build.refund*100.)]}])

# The rush of an overloader, and the switch of whatever draws current.
func switches(m:Dictionary,i:int)->int:
 if m.driver:
  var o:Dictionary=rules.sky.yard.overload
  order_cell(i,"overload","status:overdrive","",[{"t":"超载","lines":["%s 米内的机械塔攻速提高 %d%%，持续 %s 秒"%[measure(o.r),roundi((o.rush-1.)*100.),measure(o.lasts)]],"need":[] if m.run else ["缺电"]}],m.run and m.cool<=0.,m.rush>0.)
  if m.cool>0.:sweep(cell(i).grow(-1.),m.cool/o.wait)
  i+=1
 order_cell(i,"current","status:switchedOff",key_of("upgrade"),[{"t":"启用" if m.off else "停用","key":key_of("upgrade"),"lines":["重新接入电力" if m.off else "停下来，把电让给别的机械设施"]}],true,m.off)
 return i+1

# The picked machines of one kind go on when any of them is off.
func flip()->bool:
 if site.is_empty() or site.get("mech")==null or site.mech.power>=0 or site.progress<1.:return false
 var own:=picked_sites()
 game.order({"op":"power","sites":own.map(func(b):return int(b.id)),"on":own.any(func(b):return b.mech.off)})
 return true

func picked_sites()->Array:
 var ids:PackedInt32Array=game.sim.chosen()
 return state.sites.filter(func(b):return b.own and b.k==site.k and b.mech!=null and (b.id==site.id or ids.find(int(b.id),2)>=0))

# ---- Orders.
func order_button(i:int)->void:
 var r:Array=ORDER_ROWS[i]
 var on:bool=intent==r[0] or r[0]=="hold" and state.unit!=null and state.count==1 and state.unit.hold
 order_cell(i,r[0],r[1],key_of(r[0]),[{"t":r[2],"key":key_of(r[0]),"lines":[r[3]]}],true,on)

func company_action(id:String)->bool:
 if id.begins_with("sort"):turn_tab(int(id.right(1)))
 elif id=="leave":
  game.controls.cancel()
  game.selection_tab()
 elif id.begins_with("shut"):pass
 elif id=="current":flip()
 elif id=="overload":
  for b in picked_sites():
   if b.mech.run and b.mech.cool<=0.:game.order({"op":"overload","site":int(b.id)})
 elif id.begins_with("recede"):game.order({"op":"cancel","site":int(game.s.selected),"slot":int(id.substr(6))})
 elif id.begins_with("kind"):
  var k:=int(id.substr(4))
  if Input.is_key_pressed(KEY_CTRL):game.order({"op":"filter","k":k})
  else:
   active_kind=k
   var data:=roster()
   for j in range(0,data.size(),ROLL):
    if int(data[j+1])==k:
     roll_row=floori(j/float(ROLL*PER))
     break
 elif id.begins_with("member"):
  var who:=int(id.substr(6))
  if Input.is_key_pressed(KEY_CTRL):
   var data:=roster()
   for j in range(0,data.size(),ROLL):
    if int(data[j])==who:game.order({"op":"filter","k":int(data[j+1])})
  else:game.order({"op":"pick","id":who,"add":Input.is_key_pressed(KEY_SHIFT)})
 elif id.begins_with("barter"):game.order({"op":"barter","wood":id=="barter1"})
 elif id=="seek_altar":next_site(id,func(b):return b.k==Ids.site("altar"))
 else:return super(id)
 return true

# Right clicks and the wheel over the console. Input asks before it reads them as orders for the field.
func secondary(id:String,e:InputEventMouseButton)->bool:
 if e.button_index==MOUSE_BUTTON_WHEEL_UP or e.button_index==MOUSE_BUTTON_WHEEL_DOWN:
  return scroll(e.position,-1 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1)
 if e.button_index!=MOUSE_BUTTON_RIGHT:return false
 for head in ["build","shut"]:
  if id.begins_with(head):
   toggle_favorite(int(id.trim_prefix(head)))
   queue_redraw()
   return true
 return false

# Keys that belong to the console alone.
func console_key(e:InputEventKey)->bool:
 var act:Callable=game.controls.action
 match e.keycode:
  KEY_ENTER,KEY_KP_ENTER:act.call("messages")
  KEY_TAB:
   # The open building page comes before the kinds of a mixed company.
   if build_shown() or placing>=0:turn_tab(tabs().find(build_tab)+(-1 if e.shift_pressed else 1))
   elif game.s.count>1:
    var list:Array=game.s.console.parties
    var i:=0
    for j in list.size():
     if int(list[j].k)==active_kind:i=j
    if not list.is_empty():active_kind=int(list[posmod(i+(-1 if e.shift_pressed else 1),list.size())].k)
   else:return false
  _:return false
 queue_redraw()
 return true

# The building a digit asks for on the open page, or -1.
func build_at(i:int)->int:
 var list:=build_list()
 return int(list[i]) if i<list.size() else -1

func ask_build(k:int)->void:
 var need:=barrier(rules.buildings[k],k,true)
 if need=="":game.controls.action("build%d"%k)
 else:say(need,"warn")
