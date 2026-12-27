# Campaign HUD. All commands are dispatched through the controller, including hotkeys.
extends "res://tactics/company.gd"
const SPEEDS=[.5,1.,2.,3.,5.]
var tab:=0
var snap:=Vector2.ZERO
var denied:=""
var drag:=false
var origin:=Vector2.ZERO
var ping:=Vector2.ZERO
var ping_until:=0

var draw_us:=0
var panel_us:=0

func _draw()->void:
 var started:=Time.get_ticks_usec()
 buttons.clear()
 tip=[]
 begin()
 if game.mode=="menu":
  if page_open!="":launcher_page()
  elif sheet_open:chart_panel()
  else:menu()
  if sheet!="":modal()
 elif game.mode=="loading":
  loading_page()
 else:
  state=game.s
  map_view=game.world
  rules=map_view.rules
  site=game.selected()
  if clear_view and not game.dialog and not academy:return
  ground_marks()
  order_marks()
  if placing<0 and not drag:outpost_marks()
  drops()
  cast_titles()
  target_marks()
  if not state.company.watch:
   left_side()
   hero_tag()
   supplies()
  top()
  console_bar()
  seat(0,0)
  field_calls()
  allies_panel()
  var panel_start:=Time.get_ticks_usec()
  siege_bar()
  panel_us=Time.get_ticks_usec()-panel_start
  deputy_controls()
  bag_panel()
  gift_panel()
  school_panel()
  if game.dialog:modal()
 feedback()
 draw_us=Time.get_ticks_usec()-started
 seat(0,0)

func ground_marks()->void:
 for b in state.sites:
  var d:=plan_for(b.k,b.tier)
  var p:=Vector2(b.x,b.z)
  var live:bool=b.progress>=1.
  if b.id==state.selected:outline(p,dims(d,b.vertical),LIGHT)
  if not live or b.hp<b.max or b.id==state.selected:
   var pt:Vector2=map_view.pixel(p,d.height*(.19+.81*b.progress)+.34)
   bar(Rect2(pt.x-41,pt.y,82,9),b.hp/b.max if live else b.progress,(Prefs.tint("good") if b.own else BLUE if b.ally else Prefs.tint("bad")) if live else WARM)
  if b.id==state.selected and b.rally!=null:
   var end:Vector2=map_view.pixel(Vector2(b.rally[0],b.rally[1]))
   draw_dashed_line(map_view.pixel(p),end,GOLD,2.)
   jewel(end.x,end.y,7,LIGHT)
 if placing>=0:
  var msg:=preview_wall(snap,placing,denied)
  var x:=clampf(pointer.x,160.,wide-160.)
  var y:=clampf(pointer.y+46,100.,tall-310.)
  draw_rect(Rect2(x-135,y-18,270,36),Color("#0e0b09ed"))
  tx(msg,x,y,16,UP if denied.is_empty() else EMBER,body,true)
 if drag:
  var rec:=Rect2(origin,pointer-origin).abs()
  draw_rect(rec,Color("#a3e2a82b"))
  draw_rect(rec,UP,false,1.)
 var t:float=(ping_until-Time.get_ticks_msec())/550.
 if t>0.:draw_arc(map_view.pixel(ping),7.+t*17.,0.,TAU,36,EMBER if hostile_ping else UP,2.,true)

func resource(x:float,key:String,value:String,extra:String,w:float,help:Array)->void:
 icon(key,Rect2(x,6,25,25))
 tx(value,x+30,18.5,17,INK,numbers)
 if extra!="":tx(extra,x+34+width_of(value,17,numbers),19,11,UP,numbers)
 note("block",Rect2(x-4,0,w,37),help)

func notice(words:String,y:float,n:int,col:Color)->void:
 var w:=width_of(words,n,title)*.5+40.
 across(Rect2(800.-w,y-n,w,n*2.),Color(.03,.025,.02,0.),Color(.03,.025,.02,.72))
 across(Rect2(800.,y-n,w,n*2.),Color(.03,.025,.02,.72),Color(.03,.025,.02,0.))
 tx(words,800,y,n,col,title,true)

func top()->void:
 left_side()
 strip(8,592)
 var drill:bool=state.heavy or state.matchup>0
 resource(24,"gold",str(int(state.gold)),"+%d"%state.income[0],116,["金币","每 %d 秒增加 %d    上限 %d"%[rules.income,state.income[0],state.income[2]]])
 resource(142,"wood",str(int(state.wood)),"+%d"%state.income[1],108,["木材","每 %d 秒增加 %d    上限 %d"%[rules.income,state.income[1],state.income[3]]])
 resource(252,"pop",str(int(state.allies)) if drill else "%d/%d"%state.pop,"",100,["守军","演练初始部队不受人口限制"] if drill else ["人口","包含训练队列中的预留人口"])
 var art:=portrait_art(false,Ids.unit("walker-a"))
 tile(art[0],int(art[1]),int(art[2]),int(art[3]),Rect2(354,7,23,23))
 tx(str(int(state.foes)),382,18.5,17 if state.foes<10000 else 14,EMBER if state.foes else INK,numbers)
 note("block",Rect2(350,0,82,37),["来袭敌军" if state.company.wave else "发现的敌军","场上仍在活动的敌人数量"])
 resource(438,"kills",str(int(state.kills)),"",76,["击杀","你的军队击杀的敌人总数"])
 rule(512,8,0,22)
 sky_mark(Vector2(528,18.5))
 rtx(clock_text(state.step),592,18.5,13,DIM,numbers)
 note("block",Rect2(514,0,84,37),day_note())
 middle()
 wave_info()
 var fight:bool=state.trial or state.war.mode>0
 if fight:chip("retry","重置演练",Rect2(757,72,86,24))
 elif state.company.wave and not state.company.watch:
  var pill:=Rect2(755,128,90,22)
  if state.heavy:pill.position.y=66
  elif state.company.columns.size()>1:pill.position.y=80
  note("skip" if state.company.canSkip else "block",pill,["提前迎战","下一波尸潮将立即出现" if state.company.canSkip else "现在不能提前"])
  capsule(pill,pill.has_point(pointer) and state.company.canSkip)
  icon("callWave",Rect2(pill.position+Vector2(8,3),Vector2(16,16)),state.company.canSkip,LIGHT)
  tx("提前来袭",pill.position.x+28,pill.position.y+11,12,INK if state.company.canSkip else FAINT)
 if game.paused and not game.dialog:notice("按 "+key_text("pause")+" 开始演练" if fight and not state.step else "已暂停",168.,16,LIGHT)
 elif state.wave>0 and state.foes>0 and state.step<game.alert_until:
  notice(["北面","东面","南面","西面"][current_bearing()]+"出现尸潮",174.,24,EMBER)
 right_side()
 strip(1258,334)
 btn("pause","▶" if game.paused else "Ⅱ",Rect2(1266,6,28,24),game.paused,["继续" if game.paused else "暂停",key_text("pause")])
 for i in SPEEDS.size():chip("speed"+str(i),["0.5×","1×","2×","3×","5×"][i],Rect2(1298+i*36,6,35,24),game.speed==i)
 icon_btn("audio","control:mute" if map_view.muted else "control:sound",Rect2(1483,6,26,24),map_view.muted,["恢复声音" if map_view.muted else "静音","音量在 设置 · 声音 里调节"])
 icon_btn("full","control:full",Rect2(1511,6,26,24),false,["切换全屏","F11"])
 chip("menu","菜单",Rect2(1540,6,46,24),false,["战役菜单","存档 "+key_text("save")+"    读档 "+key_text("load")+"    返回 Esc"])

func console_shell()->void:
 bottom()
 var l:=-at.x
 var box:=Rect2(l,622,wide,278)
 for i in 6:draw_rect(Rect2(l,622-i*3.,wide,3.),Color(0,0,0,.34-.055*i))
 grad(box,Color("#241d16"),Color("#0f0d0b"))
 draw_rect(Rect2(l,621,wide,1),Color.BLACK)
 draw_rect(Rect2(l,622,wide,1.4),Color("#a5834b"))
 draw_rect(Rect2(l,624.4,wide,1.4),Color(0,0,0,.85))
 draw_rect(Rect2(l,627,wide,1.2),Color(GOLD,.55))
 draw_rect(Rect2(l,629,wide,1),Color(0,0,0,.6))
 draw_rect(Rect2(l,897,wide,1),Color(GOLD,.3))
 # Two metal wings rise to the crest.
 for s in [-1.,1.]:
  draw_polygon(PackedVector2Array([Vector2(800+s*100,622),Vector2(800+s*30,600),Vector2(800,600),Vector2(800,622)]),PackedColorArray([Color("#241d16"),Color("#34291d"),Color("#34291d"),Color("#241d16")]))
  draw_line(Vector2(800+s*100,622),Vector2(800+s*28,599),Color("#a5834b"),1.4,true)
  draw_line(Vector2(800+s*82,622),Vector2(800+s*28,606),Color(GOLD,.4),1.,true)

func orb()->void:
 var c:=Vector2(800,607)
 var box:=Rect2(774,581,52,52)
 var hot:=box.has_point(pointer)
 if state.tech.jobs.size()>0 or hot:
  for i in 4:draw_circle(c,27.+i*3.,Color(WARM,.09),true,-1.,true)
 round_sock(c,26.)
 icon("study:orb",Rect2(c-Vector2(19,19),Vector2(38,38)))
 draw_arc(c,26.,0.,TAU,96,LIGHT if hot or academy else GOLD,1.8,true)
 var job:=0.
 for j in state.tech.jobs:job=maxf(job,(state.step-j.begin)/(j.end-j.begin))
 if job>0.:draw_arc(c,23.,-PI*.5,-PI*.5+TAU*job,96,WARM,2.6,true)
 note("academy",box,["城防与科技    "+key_text("academy"),"查看研究、全城升级和进度"]+(["正在研究 %d 项"%state.tech.jobs.size()] if state.tech.jobs.size()>0 else []))

func mini_ops()->void:
 var x:=58.
 icon_btn("home","keep",Rect2(x,594,30,24),false,["指挥中心    "+key_text("home"),"选中并回到指挥中心"])
 var n:="%d"%state.allies
 var box:=Rect2(x+33,594,34+width_of(n,12,numbers),24)
 note("all",box,["全选部队    "+key_text("all"),"选中全部在场友军"])
 plate(box,box.has_point(pointer))
 icon("allsol",Rect2(x+37,597,18,18))
 tx(n,x+59,606,12,INK,numbers)
 x=box.end.x+3
 icon_btn("idle","returnTime",Rect2(x,594,30,24),false,["闲置士兵    "+key_text("idle"),"切换到下一名闲置士兵","Shift + "+key_text("idle")+"  选中全部闲置士兵"])
 north_button(x+33)

func north_button(x:float)->void:
 if absf(map_view.bearing)>.005 or absf(map_view.tilt)>.005:
  chip("north","正北",Rect2(x,594,44,24),false,["镜头复位    "+key_text("north"),"Ctrl + 中键拖动可旋转和俯仰"])

func side_tabs()->void:
 var can_train:bool=not site.is_empty()
 var hero:bool=picked_hero()
 if tab==3 and not hero:tab=2
 if tab==4 and (site.is_empty() or site.k!=Ids.site("shop")):tab=0
 if tab==1 and not can_train:tab=0
 var rows:=[[0,"build","建造    "+key_text("tab0")],[1,"upgrade","所选建筑"],[2,"attack","军令"],[3,"arm:hero","英雄"],[4,"gold","商店"]]
 var y:=638.
 for row in rows:
  if row[0]==1 and not can_train or row[0]==3 and not hero or row[0]==4 and (site.is_empty() or site.k!=Ids.site("shop")):continue
  icon_btn("tab"+str(row[0]),row[1],Rect2(1549,y,36,36),tab==row[0],[row[2]])
  y+=42.

func console_bar()->void:
 console_shell()
 var box:=Rect2(58,635,257,257)
 well(box)
 var inner:=Rect2(62,639,249,249)
 MAP=Rect2((inner.position+at)*fitted,inner.size*fitted)
 draw_rect(inner,Color("#060606"))
 draw_texture_rect(map_view.minimap,inner,false)
 rim(inner.grow(1.),Color(GOLD,.6))
 note("map",inner)
 var small:=PackedVector2Array()
 for corner in [Vector2(0,40),Vector2(wide,40),Vector2(wide,tall-278),Vector2(0,tall-278),Vector2(0,40)]:
  var pt:Vector2=map_view.ground(corner)
  small.append(inner.get_center()+(pt/map_view.span).clamp(Vector2.ONE*-.5,Vector2.ONE*.5)*inner.size)
 draw_polyline(small,INK,1.1,true)
 if state.company.watch:
  north_button(58.)
  observer_bar()
  return
 mini_ops()
 squad_bar()
 well(PANEL)
 selection()
 orb()
 side_tabs()
 deck()
 command_card()

func command_card()->void:
 if tab==0:
  var plans:=Ids.plans.slice(build_page*PAGE,(build_page+1)*PAGE)
  for i in plans.size():command_icon(i,int(plans[i]),true)
  if Ids.plans.size()>PAGE:order_cell(15,"catalog","back" if build_page>0 else "build","",["常用建筑" if build_page>0 else "更多建筑"])
 elif tab==1:
  if int(site.k) in Ids.halls:hire_bar()
  else:
   var troops:Array=rules.buildings[site.k].train
   for i in troops.size():command_icon(i,int(troops[i]),false)
  site_ops(site)
 elif tab==4:
  store_card()
  site_ops(site)
 elif tab==3:
  for i in 5:order_button(i)
  skill_bar()
 else:orders_page()

func selection()->void:
 if state.orders.inspect!=null:
  enemy_card(state.orders.inspect)
  return
 if site.is_empty() and state.unit==null:
  idle_card()
  return
 if state.count>1:
  group_card()
  return
 if not site.is_empty():
  site_card(site)
  if int(site.k) in Ids.halls:hire_rows()
  if site.k==Ids.site("shop"):tx(trade_text(),495,770,14,UP if state.shop else WARM,title)
  return
 if picked_hero():
  hero_info()
  kit_column()
  return
 troop_card(state.unit)

func doing(u:Dictionary)->String:
 if u.hold:return "保持位置"
 var line:Array=state.orders.line
 return {"move":"移动","assault":"攻击移动","patrol":"巡逻","focus":"攻击目标"}.get(line[0][0],"待命") if not line.is_empty() else "待命"

func troop_card(u:Dictionary)->void:
 var k:int=u.k
 var d:Dictionary=rules.units[k]
 var a:Dictionary=u.stat
 big_portrait(false,k)
 heading(d.name,rank_title(u))
 hp_line(682,u.hp,u.max,HP,"+%.1f/秒"%(a.regen+u.rest) if a.regen+u.rest>0 else "")
 power_line(power(a))
 status_row()
 columns()
 var atk:=kind_of(d.attack,ATTACKS)
 var arm:=kind_of(d.shield,ARMOURS)
 figure(0,"atk:"+atk,"攻击",str(roundi(a.damage)),"",["攻击 · "+ATTACKS[atk]])
 figure(1,"arm:"+arm,"护甲",measure(snappedf(a.armor,.1)),"",["护甲 · "+ARMOURS[arm]])
 var rows:=[["射程",measure(snappedf(a.range,.1)),"攻击距离，单位米"],["攻速",measure(snappedf(a.rate,.01))+"s","每次攻击的间隔"],["移速",measure(snappedf(a.speed,.1)),"每秒移动的米数"],
  ["视野",measure(snappedf(d.sight*state.sight,.1)),"能看清的距离，单位米。夜晚和坏天气会缩短"]]
 if a.crit>0.:rows.append(["暴击","%d%%"%roundi(a.crit*100),"暴击造成 %s 倍伤害"%measure(a.mul)])
 if a.evade>0.:rows.append(["闪避","%d%%"%roundi(a.evade*100)])
 rows.append(["击杀",str(int(u.score))])
 rows.append(["状态",doing(u)])
 table(rows)

func idle_card()->void:
 emblem(Vector2(411,752),62.)
 tx(banner(),511,672,24,TITLE,title)
 var rows:=["左键选择，拖动框选；右键移动、攻击或进驻","滚轮缩放，中键平移，Ctrl + 中键旋转镜头","Ctrl + 数字键编队，按住 Shift 连续下令","%s 移动    %s 攻击移动    %s 巡逻    %s 坚守    %s 停止"%["move","assault","patrol","hold","stop"].map(key_text)]
 for i in rows.size():tx(rows[i],511,714+26*i,14,DIM)
 rule(868,646,0,236)
 var ops:=[["all","allsol","全选部队",key_text("all")],["hero","arm:hero","选择英雄",key_text("hero")],["home","keep","指挥中心",key_text("home")],["idle_all","pop","全选闲置","Shift + "+key_text("idle")]]
 for i in ops.size():
  var box:=Rect2(900+(i%2)*180,668+floori(i/2.)*96,168,80)
  note(ops[i][0],box)
  var hot:=box.has_point(pointer)
  plate(box,hot)
  mark(ops[i][1],Rect2(box.position+Vector2(14,24),Vector2(32,32)),LIGHT if hot else INK)
  tx(ops[i][2],box.position.x+58,box.position.y+30,16,LIGHT if hot else INK,title)
  tx(ops[i][3],box.position.x+58,box.position.y+54,11,DIM,numbers)
