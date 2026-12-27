# Campaign HUD. All commands are dispatched through the controller, including hotkeys.
extends "res://frontier/inspect.gd"
const MAP=Rect2(20,708,176,176)
const SPEEDS=[.5,1.,2.,3.,5.]
const HELP=["守住这里，击退九波尸潮","提供人口与金币收入","靠近森林建造，持续采集木材","训练士兵，右键设置集结点",
 "自动射击范围内的敌军","阻挡尸群，按住 Shift 连续放置","比木栅栏承受更多伤害","射出重弩，对目标周围造成伤害",
 "向远处尸群投掷巨石","提高金币和木材储量上限","召唤一名英雄，右键设置集结点",
 "靠岸建造，提供人口和资源","扑灭附近地火，防止火势蔓延","照亮周围，夜间提供视野",
 "命中减速，在祭坛建成后可升级凛冬","英雄在附近可交易装备","友军可通行，按 R 切换方向"]
var tab:=0
var site={}
var placing:=0
var snap:=Vector2.ZERO
var denied:=""
var drag:=false
var origin:=Vector2.ZERO
var ping:=Vector2.ZERO
var ping_until:=0

func _draw()->void:
 buttons.clear()
 tip=[]
 if game.mode=="menu":
  if sheet_open:chart_panel()
  else:menu()
 elif game.mode=="loading":
  menu()
  buttons.clear()
  draw_rect(Rect2(0,0,1600,900),Color("#070605be"))
  tx("正在集结守军…",800,450,34,TITLE,title,true)
 else:
  state=game.s
  map_view=game.world
  rules=map_view.rules
  site=game.selected()
  if clear_view and not game.dialog and not academy:return
  ground_marks()
  if not placing and not drag:outpost_marks()
  drops()
  cast_titles()
  target_marks()
  hero_tag()
  top()
  console_bar()
  siege_bar()
  supplies()
  bag_panel()
  gift_panel()
  school_panel()
  if game.dialog:modal()
 feedback()

func ground_marks()->void:
 for b in state.sites:
  var d:=plan_for(b.k,b.tier)
  var p:=Vector2(b.x,b.z)
  var live:bool=b.progress>=1.
  if b.id==state.selected:outline(p,dims(d,b.vertical),LIGHT)
  if not live or b.hp<b.max or b.id==state.selected:
   var pt:Vector2=map_view.pixel(p,d.height*(.19+.81*b.progress)+.34)
   bar(Rect2(pt.x-41,pt.y,82,9),b.hp/b.max if live else b.progress,UP if live else WARM)
  if b.id==state.selected and b.rally!=null:
   var end:Vector2=map_view.pixel(Vector2(b.rally[0],b.rally[1]))
   draw_dashed_line(map_view.pixel(p),end,GOLD,2.)
   jewel(end.x,end.y,7,LIGHT)
 if placing>0:
  var msg:=preview_wall(snap,placing,denied)
  var x:=clampf(pointer.x,160.,1440.)
  var y:=clampf(pointer.y+46,100.,658.)
  draw_rect(Rect2(x-135,y-18,270,36),Color("#0e0b09ed"))
  tx(msg,x,y,16,UP if denied.is_empty() else EMBER,body,true)
 if drag:
  var rec:=Rect2(origin,pointer-origin).abs()
  draw_rect(rec,Color("#a3e2a82b"))
  draw_rect(rec,UP,false,1.)
 var t:float=(ping_until-Time.get_ticks_msec())/550.
 if t>0.:draw_arc(map_view.pixel(ping),7.+t*17.,0.,TAU,36,UP,2.,true)

func clock_text(ticks:float)->String:
 var secs:=floori(ticks/20.)
 return "%02d:%02d"%[floori(secs/60.),secs%60]

func top()->void:
 frame(Rect2(-8,-6,1616,69))
 var sprite:Texture2D=photos["icons-stones-status"]
 var cell:=sprite.get_size()/4.
 var res:=[str(int(state.gold)),str(int(state.wood)),str(int(state.allies)) if state.heavy else "%d / %d"%state.pop,str(int(state.kills))]
 var help:=[["金币","每 %d 秒增加 %d    上限 %d"%[rules.income,state.income[0],state.income[2]]],
  ["木材","每 %d 秒增加 %d    上限 %d"%[rules.income,state.income[1],state.income[3]]],
  ["守军","演练初始部队不受人口限制"] if state.heavy else ["人口","包含训练队列中的预留人口"],["击杀","已击杀的尸群总数"]]
 for i in 4:
  var x:int=20+[0,158,306,482][i]
  draw_texture_rect_region(sprite,Rect2(x,8,42,42),Rect2(Vector2(i,3)*cell,cell))
  tx(res[i],x+47,30,23,LIGHT if i==0 else INK,numbers)
  if i<2:tx("+%d"%state.income[i],x+104,32,14,UP)
  note("block",Rect2(x,3,136,52),help[i])
  line(x-12,15,0,30)
 var last:bool=state.wave>=rules.waves
 var hue:=EMBER if state.next<=400 and not last else TITLE
 tx("最终波" if last else "第 %d 波"%[state.wave+1],705,29,22,hue,title,true)
 draw_circle(Vector2(800,34),38.,Color("#18243e") if state.night else BASE)
 draw_arc(Vector2(800,34),36.,0.,TAU,96,GOLD,2.,true)
 var fraction:=clampf(state.next/(20.*(rules.first if state.wave==0 else rules.gap)),0.,1.)
 draw_arc(Vector2(800,34),31.,-PI*.5,-PI*.5+TAU*(1.-fraction),96,WARM,3.,true)
 tx("%d"%state.wave,800,33,26,LIGHT,numbers,true)
 tx("尸王" if last else clock_text(state.next+19),888,30,23,hue,title if last else numbers,true)
 note("block",Rect2(652,0,293,62),["尸潮进度","共 %d 波    中央记录已到达波数"%rules.waves])
 tx(clock_text(state.step),1025,20,15,DIM,numbers,true)
 tx("夜晚" if state.night else "白昼",1025,44,15,BLUE if state.night else LIGHT,title,true)
 var cycle:Dictionary=rules.climate.night
 var tips:=["昼夜", "尸潮到来前 %d 秒入夜，开战 %d 秒后天亮"%[cycle.dusk,cycle.len],"最后一波持续黑夜"]
 if state.night:
  tips.append("尸群移速 +%d%%    伤害 +%d%%"%[roundi((cycle.spd-1.)*100.),roundi((cycle.dmg-1.)*100.)])
  tips.append("夜间视野 %d%%    火光下恢复正常"%roundi(state.sight*100.))
 note("block",Rect2(979,2,90,57),tips)
 btn("pause","▶" if game.paused else "Ⅱ",Rect2(1085,12,42,35),game.paused,["继续" if game.paused else "暂停","空格键"])
 for i in SPEEDS.size():
  btn("speed"+str(i),["½×","1×","2×","3×","5×"][i],Rect2(1134+i*51,12,46,35),game.speed==i)
 btn("audio","静音" if map_view.muted else "音效",Rect2(1397,12,59,35),map_view.muted)
 btn("full","全屏",Rect2(1462,12,53,35),false,["切换全屏","F11"])
 btn("menu","菜单",Rect2(1522,12,64,35),false,["战役菜单","保存 F5    读取 F9    返回 Esc"])
 btn("academy","科技   F3",Rect2(200,85,116,39),academy,["城防与科技","查看研究、全城升级和进度"])
 if game.paused and not game.dialog:tx("空格开始演练" if (state.trial or state.war.mode>0) and not state.step else "已暂停",800,107,23,LIGHT,title,true)
 elif state.wave>0 and state.foes>0 and state.step<game.alert_until:
  tx(["北面","东面","南面","西面"][int(state.direction)]+"出现尸潮",800,108,29,EMBER,title,true)

func console_bar()->void:
 frame(Rect2(-6,693,1612,214))
 draw_rect(MAP,Color("#28291f"))
 draw_texture_rect(map_view.minimap,MAP,false)
 draw_rect(MAP,GOLD,false,1.)
 note("map",MAP)
 var small:=PackedVector2Array()
 for corner in [Vector2(0,64),Vector2(1600,64),Vector2(1600,692),Vector2(0,692),Vector2(0,64)]:
  var pt:Vector2=map_view.ground(corner)
  small.append(MAP.get_center()+(pt/map_view.span).clamp(Vector2.ONE*-.5,Vector2.ONE*.5)*MAP.size)
 draw_polyline(small,INK,1.25)
 tx(banner(),221,735,21,TITLE,title)
 tx("守军  %d"%state.allies,221,777,16,INK)
 tx("来袭  %d"%state.foes,221,808,16,EMBER if state.foes else DIM)
 if state.trial or state.war.mode>0:btn("retry","重置演练",Rect2(220,840,129,36))
 else:btn("skip","提前迎战",Rect2(220,840,129,36),false,["提前迎战","下一波尸潮将立即出现"],false,state.wave<rules.waves)
 line(374,715,0,162)
 selection()
 line(787,715,0,162)
 var can_train:bool=not site.is_empty() and not rules.buildings[site.k].train.is_empty()
 var hero:bool=picked_hero()
 if tab==3 and not hero:tab=2
 if tab==4 and (site.is_empty() or site.k!=15):tab=0
 if tab==1 and not can_train:tab=0
 for i in 3:
  btn("tab"+str(i),["建造","招募","军令"][i],Rect2(814+i*90,712,84,33),tab==i,
   ["招募","请先选中兵营或英雄祭坛"] if i==1 and not can_train else [],false,i!=1 or can_train)
 if not site.is_empty() and site.k==15:
  if tab==4:
   store_panel()
   return
  btn("tab4","商店",Rect2(1084 if tab!=0 else 1448,712,90,33))
 if hero:btn("tab3","英雄",Rect2(1084,712,84,33),tab==3)
 if tab==0:btn("catalog","常用建筑" if building_more else "更多建筑",Rect2(1084,712,97,33),building_more)
 if tab==3:
  tx("O + 技能键加点    右键自动施放    方向键平移",1190,728,14,DIM)
  skill_bar()
  return
 if site.is_empty() or site.k!=15:tx("左键框选     右键移动     滚轮缩放     方向键平移",1190,728,14,DIM)
 if tab==2:
  for i in 5:
   btn(["all","hero","home","hold","stop"][i],["全选部队","选择英雄","指挥中心","坚守原地","停止行军"][i],
    Rect2(814+i*154,779,141,52),false,[[ "全选部队","选择英雄","指挥中心","坚守原地","停止行军"][i],["Ctrl + A","F1","F2","H","X"][i]])
  return
 var items=(range(11,17) if building_more else range(1,11)) if tab==0 else rules.buildings[site.k].train
 for i in items.size():command_icon(int(items[i]),814+i*77,763,tab==0)

func selection()->void:
 var build:bool=not site.is_empty()
 if not build and state.unit==null:
  tx("未选中目标",408,751,22,TITLE,title)
  tx("Ctrl + A  全选部队       F1  选择英雄",408,801,16,DIM)
  tx("F2  回到指挥中心       空格  暂停战役",408,838,16,DIM)
  return
 if state.count>1:
  group_card()
  return
 if not build and picked_hero():
  hero_info()
  return
 var pick:Dictionary=site if build else state.unit
 var k:int=pick.k
 var d:Dictionary=plan_for(k,pick.tier) if build else pick.stat
 portrait(build,k,Rect2(399,722,101,101))
 var caption:String=d.name if build else rules.units[k].name
 if build and pick.tier and k!=0:caption+="   %d 级"%(pick.tier+1)
 if not build:caption+="    "+rank_title(pick)
 tx(caption,520,735,21,TITLE,title)
 bar(Rect2(521,759,237,12),pick.hp/pick.max)
 tx("%d / %d   生命"%[ceili(pick.hp),pick.max],522,789,15,INK)
 tx("护甲 %d"%d.armor,678,789,15,DIM)
 if not build:
  tx("击杀 %d    暴击 %d%%"%[pick.score,d.crit*100],522,818,15,GOLD)
  tx("攻击 %d    射程 %s    移速 %.1f"%[d.damage,str(d.range),d.speed],400,856,16,INK)
  btn("stop" if pick.hold else "hold","解除坚守" if pick.hold else "坚守",Rect2(655,837,103,37),pick.hold)
 elif site.progress<1.:
  tx("建造中   %d%%"%[100*site.progress],399,855,16,WARM)
  btn("remove","取消施工",Rect2(653,837,105,37))
 elif not site.queue.is_empty():
  for i in mini(5,site.queue.size()):portrait(false,int(site.queue[i]),Rect2(399+i*44,834,37,37))
  bar(Rect2(399,873,216,7),site.train,WARM)
  btn("cancel","取消末项",Rect2(650,837,108,37))
 else:crew_card(site,d)

func group_card()->void:
 tx("已选部队  × %d"%state.count,400,732,22,TITLE,title)
 tx("生命  %d / %d"%state.health,601,733,13,INK)
 bar(Rect2(399,760,360,9),state.health[0]/state.health[1])
 var i:=0
 for k in state.roster.size():
  var n:int=state.roster[k]
  if not n:continue
  var x:=400+(i%5)*74
  var y:=781+floori(i/5.)*51
  var box:=Rect2(x,y,42,42)
  portrait(false,k,box)
  note("roster"+str(k),box,[rules.units[k].name+"  × %d"%n,"点击仅选择该兵种"])
  draw_rect(Rect2(x+23,y+24,39,21),BASE)
  tx(str(n),x+42,y+34,14,LIGHT,numbers,true)
  i+=1
 if i<=5:tx("点击头像单选兵种    ·    右键下达移动命令",400,858,14,DIM)

func command_icon(k:int,x:int,y:int,build:bool)->void:
 var d:Dictionary=rules.buildings[k] if build else rules.units[k]
 var id:=("build" if build else "train")+str(k)
 var box:=Rect2(x,y,65,65)
 var hot:=box.has_point(pointer)
 var revive:bool=not build and k in [6,7,8,9] and state.hero==k
 var cost:Dictionary=rules.champion.revive if revive else d
 var info:=[("复活 " if revive else "")+d.name,HELP[k] if build else "生命 %d    攻击 %d    射程 %s"%[d.hp,d.damage,str(d.range)],
  "金币 %d    木材 %d    耗时 %d 秒"%[cost.gold,cost.wood,d.seconds]]
 var reason:=""
 if cost.gold>state.gold or cost.wood>state.wood:reason="资源不足"
 for need in d.needs:
  if not state.sites.any(func(b):return b.k==need and b.progress>=1.):reason="需要建成"+rules.buildings[need].name
 if not build:
  if state.pop[0]+d.pop>state.pop[1]:reason="人口不足"
  if k in [6,7,8,9]:
   if state.hero!=null and (not revive or state.leader.id>0):reason="本局只能召唤一名英雄"
   elif state.sites.any(func(b):return b.k==10 and not b.queue.is_empty()):reason="正在召唤英雄"
  if site.busy:reason="正在研究科技"
  if site.progress<1.:reason="正在施工"
  if site.queue.size()>=rules.build.queue:reason="训练队列已满"
 if not reason.is_empty():info.append(reason)
 note(id if reason.is_empty() else "block",box.grow(3),info)
 portrait(build,k,box,reason.is_empty())
 if hot or build and placing==k:draw_rect(box.grow(2),LIGHT,false,2.)
 if revive and state.leader.id==0:tx("复活",x+32,745,14,UP,body,true)
 tx(d.name,x+32,854,13 if d.name.length()>4 else 15,LIGHT if hot else INK,body,true)
