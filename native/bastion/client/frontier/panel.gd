# Use one roster page per allied outpost or defeated lord. The server owns both availability and limits.
extends "res://frontier/inspect.gd"
const HELP=["守住这里，击退九波尸潮","提供人口与金币收入","靠近森林建造，持续采集木材","训练士兵，右键设置集结点",
 "自动射击范围内的敌军","阻挡尸群，按住 Shift 连续放置","比木栅栏承受更多伤害","射出重弩，对目标周围造成伤害",
 "向远处尸群投掷巨石","提高金币和木材储量上限","召唤一名英雄，右键设置集结点",
 "靠岸建造，提供人口和资源","扑灭附近地火，防止火势蔓延","照亮周围，夜间提供视野",
 "命中减速，在祭坛建成后可升级凛冬","英雄在附近可交易装备","友军可通行，按 R 切换方向",
 "占领招募据点后可建，失守后保留已付费的订单","击败世界首领后可建，限建一座"]
const HIRE_ORIGINS={"mercenary-hall":"矮人营地","warden-lodge":"守林人","court-temple":"潮汐神殿","sky-hive":"机兵巢",
 "arcane-college":"星律学院","caldera":"焚山之主","crown-stag":"荆冠鹿王","abyss-empress":"深渊女帝",
 "sky-emperor":"苍翼龙皇","arcane-lord":"万法之主"}
var site={}
var placing:=0
var allegiance:=""
var roster_page:=0

func hire_bar()->void:
 var roster:Dictionary={}
 var unique:bool=site.k==18
 for k in state.contracts.list:
  var origin_key:String=rules.units[k].origin
  if not roster.has(origin_key):roster[origin_key]=[]
  roster[origin_key].append(int(k))
 if roster.is_empty():
  tx("暂无可召唤的首领与卫士" if unique else "招募据点已失守",820,785,22,TITLE,title)
  tx("击败对应的世界首领后，在这里召唤。" if unique else "重新占领招募据点后可继续下单，队列中的佣兵仍会完成训练。",820,831,16,DIM)
  return
 var factions:=roster.keys()
 if not roster.has(allegiance):allegiance=factions[0]
 for i in factions.size():
  var tag:String=factions[i]
  var name_text:String=HIRE_ORIGINS[tag]
  btn("pact"+tag,name_text,Rect2(1085+i*99,712,93,33),allegiance==tag,
   [name_text,"击败首领后永久解锁" if unique else "据点失守后停止接受新订单"])
 var page:Array=roster[allegiance]
 for i in page.size():command_icon(page[i],817+i*86,763,false)
 line(1341,765,0,100)
 tx("契约召唤" if unique else "据点征召",1365,780,19,TITLE,title)
 tx("同名契约限一名" if unique else "失守后保留已付订单",1365,816,15,INK)
 tx("右键地面设置集结点",1365,848,14,DIM)

func group_card()->void:
 var kinds:=[]
 for k in state.roster.size():
  if state.roster[k]>0:kinds.append(k)
 var pages:=maxi(1,ceili(kinds.size()*.1))
 roster_page=posmod(roster_page,pages)
 tx("已选部队  × %d"%state.count,400,732,20,TITLE,title)
 if pages>1:
  btn("prior_roster","‹",Rect2(623,714,36,33))
  tx("%d / %d"%[roster_page+1,pages],689,730,15,LIGHT,numbers,true)
  btn("next_roster","›",Rect2(722,714,36,33))
 else:tx("生命  %d / %d"%state.health,601,733,13,INK)
 bar(Rect2(399,760,360,9),state.health[0]/state.health[1])
 note("block",Rect2(399,752,360,22),["所选部队","生命  %d / %d"%state.health])
 var page:=kinds.slice(roster_page*10,roster_page*10+10)
 for i in page.size():
  var k:int=page[i]
  var n:int=state.roster[k]
  var x:=400+(i%5)*74
  var y:=781+floori(i/5.)*51
  var box:=Rect2(x,y,42,42)
  portrait(false,k,box)
  note("roster"+str(k),box,[rules.units[k].name+"  × %d"%n,"点击仅选择该兵种"])
  draw_rect(Rect2(x+23,y+24,42,21),BASE)
  tx(str(n),x+44,y+34,14,LIGHT,numbers,true)
 if pages==1 and kinds.size()<=5:tx("点击头像单选兵种    ·    右键下达移动命令",400,858,14,DIM)

func command_icon(k:int,x:int,y:int,build:bool)->void:
 var d:Dictionary=rules.buildings[k] if build else rules.units[k]
 var id:=("build" if build else "train")+str(k)
 var box:=Rect2(x,y,65,65)
 var hot:=box.has_point(pointer)
 var revive:bool=not build and k in [6,7,8,9] and state.hero==k
 var cost:Dictionary=rules.champion.revive if revive else d
 var info:=[("复活 " if revive else "")+d.name,HELP[k] if build else "生命 %d    攻击 %d    射程 %s"%[d.hp,d.damage,measure(d.range)],
  "金币 %d    木材 %d    耗时 %d 秒"%[cost.gold,cost.wood,d.seconds]]
 var reason:=""
 if cost.gold>state.gold or cost.wood>state.wood:reason="资源不足"
 for need in d.needs:
  if not state.sites.any(func(b):return b.k==need and b.progress>=1.):reason="需要建成"+rules.buildings[need].name
 if build and k==17 and not state.contracts.camp:reason="先占领一处招募据点"
 if build and k==18:
  if not state.contracts.altar:reason="先击败一名世界首领"
  elif state.sites.any(func(b):return b.k==18):reason="首领祭坛限建一座"
 if not build:
  if d.get("contract",false):
   var extra:="占用 %d 人口"%d.pop
   if d.cap>0:extra+="    同时最多 %d 名，含队列"%d.cap
   info.append(extra)
   if float(k) in state.contracts.capped:reason="已达招募上限"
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
