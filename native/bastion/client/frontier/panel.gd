# Use one roster page per allied outpost or defeated lord. The server owns both availability and limits.
extends "res://frontier/inspect.gd"
@onready var HIRE_ORIGINS:={"mercenary-hall":tr("矮人营地"),"warden-lodge":tr("守林人"),"court-temple":tr("潮汐神殿"),
 "sky-hive":tr("机兵巢"),
 "arcane-college":tr("星律学院"),"caldera":tr("焚山之主"),"crown-stag":tr("荆冠鹿王"),"abyss-empress":tr("深渊女帝"),
 "sky-emperor":tr("苍翼龙皇"),"arcane-lord":tr("万法之主")}
var site={}
var placing:=-1
var allegiance:=""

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
  var words:=split_words(tr("击败对应的世界首领后，在这里召唤。") if unique else tr("占领招募据点后可继续下单，队列中的佣兵仍会完成训练。"),300.)
  for i in words.size():tx(words[i],830,704+i*20,13,WARM)
  return
 tx(tr("可选阵营"),830,704,12,DIM)
 var factions:=list.keys()
 for i in factions.size():
  var tag:String=factions[i]
  var name_text:String=HIRE_ORIGINS[tag]
  chip("pact"+tag,name_text,Rect2(830+(i%3)*76,720+floori(i/3.)*32,72,27),allegiance==tag,
   [name_text,tr("击败首领后永久解锁，同名契约限一名") if unique else tr("据点失守后停止接受新订单，已付的订单保留")])
