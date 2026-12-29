# Bindings and keyboard help for the settings sheet.
extends "res://ui/sheets.gd"

func spell_name(slot:int)->String:
 var list:=[]
 for h in Ids.heroes.size():list.append(game.catalog.champion.spells[h*5+slot].name)
 return " / ".join(list)

func key_name(id:String)->String:
 return spell_name(int(id.right(1))) if id.begins_with("skill") else Prefs.row_of(id)[2]

func key_cell(id:String,x:float,y:float,w:float)->void:
 var box:=Rect2(x,y,w,31)
 row_background(box,x,y+30,w)
 var changed:=Prefs.keys.has(id)
 var words:="按下新按键…" if waiting==id else key_text(id)
 var kw:=maxf(44.,width_of(words,11)+16.)
 var right:=x+w
 if changed:
  var undo:=Rect2(right-38,y+3,38,25)
  plain_button("keyback:"+id,"还原",undo,["恢复「%s」默认按键"%key_name(id),
   "恢复为 %s（若被占用会自动交换）"%Prefs.name_of(Prefs.row_of(id)[3])])
  right-=41
 tx(fit(key_name(id),right-kw-x-12,12),x+8,y+15.5,12)
 var b:=Rect2(right-kw,y+3,kw,25)
 note("rebind:"+id,b)
 plate(b,b.has_point(pointer),waiting==id)
 tx(words,b.get_center().x,b.get_center().y,11,LIGHT if changed or waiting==id else INK,body,true)

func key_column(groups:Array,x:float)->void:
 var y:=100.
 for g in groups:
  tx(Prefs.KEY_GROUPS[g][1],x+8,y+13,13,TITLE,title)
  draw_rect(Rect2(x,y+26,363,1),TRIM_DIM)
  y+=27
  var half:=0
  for spec in Prefs.KEYS:
   if spec[1]!=Prefs.KEY_GROUPS[g][0]:continue
   if spec[0].begins_with("skill"):
    key_cell(spec[0],x,y,363)
    y+=31
    continue
   key_cell(spec[0],x+half*187.4,y,175.6)
   if half==1:y+=31
   half=1-half
  if half==1:y+=31
  y+=9

func keys_page()->void:
 tx(key_note if key_note!="" else KEY_HELP,209,84,12,DIM)
 key_column([0,1],209.)
 key_column([2,3],592.)

# Two columns of groups, for the pages that only explain.
func info_grid(groups:Array,draw_row:Callable)->void:
 for i in groups.size():
  var x:=209.+383.*(i%2)
  var y:=75. if i<2 else 75.+27.+39.2*maxi(groups[0][1].size(),groups[1][1].size())+15.
  tx(groups[i][0],x+8,y+13,14,TITLE,title)
  draw_rect(Rect2(x,y+27,363,1),TRIM_DIM)
  y+=28.
  for r in groups[i][1]:
   var box:=Rect2(x,y,363,39.2)
   row_background(box,x,y+38.2,363)
   draw_row.call(r,box)
   y+=39.2

func help_row(r:Array,box:Rect2)->void:
 caps(r[0],box.position.x+8,box.get_center().y)
 rtx(r[1],box.end.x-8,box.get_center().y,12)
 if r.size()>2:note("tip:help",box,[r[1]]+lines_of(r[2]))

func help_page()->void:
 var k:=key_text
 var pan:String=k.call("camUp")+k.call("camLeft")+k.call("camDown")+k.call("camRight")
 var skills:=[]
 for i in 5:skills.append(k.call("skill%d"%i))
 var trains:=[]
 for i in 4:trains.append(k.call("train%d"%i))
 info_grid([
  ["镜头与视角",[[[pan,"屏边"],"平移镜头","方向键或鼠标移至屏幕边缘平移，按住中键拖动也可以"],[["滚轮"],"缩放镜头距离"],
   [[k.call("turnLeft"),k.call("turnRight")],"左右旋转视角","按住 Ctrl 和鼠标中键拖动亦可旋转和俯仰，%s 恢复正北"%k.call("north")],
   [[k.call("home")],"回到指挥中心"],
   [[k.call("focus"),"F5–F8"],"聚焦选中 · 镜头书签","Shift 加书签键存储当前视角"]]],
  ["单位与编队",[[["move","assault","stop","hold","patrol"].map(k),"移动 / 攻击 / 停止 / 保持 / 巡逻"],
   [["1–9"],"选中编队（双击跳转）","Ctrl 加数字覆盖编队，Ctrl + Shift 加数字追加编队，Shift 加数字追加选择"],
   [[k.call("hero"),k.call("all"),k.call("idle")],"选中英雄 / 全军 / 闲置士兵","Shift + %s 选中全部闲置士兵"%k.call("idle")],
   [["左键","右键"],"框选单位 · 移动或攻击","双击选中同类，按住 Shift 追加选择或排队下令"]]],
  ["建造与生产",[[[k.call("tab0"),"1–0"],"按当前页的格子建造","打开建造菜单后，没有编队的数字键直接选取对应格子的建筑"],
   [["按住拖动"],"成排放置城墙","按住 Shift 放置完毕后保持建造状态"],
   [["repair","upgrade","remove"].map(k),"修理 / 升级 / 拆除"],[trains,"训练所选建筑的前四种士兵"]]],
  ["英雄与战局",[[skills,"施放英雄技能","Shift 加技能键或右键按钮开关自动施放"],
   [[k.call("learn"),k.call("inventory")],"按住并按技能键加点 · 装备与背包"],
   [["pause","faster","slower"].map(k),"暂停 / 加速 / 减速"],[["skip","save","load"].map(k),"提前来袭 · 快速存档 / 读档"]]]],help_row)

func row_background(box:Rect2,x:float,edge:float,w:float)->void:
 if box.has_point(pointer):draw_rect(box,HOVER)
 draw_rect(Rect2(x,edge,w,1),ROW_LINE)
