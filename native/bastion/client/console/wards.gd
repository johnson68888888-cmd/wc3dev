# Multiple buildings use the same portrait sizes, subgroup chips and scrolling as a company.
extends "res://console/cards.gd"

func ward_click(id:String,e:InputEventMouseButton)->bool:
 if e.button_index!=MOUSE_BUTTON_LEFT or not e.pressed:return false
 if not id.begins_with("ward_"):return false
 var kind:=id.begins_with("ward_tab_")
 var who:=int(id.get_slice("_",2))
 var mode:="focus" if kind else ("drop" if e.shift_pressed else "one")
 if e.ctrl_pressed:mode="only"
 roll_row=0
 if kind and mode=="focus":
  for b in state.sites:
   if not b.marked:continue
   if b.id==who:break
   roll_row+=1
  roll_row=floori(roll_row/float(PER))
 game.order({"op":"ward","mode":mode,"id":who})
 return true

func ward_tabs(groups:Dictionary)->void:
 var x:=341.
 var tabs:=[]
 var start:=0
 var used:=0.
 for k in groups:
  var list:Array=groups[k]
  var title_text:String="%s %d"%[rules.buildings[k].name,list.size()]
  var w:=width_of(title_text,10)+13.
  tabs.append([list[0].id,title_text,w,k])
  if tabs.any(func(t):return t[3]==site.k) and k!=site.k:continue
  used+=w+8.
  while used>600. and start<tabs.size()-1:
   used-=tabs[start][2]+8.
   start+=1
 if start>0:
  var t:Array=tabs[start-1]
  chip("ward_tab_%d"%t[0],"‹",Rect2(x,647,16,20),false,[{"t":t[1]}])
  x+=20.
 for j in range(start,tabs.size()):
  var t:Array=tabs[j]
  var id:="ward_tab_%d"%t[0]
  if x+t[2]>962.:
   chip(id,"›",Rect2(x,647,16,20),false,[{"t":t[1]}])
   break
  chip(id,t[1],Rect2(x,647,t[2],20),site.k==t[3],[{"t":t[1],"foot":tr("点击切换子组 · Ctrl 点击只保留此类")}])
  x+=t[2]+8.

func ward_cell(b:Dictionary,box:Rect2)->void:
 var k:=int(b.k)
 var selected:bool=b.k==site.k
 var high:=box.has_point(pointer)
 portrait(true,k,box)
 if b.progress<1.:sweep(box,1.-b.progress)
 elif not b.queue.is_empty():
  sweep(box,1.-b.train)
  rank_disc(box.end.x-11.,box.position.y+10.,str(b.queue.size()),9.)
 rim(box,LIGHT if high else (GOLD if selected else Color(GOLD,.35)),1.6 if high or selected else 1.)
 var life:float=clampf(b.hp/b.max,0.,1.)
 draw_rect(Rect2(box.position.x+3,box.end.y-6,51,3),Color(0,0,0,.85))
 draw_rect(Rect2(box.position.x+3,box.end.y-6,51.*life,3),life_ink(life)[0])
 var help:=[]
 if high:
  var lines:=[tr("生命 {0} / {1}").format([ceili(b.hp),int(b.max)])]
  if b.buildLeft:lines.append(tr("建造剩余 {0} 秒").format(["%.1f"%b.buildLeft]))
  if b.follow!=null:lines.append(tr("集结点跟随单位"))
  if not b.queue.is_empty():lines.append(tr("训练中 · {0}  共 {1} 名").format([rules.units[b.queue[0]].name,
   int(b.queue.size())]))
  help=[{"t":plan_for(k,b.tier).name,"lines":lines,"foot":tr("点击单选 · Shift 点击移出 · Ctrl 点击只选同类")}]
 note("ward_one_%d"%b.id,box,help)

func ward_card(halls:Dictionary)->void:
 var list:Array=state.sites.filter(func(b):return b.marked)
 var groups:={}
 for b in list:
  if not groups.has(b.k):groups[b.k]=[]
  groups[b.k].append(b)
 if not groups.has(site.k):return
 ward_tabs(groups)
 var lines:=ceili(list.size()/float(PER))
 roll_row=clampi(roll_row,0,maxi(0,lines-3))
 for i in mini(PER*3,list.size()-roll_row*PER):
  ward_cell(list[roll_row*PER+i],Rect2(341+(i%PER)*63.3,677+floori(i/float(PER))*63.3,57,57))
 if lines>3:
  draw_rect(Rect2(977,677,4,185),Color(0,0,0,.6))
  draw_rect(Rect2(977,677+185.*roll_row/lines,4,185.*3/lines),GOLD)
 rule(993,656,0,214)
 var k:=int(site.k)
 var same:Array=groups[site.k]
 portrait(true,k,Rect2(1082,676,103,103))
 tx(rules.buildings[k].name+" × %d"%same.size(),1134,655,13,LIGHT,title,true)
 var hp:=0.
 var total:=0.
 var queued:=0
 for b in same:
  hp+=b.hp
  total+=b.max
  queued+=b.queue.size()
 var fraction:=hp/maxf(1.,total)
 gauge(Rect2(1020,790,228,10),fraction,life_ink(fraction),"%d / %d"%[ceili(hp),total])
 var rows:=[[tr("已选建筑"),str(int(halls.total))],[tr("同类完工"),str(int(halls.ready))]]
 if not rules.buildings[k].train.is_empty():
  rows.append_array([[tr("训练队列"),str(queued)],[tr("跟随集结"),str(int(halls.follow))]])
 else:rows.append_array([[tr("同类受损"),str(same.filter(func(b):return b.hp<b.max).size())], \
  [tr("待修理"),str(int(state.console.selectedBill[0]))]])
 for j in rows.size():
  var x:=1009.+131.*(j%2)
  var y:=823.+24.*floori(j/2.)
  tx(rows[j][0],x,y,11,DIM)
  rtx(rows[j][1],x+116.,y,12,INK,numbers)
