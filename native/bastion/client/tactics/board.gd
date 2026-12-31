# The inspection panel reflects one visible enemy. Only the first selected path is drawn for large formations.
extends "res://frontier/panel.gd"
@onready var LABELS:=[tr("移动"),tr("攻击移动"),tr("巡逻"),tr("坚守"),tr("停止"),tr("全选部队"),tr("选择英雄"),tr("指挥中心"),
 tr("闲置士兵"),tr("全选闲置")]
var intent:=""
var double_pick:=false

# What goes on in a building, the seconds left of it and how far it has come.
func work_line(words:String,left:float,total:float)->void:
 tx(words,495,721,13,WARM,title)
 rtx(tr("{0} 秒").format([ceili(left)]),742,721,13,DIM)
 bar(Rect2(495,739,247,6),1.-left/total,WARM)

func fort_card(b:Dictionary)->void:
 var d:Dictionary=rules.buildings[b.k]
 big_portrait(true,b.k)
 heading(d.name,tr("敌方建筑") if b.hostile else tr("友方建筑"),EMBER if b.hostile else BLUE)
 hp_line(682,b.hp,b.max,FOE if b.hostile else MANA)
 if b.has("study"):
  var study:Dictionary=rules.colony.mutations.rows[b.study.row]
  work_line(tr("研究{0}").format([study.name]),b.study.left*.05,study.time)
 elif b.has("rite"):
  var verb:=tr("研究{0}") if b.rite.boss==null else (tr("培育 {0}") if b.rite.left>0 else tr("等待出场 {0}"))
  var whose:String=rules.rites.disciplines[b.rite.study].name if b.rite.boss==null else rules.units[b.rite.boss].name
  work_line(verb.format([whose]),b.rite.left*.05,b.rite.seconds)
 elif b.hostile:
  var rite:Dictionary={}
  for trial in state.get("chapter",{}).get("rites",[]):
   if trial.site==b.id:rite=trial
  if rite.is_empty():tx(tr("选中部队后右键集火"),495,722,13,DIM)
  else:
   var boss:=tr("哀恸天父") if rite.kind==1 else tr("尸王")
   work_line((tr("复活暂停 · {0}") if rite.paused else tr("复活 · {0}")).format([boss]),rite.left,rite.total)
 chip("inspect_center",tr("定位"),Rect2(375,816,72,26))
 columns()
 var row:=0
 if b.damage>0:
  var atk:=kind_of(d.attack,ATTACKS)
  figure(0,"atk:"+atk,tr("攻击"),str(roundi(b.damage)),"",[tr("攻击 · {0}").format([ATTACKS[atk]])])
  row=1
 var arm:=kind_of(d.shield,ARMOURS)
 figure(row,"arm:"+arm,tr("护甲"),measure(snappedf(b.armor,.1)),ARMOURS[arm])
 var facts:=[[tr("状态"),tr("完好") if b.ready else tr("在建")],[tr("驻兵"),str(int(b.crew))]]
 if b.damage>0:facts.append([tr("射程"),measure(snappedf(b.range,.1))])
 table(facts,719. if row==1 else 686.)
