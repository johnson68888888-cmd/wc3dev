# The inspection panel reflects one visible enemy. Only the first selected path is drawn for large formations.
extends "res://frontier/panel.gd"
const ACTIONS=["move","assault","patrol","hold","stop","all","hero","home","idle","idle_all"]
const LABELS=["移动","攻击移动","巡逻","坚守","停止","全选部队","选择英雄","指挥中心","闲置士兵","全选闲置"]
var intent:=""
var double_pick:=false

func fort_card(b:Dictionary)->void:
 var d:Dictionary=rules.buildings[b.k]
 big_portrait(true,b.k)
 heading(d.name,"敌方建筑" if b.hostile else "友方建筑",EMBER if b.hostile else BLUE)
 hp_line(682,b.hp,b.max,FOE if b.hostile else MANA)
 if b.hostile:tx("选中部队后右键集火",495,722,13,DIM)
 chip("inspect_center","定位",Rect2(375,816,72,26))
 columns()
 var row:=0
 if b.damage>0:
  var atk:=kind_of(d.attack,ATTACKS)
  figure(0,"atk:"+atk,"攻击",str(roundi(b.damage)),"",["攻击 · "+ATTACKS[atk]])
  row=1
 var arm:=kind_of(d.shield,ARMOURS)
 figure(row,"arm:"+arm,"护甲",measure(snappedf(b.armor,.1)),ARMOURS[arm])
 var facts:=[["状态","完好" if b.ready else "在建"],["驻兵",str(int(b.crew))]]
 if b.damage>0:facts.append(["射程",measure(snappedf(b.range,.1))])
 table(facts,719. if row==1 else 686.)
