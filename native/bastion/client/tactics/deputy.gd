# The five choices belong to the match. The open panel belongs to this client.
extends "res://tactics/board.gd"
const DUTIES=["economy","city","recruit","hero","army"]
const TITLES=["经济","建城","招兵","英雄","军事"]
const TASKS=["民居、伐木场与仓库","防御塔、墙体与修理","招募、研究与专精","召唤、战斗与补给","侦察、集结与支援"]
var deputy_open:=false

func deputy_controls()->void:
 if state.heavy or state.trial or state.war.mode!=0:return
 var active:int=state.deputy.count(true)
 var label:="副官" if not active else "副官    %d / 5"%active
 btn("deputy",label,Rect2(326,85,116,39),deputy_open or active>0,
  ["副官","分配守城事务。你下过令的部队由你继续指挥 30 秒。"])
 if not deputy_open:return
 var box:=Rect2(200,135,366,342)
 frame(box)
 note("block",box)
 tx("副官职责",220,165,21,TITLE,title)
 btn("deputy","收起",Rect2(474,149,73,32))
 for i in DUTIES.size():
  var y:=199+i*44
  var enabled:bool=state.deputy[i]
  var row:=Rect2(216,y,334,40)
  var hot:=row.has_point(pointer)
  draw_rect(row,WELL.lightened(.085) if hot else WELL)
  tx(TITLES[i],226,y+20,17,LIGHT if enabled else INK,title)
  tx(TASKS[i],280,y+20,14,DIM)
  var choice:=Rect2(475,y+3,70,34)
  draw_rect(choice,Color("#55412b") if enabled else BASE)
  draw_rect(choice,GOLD if hot or enabled else LINE,false)
  tx("接管中" if enabled else "未开启",510,y+20,14,LIGHT if enabled else DIM,body,true)
  note("duty"+str(i),row)
 line(220,428,326,0)
 tx("你下过令的部队，副官 30 秒内不会调动。",220,451,14,INK)
