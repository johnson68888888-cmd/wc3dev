# Each town can be edited in place or moved by clicking the map.
extends "res://world/lobby.gd"
@onready var FIELD_LABELS:=[tr("城主"),tr("队伍"),tr("旗色"),tr("电脑难度"),tr("出生点")]
const FIELD_X=[898,1006,1100,1212,1324]
const FIELD_WIDTH=[102,88,106,106,106]
const ROW=302
const PITCH=38

# A column's title, a quiet remark after it, and one at the right end.
func head(x:float,w:float,s:String,small:="",right:="")->void:
 var n:=15
 if right!="":
  while n>12 and width_of(s,n,title)+width_of(right,12)+10.>w:n-=1
 tx(s,x,229,n,TITLE,title)
 if small!="":tx(small,x+width_of(s,n,title)+11,230,12,DIM)
 if right!="":rtx(right,x+w,230,12,DIM)
 rule(x,249,w)

func format_row()->void:
 for i in 4:pick("format"+str(i),FORMATS[i],Rect2(1056.3+119*i,56,115,32),i==active_format(),
  [FORMATS[i],OBJECTIVES[i]],true,13)

func flag_icon(left:float,mid:float,index:int)->void:
 var c:Color=FLAGS[index]
 draw_line(Vector2(left,mid-11),Vector2(left,mid+11),INK,1.5)
 draw_colored_polygon(PackedVector2Array([Vector2(left+2,mid-9),Vector2(left+17,mid-9),
  Vector2(left+14,mid-3),Vector2(left+17,mid+3),Vector2(left+2,mid+3)]),c)

func value_at(column:int,index:int)->String:
 return [CAPTAINS,HOUSES,BANNERS,SKILL,PLACES][column][index]

func table_cell(i:int,column_index:int)->void:
 var t:Dictionary=towns[i]
 var box:=Rect2(FIELD_X[column_index],ROW+2+PITCH*i,FIELD_WIDTH[column_index],30)
 if column_index>0 and t.kind==0 or column_index==3 and t.kind==1:
  tx("—",box.get_center().x,box.get_center().y,14,LINE,body,true)
  return
 var index:int=t[FIELDS[column_index]]
 var c:=box.get_center()
 var open:=column_index==editing and row_open==i
 var words:=value_at(column_index,index)
 if column_index==4 and participants().size()==1:words=tr("自选") if home!=location(index) else words
 note("edit%d%d"%[i,column_index],box)
 plate(box,box.has_point(pointer) or open,false)
 if open:rim(box,LIGHT)
 if column_index==2:flag_icon(box.position.x+9,c.y,index)
 var cell_text:=box.grow_individual(-20 if column_index==2 else 0,0,-12,0)
 caption(words,cell_text,14,FAINT if t.kind==0 else LIGHT if open or t.kind==1 else INK)
 var arrow:=Vector2(box.end.x-12,c.y-2.)
 draw_polyline(PackedVector2Array([arrow+Vector2(-4,0),arrow+Vector2(0,4),arrow+Vector2(4,0)]),GOLD,1.2,true)

func table_rows()->void:
 var count:=participants().size()
 head(890,638,tr("参战城主"),"",tr("已加入 {0} 人 · 最多 {1} 人").format([int(count),towns.size()]))
 for j in 5:tx(FIELD_LABELS[j],FIELD_X[j]+FIELD_WIDTH[j]*.5,278,12,DIM,body,true)
 for i in towns.size():
  var t:Dictionary=towns[i]
  var box:=Rect2(890,ROW-1+i*PITCH,636,36)
  if selected_town==i and t.kind!=0:
   across(box,Color(.91,.66,.353,.16),Color(.91,.66,.353,.02))
   draw_rect(Rect2(890,box.position.y,3,36),FLAGS[t.flag])
  if t.kind!=0:note("town"+str(i),box)
  for j in 5:table_cell(i,j)
  var warning:=table_problem(i)
  if warning!="":tx(warning,1481,box.get_center().y,13,EMBER,body,true)
  elif t.kind!=0:
   var allied:bool=local_town()>=0 and towns[local_town()].team==t.team
   var tag:=tr("你") if t.kind==1 else tr("盟友") if allied else tr("对手")
   tx(tag,1481,box.get_center().y,14,LIGHT if t.kind==1 else UP if allied else EMBER,body,true)
 if towns.size()<7:
  tx(tr("这张地图最多 {0} 座城池，想要更多城主请换大一些的地图。").format([towns.size()]),890,ROW+16+PITCH*towns.size(),13,FAINT)

func popup_values()->void:
 if editing<0:return
 var n:int=towns.size() if editing==4 else LIMITS[editing]
 var x:int=FIELD_X[editing]-6
 var y:=mini(ROW+34+PITCH*row_open,845-n*30)
 var w:int=FIELD_WIDTH[editing]+12
 note("dismiss",Rect2(-900,-900,3400,2700))
 frame(Rect2(x,y,w,n*30+12))
 for j in n:
  var box:=Rect2(x+6,y+6+30*j,w-12,29)
  note("opt"+str(j),box)
  var on:bool=towns[row_open][FIELDS[editing]]==j
  if box.has_point(pointer) or on:plate(box,true,on)
  var c:=box.get_center()
  if editing==2:flag_icon(x+14,c.y,j)
  caption(value_at(editing,j),box.grow_individual(-16 if editing==2 else 0,0,0,0),14,LIGHT if on else INK)

func roster_act(id:String)->bool:
 if id.begins_with("edit"):
  row_open=int(id[4])
  editing=int(id[5])
  if towns[row_open].kind!=0:selected_town=row_open
 elif id.begins_with("opt"):choose_value(int(id.right(1)))
 elif id.begins_with("town"):selected_town=int(id.right(1))
 elif id=="dismiss" or (id=="back" and editing>=0):editing=-1
 elif id.begins_with("format"):choose_format(int(id.right(1)))
 else:return false
 return true
