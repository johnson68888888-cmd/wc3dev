# The five choices belong to the match. The open panel belongs to this client.
extends "res://tactics/board.gd"
const DUTIES=["economy","city","recruit","hero","army"]
const TITLES=["经济","建城","招兵","英雄","军事"]
const SHORT=["经济","建城","招兵","英雄","军事"]
const TASKS=["民居、伐木场与仓库","防御塔、墙体与修理","招募、研究与专精","召唤、战斗与补给","侦察、集结与支援"]
var deputy_open:=false

func deputy_live()->bool:
 return not (state.heavy or state.trial or state.war.mode!=0 or state.company.watch)

func deputy_controls()->void:
 if not deputy_live():return
 right_side()
 strip(1002,250)
 tx("副官",1014,17,14,TITLE,title)
 for i in DUTIES.size():
  chip("duty"+str(i),SHORT[i],Rect2(1048+i*35,6,34,24),state.deputy[i],["副官 · "+TITLES[i],TASKS[i],"点击交还给自己" if state.deputy[i] else "点击交给副官"])
 icon_btn("deputy","deputy",Rect2(1225,6,23,24),deputy_open,["副官职责","逐项说明与开关"])
 if not deputy_open:return
 if state.company.multiple:seat(at.x-90.,0.)
 var box:=Rect2(886,50,366,300)
 frame(box)
 note("block",box)
 tx("副官职责",906,78,19,TITLE,title)
 btn("deputy","收起",Rect2(1168,63,68,28))
 rule(902,102,334)
 for i in DUTIES.size():
  var y:=112+i*38
  var enabled:bool=state.deputy[i]
  var row:=Rect2(902,y,334,34)
  plate(row,row.has_point(pointer),enabled)
  tx(TITLES[i],914,y+17,15,LIGHT if enabled else INK,title)
  tx(TASKS[i],960,y+17,13,DIM)
  rtx("接管中" if enabled else "未开启",1226,y+17,13,LIGHT if enabled else FAINT)
  note("duty"+str(i),row)
 tx("你下过令的部队，副官 30 秒内不会调动。",906,326,13,DIM)

