# Use one roster page per allied outpost or defeated lord. The server owns both availability and limits.
extends "res://frontier/inspect.gd"
const HIRE_ORIGINS={"mercenary-hall":"矮人营地","warden-lodge":"守林人","court-temple":"潮汐神殿","sky-hive":"机兵巢",
 "arcane-college":"星律学院","caldera":"焚山之主","crown-stag":"荆冠鹿王","abyss-empress":"深渊女帝",
 "sky-emperor":"苍翼龙皇","arcane-lord":"万法之主"}
var site={}
var placing:=-1
var allegiance:=""
var roster_page:=0

# Factions as rows in the panel, their fighters on the card.
func hire_factions()->Dictionary:
 var list:Dictionary={}
 for k in state.contracts.list:
  var origin_key:String=rules.units[k].origin
  if not list.has(origin_key):list[origin_key]=[]
  list[origin_key].append(int(k))
 if not list.is_empty() and not list.has(allegiance):allegiance=list.keys()[0]
 return list

func hire_rows()->void:
 var list:=hire_factions()
 var unique:bool=site.k==Ids.site("lordAltar")
 if list.is_empty():
  var words:=split_words("击败对应的世界首领后，在这里召唤。" if unique else "占领招募据点后可继续下单，队列中的佣兵仍会完成训练。",300.)
  for i in words.size():tx(words[i],830,704+i*20,13,WARM)
  return
 tx("可选阵营",830,704,12,DIM)
 var factions:=list.keys()
 for i in factions.size():
  var tag:String=factions[i]
  var name_text:String=HIRE_ORIGINS[tag]
  chip("pact"+tag,name_text,Rect2(830+(i%3)*76,720+floori(i/3.)*32,72,27),allegiance==tag,
   [name_text,"击败首领后永久解锁，同名契约限一名" if unique else "据点失守后停止接受新订单，已付的订单保留"])

func hire_bar()->void:
 var list:=hire_factions()
 if list.is_empty():return
 var row:Array=list[allegiance]
 for i in mini(12,row.size()):command_icon(i,row[i],false)

func group_card()->void:
 var kinds:=[]
 for k in state.roster.size():
  if state.roster[k]>0:kinds.append(k)
 var pages:=maxi(1,ceili(kinds.size()*.1))
 roster_page=posmod(roster_page,pages)
 tx("已选部队",346,660,20,TITLE,title)
 tx("%d"%state.count,438,660,20,LIGHT,numbers)
 gauge(Rect2(346,682,458,14),state.health[0]/maxf(state.health[1],1.),HP,"%d / %d"%state.health)
 if pages>1:
  btn("prior_roster","‹",Rect2(704,646,28,26))
  tx("%d / %d"%[roster_page+1,pages],752,659,13,LIGHT,numbers,true)
  btn("next_roster","›",Rect2(774,646,28,26))
 var list:=kinds.slice(roster_page*10,roster_page*10+10)
 for i in list.size():
  var k:int=list[i]
  var n:int=state.roster[k]
  var box:=Rect2(346+(i%5)*93,710+floori(i/5.)*86,76,76)
  portrait(false,k,box)
  if box.has_point(pointer):rim(box,LIGHT,2.)
  grad(Rect2(box.position+Vector2(1,48),Vector2(74,27)),Color(0,0,0,0),Color(0,0,0,.9))
  rtx(str(n),box.end.x-5,box.end.y-11,16,LIGHT,numbers)
  note("roster"+str(k),box,[rules.units[k].name+"  × %d"%n,"点击仅选择该兵种"])
 columns()
 var lead:int=kinds[0] if state.unit==null else int(state.unit.k)
 var d:Dictionary=rules.units[lead]
 var a:Dictionary=d if state.unit==null else state.unit.stat
 var atk:=kind_of(d.attack,ATTACKS)
 var arm:=kind_of(d.shield,ARMOURS)
 figure(0,"atk:"+atk,"攻击",str(roundi(a.damage)),"",["攻击 · "+ATTACKS[atk],"首名选中单位的数值"])
 figure(1,"arm:"+arm,"护甲",measure(snappedf(a.armor,.1)),"",["护甲 · "+ARMOURS[arm]])
 table([["射程",measure(snappedf(a.range,.1))],["攻速","%.2fs"%a.rate],["移速",measure(snappedf(a.speed,.1))],["兵种",str(kinds.size())]])
 portrait(false,lead,Rect2(1116,672,110,110))
 tx(d.name,1171,802,15,TITLE,title,true)
 tx("%d 名"%state.roster[lead],1171,826,13,DIM,body,true)

func command_icon(i:int,k:int,build:bool)->void:
 var d:Dictionary=rules.buildings[k] if build else rules.units[k]
 var id:=("build" if build else "train")+str(k)
 var revive:bool=not build and k in Ids.heroes and state.hero==k
 var cost:Dictionary=rules.champion.revive if revive else d
 var info:=[("复活 " if revive else "")+d.name,d.help if build else "生命 %d    攻击 %d    射程 %s"%[d.hp,d.damage,measure(d.range)],
  "金币 %d    木材 %d    耗时 %d 秒"%[cost.gold,cost.wood,d.seconds]]
 var reason:=""
 if cost.gold>state.gold or cost.wood>state.wood:reason="资源不足"
 for need in d.needs:
  if not state.sites.any(func(b):return b.own and b.k==need and b.progress>=1.):reason="需要建成"+rules.buildings[need].name
 if build and k==Ids.site("mercenaryCamp") and not state.contracts.camp:reason="先占领一处招募据点"
 if build and k==Ids.site("lordAltar"):
  if not state.contracts.altar:reason="先击败一名世界首领"
  elif state.sites.any(func(b):return b.own and b.k==Ids.site("lordAltar")):reason="首领祭坛限建一座"
 if not build:
  if d.get("contract",false):
   var extra:="占用 %d 人口"%d.pop
   if d.cap>0:extra+="    同时最多 %d 名，含队列"%d.cap
   info.append(extra)
   if float(k) in state.contracts.capped:reason="已达招募上限"
  if state.pop[0]+d.pop>state.pop[1]:reason="人口不足"
  if k in Ids.heroes:
   if state.hero!=null and (not revive or state.leader.id>0):reason="本局只能召唤一名英雄"
   elif state.sites.any(func(b):return b.own and b.k==Ids.site("altar") and not b.queue.is_empty()):reason="正在召唤英雄"
  if site.busy:reason="正在研究科技"
  if site.progress<1.:reason="正在施工"
  if site.queue.size()>=rules.build.queue:reason="训练队列已满"
 if not reason.is_empty():info.append(reason)
 var live:=reason.is_empty()
 var on:=build and placing==k
 var box:=open_cell(i,id,info,live,on)
 var art:=portrait_art(build,k)
 tile(art[0],int(art[1]),int(art[2]),int(art[3]),box.grow(-1.),Color.WHITE if live else Color(.38,.38,.38))
 price_tag(box,cost.gold,cost.wood,cost.gold<=state.gold and cost.wood<=state.wood)
 if revive and state.leader.id==0:tx("复活",box.get_center().x,box.position.y+10,12,UP,title,true)
 seal(box,"",live,on)
