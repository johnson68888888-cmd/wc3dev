# The web's five levels, told in the five duties the simulation knows. The list switches each duty by itself.
extends "res://tactics/board.gd"
const DUTIES=["economy","city","recruit","hero","army"]
const TITLES=["经济","建城","招兵","英雄","军事"]
const TASKS=["建造民居、伐木场与仓库","修理建筑，布置塔、器械和城墙","招募、研究与专精","召唤、战斗、装备与补给","侦察、集结、占点与支援盟友"]
const LEVELS=["关","L1","L2","L3","L4"]
const LEVEL_NAMES=["关闭副官","L1　勤务官","L2　城防官","L3　城建副官","L4　全托管"]
const LEVEL_HINTS=["自己管理城建和军队。英雄托管单独开启。","自动建造民居、伐木场和仓库，人口将满时补造民居。",
 "包含勤务官职责，并自动修理建筑、布置防御。","自动发展经济、布防、研究和募兵。你指挥部队，英雄托管可单独开启。","城建、军队和英雄全部托管。"]
var deputy_open:=false

func deputy_live()->bool:
 return not (state.heavy or state.trial or state.war.mode!=0 or state.company.watch)

# The hero's duty has its own button, so it only counts for the top level. -1 is a mixture made by hand.
func deputy_level(list:Array)->int:
 var on:=[list[0],list[1],list[2],list[4]]
 for i in 4:
  if on==range(4).map(func(j):return j<i):return i
 return 4 if on==[true,true,true,true] and list[3] else -1

func set_deputy(level:int)->void:
 var now:Array=game.s.deputy
 var want:=[level>0,level>1,level>2,level>3 or now[3] and deputy_level(now)!=4,level>3]
 for i in 5:
  if want[i]!=now[i]:game.order({"op":"delegate","module":DUTIES[i],"enabled":want[i]})

# One groove with a cell per choice: [id, label, width, help]. Only the chosen one stands out.
func segments(x:float,rows:Array,chosen:int,font:Font=body)->float:
 var w:=0.
 for r in rows:w+=r[2]
 draw_rect(Rect2(x,6,w,26),Color(.03,.027,.024,.9))
 rim(Rect2(x-1,5,w+2,28),Color(GOLD,.28))
 for i in rows.size():
  var r:Array=rows[i]
  var box:=Rect2(x,6,r[2],26)
  note(r[0],box,[r[3]])
  var hot:=box.has_point(pointer)
  if i==chosen:plate(box,hot,true)
  elif hot:draw_rect(box,Color(1.,.9,.7,.08))
  if i>0:draw_rect(Rect2(x,7,1,24),Color(GOLD,.16))
  tx(r[1],box.get_center().x,19,12,LIGHT if i==chosen else (INK if hot else FAINT),font,true)
  x+=r[2]
 return x

# The strip ends at `right`.
func deputy_controls(right:=1277.)->void:
 if not deputy_live():return
 right_side()
 var x:=right-230.
 strip(x,230)
 tx("副官",x+9,18,13,WARM,title)
 var level:=deputy_level(state.deputy)
 segments(x+42,range(5).map(func(i):return ["aide%d"%i,LEVELS[i],30.,{"t":LEVEL_NAMES[i],"lines":[LEVEL_HINTS[i]]}]),level,title)
 var more:=Rect2(x+199,7,23,24)
 note("deputy",more,[{"t":"副官设置","lines":["逐项开关经济、建城、招兵、英雄和军事"]}])
 plate(more,more.has_point(pointer),deputy_open)
 var c:=more.get_center()
 draw_polyline(PackedVector2Array([c+Vector2(-4,-2),c+Vector2(0,2.5),c+Vector2(4,-2)]),LIGHT if deputy_open else INK,1.4,true)
 if not deputy_open:return
 var box:=Rect2(x-47,48,277,242)
 frame(box)
 note("block",box)
 tx(LEVEL_NAMES[level] if level>=0 else "自定职责",x-35,67,13,TITLE,title)
 rule(x-35,83,253)
 for i in DUTIES.size():
  var y:=91.+i*32.
  var enabled:bool=state.deputy[i]
  tx(TITLES[i],x-35,y+13,12,INK,title)
  tx(TASKS[i],x-3,y+13,10,DIM)
  for j in 2:
   var on:=enabled==(j==0)
   chip("block" if on else "duty%d"%i,["开","关"][j],Rect2(x+166+j*27,y+2,26,22),on)
 tx("你下过令的部队，副官 30 秒内不会调动。",x-35,266,10,FAINT)
