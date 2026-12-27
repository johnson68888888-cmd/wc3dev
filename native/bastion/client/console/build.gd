# The 4 × 4 card at the right: the building page with its tabs, a building's commands, the troops' orders.
extends "res://console/cards.gd"
# Core keys only. A building from a mod joins the group of its kind.
const GROUPS={"经济":["house","saw","well","dock","warehouse"],"军事":["barracks","altar","mercenaryCamp"],
 "防御":["wall","swall","tower","ballista","catapult","frost","gate"],"辅助":["shop","brazier"],"奇迹":["lordAltar"],"常用":[]}
const FAVORITES=["house","saw","wall","swall","tower","ballista","barracks","altar","shop","brazier","frost","gate"]
const BUILD_LIMIT=15
const DIGITS=["1","2","3","4","5","6","7","8","9","0","[","]","\\",";","'"]
const DIGIT_KEYS=[KEY_1,KEY_2,KEY_3,KEY_4,KEY_5,KEY_6,KEY_7,KEY_8,KEY_9,KEY_0,KEY_BRACKETLEFT,KEY_BRACKETRIGHT,KEY_BACKSLASH,KEY_SEMICOLON,KEY_APOSTROPHE]
const SIGNS=["[","]","\\",";","'"]
const HIRE_KEYS=["Z","X","G","Y"]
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
 var out:=[]
 for key in favorites if build_tab=="常用" else GROUPS[build_tab]:
  if plan_id(key)>=0:out.append(plan_id(key))
 if build_tab!="常用":
  for k in Ids.plans:
   if rules.buildings[k].uid.begins_with("core:"):continue
   if FAMILY[fort_kind(k,rules.buildings[k])]==build_tab:out.append(k)
 return out.slice(0,BUILD_LIMIT)
const FAMILY={"城墙":"防御","防御建筑":"防御","军事建筑":"军事","经济建筑":"经济","奇迹建筑":"奇迹","辅助建筑":"辅助"}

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
  if site.progress>=1.:n=trade_card() if int(site.k) in [Ids.site("cc"),Ids.site("warehouse")] else hire_card()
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

func build_tabs()->void:
 var x:=1547.
 var w:=minf(73.,wide-at.x-x-5.)
 var names:=GROUPS.keys()
 for i in names.size():
  var box:=Rect2(x,639.+43.3*i,w,38.)
  var on:bool=names[i]==build_tab
  note("sort%d"%i,box,[{"t":names[i]+"建筑","key":"Tab","lines":["点击切换分类，或按 Tab / Shift+Tab 循环切页（会记住上次分类）"]}])
  plate(box,box.has_point(pointer),on)
  tx(names[i],box.get_center().x,box.get_center().y,14,LIGHT if on else (INK if box.has_point(pointer) else DIM),title,true)

func turn_tab(i:int)->void:
 build_tab=GROUPS.keys()[posmod(i,GROUPS.size())]
 keep_tastes()
 if placing>=0:game.controls.cancel()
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
func barrier(d:Dictionary,k:int,build:bool,revive:bool)->String:
 for need in d.needs:
  if not has_ready(need):return "需要"+rules.buildings[need].name
 if build:
  if k==Ids.site("mercenaryCamp") and not state.contracts.camp:return "先占领一处招募据点"
  if k==Ids.site("lordAltar"):
   if not state.contracts.altar:return "先击败一名世界首领"
   if state.sites.any(func(b):return b.own and b.k==k):return "首领祭坛限建一座"
  return ""
 if site.busy:return "正在研究科技"
 if d.get("contract",false) and float(k) in state.contracts.capped:return "已达招募上限"
 if k in Ids.heroes:
  if state.hero!=null and (not revive or state.leader.id>0):return "本局只能召唤一名英雄"
  if state.sites.any(func(b):return b.own and b.k==Ids.site("altar") and not b.queue.is_empty()):return "正在召唤英雄"
 if site.queue.size()>=rules.build.queue:return "训练队列已满"
 return "人口不足" if state.pop[0]+d.pop>state.pop[1] else ""

func command_icon(i:int,k:int,build:bool,key:="")->void:
 var d:Dictionary=rules.buildings[k] if build else rules.units[k]
 var id:=("build" if build else "train")+str(k)
 var revive:bool=not build and k in Ids.heroes and state.hero==k
 var cost:Dictionary=rules.champion.revive if revive else d
 var need:=barrier(d,k,build,revive)
 var poor:bool=cost.gold>state.gold or cost.wood>state.wood
 # A building short of money can still be aimed, as on the web. Its price turns red.
 var live:=need=="" and (build or not poor)
 var on:=build and placing==k
 var help:=[]
 if cell(i).has_point(pointer):
  var h:={"t":("复活" if revive else "")+d.name,"key":key,"cost":[cost.gold,cost.wood,d.seconds,0 if build else d.pop],"lines":plan_lines(k) if build else fighter_lines(k)}
  if need!="":h.need=[need]
  elif poor:h.need=["资源不足"]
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
 for i in mini(12,troops.size()):command_icon(i,int(troops[i]),false,HIRE_KEYS[i] if i<HIRE_KEYS.size() else "")
 return ceili(mini(12,troops.size())/4.)*4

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
 if b.k==Ids.site("frost") and not b.tier and not b.winter:
  return {"t":"凛冬","cost":rules.designs[b.k][0],"lines":["永久升级本塔，命中减速 40%%，耗时 %d 秒"%rules.studies.winter],"need":"" if has_ready(Ids.site("altar")) else "需要英雄祭坛"}
 return {}

func site_ops(b:Dictionary,from:=0)->void:
 var i:=from
 if b.progress<1.:
  order_cell(i,"remove","demolish",key_of("remove"),[{"t":"取消","key":key_of("remove"),"lines":["取消施工，返还 %d%% 造价"%roundi(rules.build.cancelRefund*100.)]}])
  return
 if b.hp<b.max:
  var cost:=mend_cost(b)
  var poor:bool=cost[0]>state.gold or cost[1]>state.wood
  if b.repair:
   order_cell(i,"repair","repair","",[{"t":"修理中","lines":["正在恢复生命"]}],false,true)
   sweep(cell(i).grow(-1.),1.-b.hp/b.max)
  else:order_cell(i,"repair","repair",key_of("repair"),[{"t":"修理","key":key_of("repair"),"cost":cost,"lines":["修复到满血"],"need":["资源不足"] if poor else []}],not poor)
  i+=1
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
 if b.k!=Ids.site("cc"):order_cell(i,"remove","demolish",key_of("remove"),[{"t":"拆除","key":key_of("remove"),"lines":["拆除建筑，返还 %d%% 造价"%roundi(rules.build.refund*100.)]}])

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

# The web's keys, until the settings page's table reads them. Nothing calls this once `key_text` exists.
func web_key(e:InputEventKey)->bool:
 var act:Callable=game.controls.action
 if e.keycode==KEY_PERIOD and e.shift_pressed:
  act.call("idle_all")
  return true
 if e.ctrl_pressed or e.shift_pressed:return false
 var own:bool=not site.is_empty() and game.s.count==0
 match e.keycode:
  KEY_F2:act.call("all")
  KEY_SPACE:act.call("alert")
  KEY_QUOTELEFT:act.call("pause")
  KEY_F:act.call("locate")
  KEY_T:act.call("repair")
  KEY_K:act.call("save")
  KEY_L:act.call("load")
  KEY_PERIOD:act.call("idle")
  KEY_U when own:act.call("upgrade")
  KEY_DELETE when own:act.call("remove")
  KEY_Z,KEY_X,KEY_G,KEY_Y when own and tab==1:
   var into:=cell([KEY_Z,KEY_X,KEY_G,KEY_Y].find(e.keycode)).get_center()
   var hire:=hit(into+Vector2((wide-1600.)*.5,tall-900.).round())
   if not hire.begins_with("train"):return false
   act.call(hire)
  _:return false
 return true

# Keys that belong to the console alone.
func console_key(e:InputEventKey)->bool:
 if not has_method("key_text") and web_key(e):return true
 var act:Callable=game.controls.action
 match e.keycode:
  KEY_ENTER,KEY_KP_ENTER:act.call("messages")
  KEY_TAB:
   if game.s.count>1:
    var list:Array=game.s.console.parties
    var i:=0
    for j in list.size():
     if int(list[j].k)==active_kind:i=j
    active_kind=int(list[posmod(i+(-1 if e.shift_pressed else 1),list.size())].k)
   elif build_shown():turn_tab(GROUPS.keys().find(build_tab)+(-1 if e.shift_pressed else 1))
   else:return false
  _:
   if e.keycode==KEY_SPACE and e.shift_pressed:act.call("roam")
   else:
    var i:=DIGIT_KEYS.find(e.keycode)
    if i<0 or e.ctrl_pressed or not build_shown() or i>=build_list().size():return false
    # A squad on this digit comes first.
    if i<9 and game.s.orders.groups[i]>0:return false
    var k:int=build_list()[i]
    var need:=barrier(rules.buildings[k],k,true,false)
    if need=="":act.call("build%d"%k)
    else:say(need,"warn")
 queue_redraw()
 return true
