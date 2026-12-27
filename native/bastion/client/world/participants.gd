# Each town can be edited in place or moved by clicking the map.
extends "res://world/lobby.gd"
const FIELD_LABELS=["城主","队伍","旗色","电脑难度","出生点"]
const FIELD_X=[844,951,1044,1154,1267]
const FIELD_WIDTH=[99,85,102,105,105]

func format_row()->void:
 for i in 4:
  var x:=42+382*i
  var box:=Rect2(x,96,368,65)
  var active:=i==active_format()
  note("format"+str(i),box)
  draw_rect(box,Color("#342719") if active else (Color("#211b15") if box.has_point(pointer) else BASE))
  draw_rect(box,LIGHT if active or box.has_point(pointer) else LINE,false,1.)
  if active:draw_rect(Rect2(x,96,4,65),GOLD)
  tx(FORMATS[i],x+20,116,21,LIGHT if active else TITLE,title)
  tx(OBJECTIVES[i],x+20,143,15,INK if active else DIM)
  if i==1:
   jewel(x+257,117,4.,GOLD)
   tx("多人推荐",x+272,116,15,LIGHT)

func flag_icon(left:float,mid:float,index:int)->void:
 var c:Color=FLAGS[index]
 draw_line(Vector2(left,mid-11),Vector2(left,mid+11),INK,1.5)
 draw_colored_polygon(PackedVector2Array([Vector2(left+2,mid-9),Vector2(left+17,mid-9),
  Vector2(left+14,mid-3),Vector2(left+17,mid+3),Vector2(left+2,mid+3)]),c)

func value_at(column:int,index:int)->String:
 return [CAPTAINS,HOUSES,BANNERS,SKILL,PLACES][column][index]

func table_cell(i:int,column:int)->void:
 var t:Dictionary=towns[i]
 var box:=Rect2(FIELD_X[column],277+49*i,FIELD_WIDTH[column],35)
 if column>0 and t.kind==0 or column==3 and t.kind==1:
  tx("—",box.get_center().x,box.get_center().y,15,LINE,body,true)
  return
 var index:int=t[FIELDS[column]]
 var c:=box.get_center()
 var hot:=box.has_point(pointer) or (column==editing and row_open==i)
 var words:=value_at(column,index)
 if column==4 and participants().size()==1:words="自选" if home!=location(index) else words
 note("edit%d%d"%[i,column],box)
 draw_rect(box,Color("#30241a") if hot else WELL)
 draw_rect(box,LIGHT if hot else LINE,false,1.)
 if column==2:flag_icon(box.position.x+9,c.y,index)
 tx(words,c.x+(3 if column==2 else -6),c.y,16,DIM if t.kind==0 else LIGHT if hot or t.kind==1 else INK,body,true)
 var arrow:=Vector2(box.end.x-13,c.y-2.)
 draw_polyline(PackedVector2Array([arrow+Vector2(-4,0),arrow+Vector2(0,4),arrow+Vector2(4,0)]),GOLD,1.3,true)

func table_rows()->void:
 frame(Rect2(820,182,736,550))
 tx("参战城主",845,215,24,TITLE,title)
 var count:=participants().size()
 tx("已加入 %d 人   ·   最多 %d 人"%[count,towns.size()],1361,216,16,GOLD)
 line(843,239,686)
 for j in 5:tx(FIELD_LABELS[j],FIELD_X[j]+FIELD_WIDTH[j]*.5,257,15,GOLD,body,true)
 tx("部署",1450,257,15,GOLD,body,true)
 for i in towns.size():
  var t:Dictionary=towns[i]
  var box:=Rect2(834,271+i*49,707,47)
  var active:bool=selected_town==i and t.kind!=0
  if active:
   draw_rect(box,Color("#282117"))
   draw_rect(Rect2(834,box.position.y,3,47),FLAGS[t.flag])
  if t.kind!=0:note("town"+str(i),box)
  for j in 5:table_cell(i,j)
  var warning:=table_problem(i)
  if warning!="":
   tx(warning,1450,box.get_center().y,16,EMBER,body,true)
  elif t.kind!=0:
   var tag:="你" if t.kind==1 else "盟友" if local_town()>=0 and towns[local_town()].team==t.team else "对手"
   tx(tag,1450,box.get_center().y,16,LIGHT if t.kind==1 else UP if tag=="盟友" else EMBER,body,true)
 if towns.size()<8:
  var y:=303+49*towns.size()
  tx("这张地图最多可容纳 %d 座城池。"%towns.size(),845,y,17,DIM)
  tx("增加城主可选择更大的地图。",845,y+31,16,DIM)
 line(844,674,686)
 tx("点选城主，再点地图上的城址即可调换位置。" if count>1 else "点击地图上的平地选择城址，开局会清理附近的树木。",845,702,16,INK)

func popup_values()->void:
 if editing<0:return
 var n:int=towns.size() if editing==4 else LIMITS[editing]
 var x:int=FIELD_X[editing]-6
 var y:=mini(319+49*row_open,715-n*36)
 var w:int=FIELD_WIDTH[editing]+12
 note("dismiss",Rect2(0,0,1600,900))
 frame(Rect2(x,y,w,n*36+12))
 for j in n:
  var box:=Rect2(x+6,y+6+36*j,w-12,35)
  note("opt"+str(j),box)
  var on:bool=towns[row_open][FIELDS[editing]]==j
  if box.has_point(pointer) or on:draw_rect(box,Color("#392b1c") if on else WELL)
  var c:=box.get_center()
  if editing==2:flag_icon(x+14,c.y,j)
  tx(value_at(editing,j),c.x+(8 if editing==2 else 0),c.y,16,LIGHT if on else INK,body,true)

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
