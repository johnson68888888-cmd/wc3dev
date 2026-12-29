# The 4 × 4 card at the right: the building page with its tabs, a building's commands, the troops' orders.
extends "res://console/plans.gd"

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
  if site.progress>=1. or state.console.workshops!=null and state.console.workshops.ready>0:n=trade_card() if int(
   site.k) in [Ids.site("cc"),Ids.site("warehouse")] else hire_card()
  site_ops(site,n)

# ---- What can be built.
func build_card()->void:
 var list:=build_list()
 for i in list.size():command_icon(i,int(list[i]),true,DIGITS[i])
 if list.is_empty():
  tx(tr("右键其他分类的建筑"),DECK.get_center().x,740,12,DIM,body,true)
  tx(tr("加入常用"),DECK.get_center().x,758,12,DIM,body,true)
 if placing>=0 or not nothing_picked():
  order_cell(15,"leave","back","ESC",[{"t":tr("返回"),"key":"Esc"}])
 build_tabs()
func command_icon(i:int,k:int,build:bool,key:="")->void:
 var d:Dictionary=rules.buildings[k] if build else rules.units[k]
 var id:=("build" if build else "train")+str(k)
 var revive:bool=not build and k in Ids.heroes and state.hero==k
 var cost:Dictionary=training_price(k) if not build else d
 var need:=barrier(d,k,build)
 var poor:bool=cost.gold>state.gold or cost.wood>state.wood
 # A building short of money can still be aimed, as on the web. Its price turns red.
 var live:=need=="" and (build or not poor)
 var on:=build and placing==k
 var help:=[]
 if cell(i).has_point(pointer):
  var h:={"t":tr("复活{0}").format([d.name]) if revive else d.name,"key":key,"cost":[cost.gold,cost.wood,
   d.seconds,0 if build else d.pop],
   "lines":plan_lines(k) if build else fighter_lines(k)}
  if need!="":h.need=[need]
  elif poor:h.need=[tr("资源不足")]
  if not build and state.console.workshops!=null and state.console.workshops.ready>1:
   h.foot=tr("已选 {0} 座同类建筑，每座各招募一名，按可用资源和队列依次执行").format([int(state.console.workshops.ready)])
  if not build and batchable(k):h.lines.append(tr("Shift 点击：每座最多招募 {0} 名").format([BATCH]))
  if build:h.foot=tr("右键移出常用") if favorites.has(plan_key(k)) else tr("右键加入常用")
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
 lines.push_front(tr("英雄达到 {0} 级，距已建成的祭坛不超过 {1} 米").format([int(a.heroLv),measure(rules.stores.altarReach)]))
 var h:={"t":tr("合成神器 · {0}").format([a.name]),"cost":[a.gold,0],"lines":lines,
  "foot":tr("消耗 {0} 枚升品石，现有 {1} 枚").format([int(a.essence),int(state.items.mats[2])])}
 if not live:h.need=[tr(state.leader.craft)]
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
  if (state.gold if wood else state.wood)<give:need=tr("资源不足")
  elif (state.wood if wood else state.gold)+gain>state.income[3 if wood else 2]:need=tr("仓储已满")
  var box:=open_cell(i,"barter%d"%i,[{"t":tr("金换木") if wood else tr("木换金"),"cost":[give,0] if wood else [0,give],
   "need":[need] if need!="" else [],
   "lines":[tr("立即换得 {0} {1}，{2} 比 1。仓库越大，一次换得越多。").format([int(gain),tr("木") if wood else tr("金"),
    measure(rule.rate)])]}],need=="")
  icon("wood" if wood else "gold",box.grow(-1.),need=="")
  seal(box,"",need=="")
 return 4

func wall_upgrade(b:Dictionary)->Dictionary:
 if b.k==Ids.site("wall"):return {"t":tr("升级"),"cost":rules.studies.wall,"lines":[tr("木栅栏改建为石墙，相连的整段逐段升级（价格按段计）")]}
 if b.k==Ids.site("swall"):return {"t":tr("改城门"),"cost":rules.studies.gate,"lines":[tr("连续三段完好石墙改建为城门，选中间一段")]}
 if b.k==Ids.site("frost") and state.console.workshops!=null and state.console.workshops.frost:
  return {"t":tr("凛冬"),"cost":rules.designs[b.k][0],"lines":[tr("永久升级本塔，命中减速 40%，耗时 {0} 秒").format([
   int(rules.studies.winter)])],
   "need":"" if has_ready(Ids.site("altar")) else tr("需要英雄祭坛")}
 return {}

func site_ops(b:Dictionary,from:=0)->void:
 var i:=from
 var halls=state.console.workshops
 if b.progress<1. and (halls==null or halls.ready==0) and state.console.selectedBill[0]==0:
  order_cell(i,"remove","demolish",key_of("remove"),[{"t":tr("取消"),"key":key_of("remove"),
   "lines":[tr("取消施工，返还 {0}% 造价").format([roundi(rules.build.cancelRefund*100.)])]}])
  return
 var bill:Array=state.console.selectedBill
 if bill[0]>0:
  var need:=[]
  if bill[4]==0:need=[tr("修理资源不足")]
  elif bill[1]>state.gold or bill[2]>state.wood:need=[tr("只修理付得起的部分")]
  order_cell(i,"repair","repair",key_of("repair"),[{"t":tr("修理"),"key":key_of("repair"),"cost":[bill[1],bill[2]],
   "lines":[tr("共 {0} 处，含相连城墙。优先修理损伤最重的建筑。").format([int(bill[0])])],"need":need}],bill[4]>0)
  i+=1
 elif b.repair:
  order_cell(i,"repair","repair","",[{"t":tr("修理中"),"lines":[tr("正在恢复生命")]}],false,true)
  sweep(cell(i).grow(-1.),1.-b.hp/b.max)
  i+=1
 if b.mech!=null and b.mech.power<0:i=switches(b.mech,i)
 var up:=wall_upgrade(b)
 if not up.is_empty():
  var c:Dictionary=up.cost
  var poor:bool=c.gold>state.gold or c.wood>state.wood
  var need:String=up.get("need",tr("资源不足") if poor else "")
  if need=="" and poor:need=tr("资源不足")
  order_cell(i,"upgrade","upgrade",key_of("upgrade"),[{"t":up.t,"key":key_of("upgrade"),"cost":[c.gold,c.wood],
   "lines":up.lines,"need":[need] if need!="" else []}],need=="")
  i+=1
 if not b.crew.is_empty():
  order_cell(i,"unload","unload","",[{"t":tr("全部撤出"),"lines":[tr("驻军离开这座建筑")]}])
  i+=1
 if halls!=null and halls.canRemove:order_cell(i,"remove","demolish",key_of("remove"),
  [{"t":tr("拆除"),"key":key_of("remove"),"lines":[tr("拆除建筑，返还 {0}% 造价").format([roundi(rules.build.refund*100.)])]}])

# The rush of an overloader, and the switch of whatever draws current.
func switches(m:Dictionary,i:int)->int:
 if m.driver:
  var o:Dictionary=rules.sky.yard.overload
  var reason:=[]
  if not m.run:reason.append(tr("已停用") if m.off else tr("缺电"))
  if m.cool>0.:reason.append(tr("冷却 {0} 秒").format(["%.1f"%m.cool]))
  order_cell(i,"overload","status:overdrive","",[{"t":tr("超载"),"lines":[tr("{0} 米内的机械塔攻速提高 {1}%，持续 {2} 秒").format([
   measure(o.r),roundi((o.rush-1.)*100.),measure(o.lasts)])],"need":reason}],
   m.run and m.cool<=0.,m.rush>0.)
  if m.cool>0.:sweep(cell(i).grow(-1.),m.cool/o.wait)
  i+=1
 order_cell(i,"current","status:switchedOff",key_of("upgrade"),[{"t":tr("启用") if m.off else tr("停用"),
  "key":key_of("upgrade"),
  "lines":[tr("重新接入电力") if m.off else tr("停下来，把电让给别的机械设施")]}],true,m.off)
 return i+1

# The picked machines of one kind go on when any of them is off.
func flip()->bool:
 if site.is_empty() or site.get("mech")==null or site.mech.power>=0 or site.progress<1.:return false
 var own:=picked_sites()
 game.order({"op":"power","sites":own.map(func(b):return int(b.id)),"on":own.any(func(b):return b.mech.off)})
 return true

func picked_sites()->Array:
 var ids:PackedInt32Array=game.sim.chosen()
 return state.sites.filter(func(b):return b.own and b.k==site.k and b.mech!=null and (b.id==site.id \
  or ids.find(int(b.id),2)>=0))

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
 elif id.begins_with("recede"):game.order({"op":"cancel","site":int(site.id),"slot":int(id.substr(6))})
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
 if e.button_index==MOUSE_BUTTON_LEFT and e.shift_pressed and id.begins_with("train"):
  var k:=int(id.substr(5))
  if batchable(k):
   recruit_batch(k)
   return true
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
