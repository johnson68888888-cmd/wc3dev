# The panels of the laboratory: who is shown on the left, what they do along the bottom, what was measured on the right.
extends "res://lab/gauge.gd"
const LEFT=296.
const RIGHT=268.
const KEYS="1234567890"
const COUNTS=[[1,1,"1 对 1"],[1,5,"1 对 5"],[1,20,"1 对 20"],[1,60,"1 对 60"],[5,5,"5 对 5"],[10,40,"10 对 40"]]
const MASSES=[[.5,"人数减半"],[1.,"原阵容"],[2.,"两倍人数"],[4.,"四倍人数"]]
const GAPS=[[0.,"贴身"],[4.,"4 米"],[9.,"9 米"],[18.,"18 米"]]
# The panel along the bottom.
var dock:=Rect2()
# What the number keys do in this picture.
var hotkeys:=[]
var choosing:=false
var other:=0
var scroll:=0.
var most:=0.

# Buttons from left to right, on as many rows as they need. An entry: id, words, chosen, missing, help. Returns the lower edge.
func row(list:Array,x:float,y:float,room:float,high:=24.,size_of:=13)->float:
 var cx:=x
 for c in list:
  var gone:bool=c.size()>3 and c[3]
  var w:=width_of(c[1],size_of)+(24. if high>28. else 18.)
  if cx+w>x+room and cx>x:
   cx=x
   y+=high+4.
  var box:=Rect2(cx,y,w,high)
  note(c[0],box,c[4] if c.size()>4 else [])
  plate(box,box.has_point(pointer),c[2],not gone)
  tx(c[1],box.get_center().x,box.get_center().y,size_of,MISSING if gone else (LIGHT if c[2] else INK),body,true)
  cx+=w+4.
 return y+high+4.

func chips_wide(list:Array)->float:
 var w:=0.
 for c in list:w+=width_of(c[1],13)+22.
 return w

func rows_of(list:Array,room:float,high:float,size_of:int)->float:
 var cx:=0.
 var h:=high
 for c in list:
  var w:=width_of(c[1],size_of)+(24. if high>28. else 18.)
  if cx+w>room and cx>0.:
   cx=0.
   h+=high+4.
  cx+=w+4.
 return h

func tally(items:Array)->Array:
 var out:=[0,0]
 for i in items:
  for m in [i]+i.get("moves",[]):
   out[1]+=1
   if not m.has("missing"):out[0]+=1
 return out

func kind_index(uid:String)->int:
 return index_of.get(uid,-1)

func catalogue()->void:
 var box:=Rect2(8,8,LEFT,tall-16.)
 note("block",box)
 frame(box)
 tx("测试地图",22,31,19,TITLE,title)
 rtx("H 隐藏",box.end.x-14.,31,12,FAINT)
 var y:=50.
 var half:=(LEFT-32.)*.5
 var height:=23. if book[leaf].id=="skills" else 30.
 for i in book.size():
  var p:Dictionary=book[i]
  var all:=[]
  for g in p.groups:all.append_array(g.items)
  var t:=tally(all)
  var b:=Rect2(18.+(i%2)*(half+4.),y,half,height)
  note("page%d"%i,b,[p.name,"模型和招式：%d / %d 已完成"%t])
  plate(b,b.has_point(pointer),i==leaf)
  tx(p.name,b.get_center().x,b.get_center().y,14,LIGHT if i==leaf else INK,body,true)
  if i%2==1 or i==book.size()-1:y+=height+4.
 y+=4.
 line(20.,y,LEFT-26.)
 y+=8.
 var groups:Array=book[leaf].groups
 if groups.size()>1:y=row(range(groups.size()).map(func(i):return ["shelf%d"%i,groups[i].name,i==shelf]),18.,y,LEFT-20.)+4.
 list_items(Rect2(14.,y,LEFT-12.,box.end.y-y-8.))

func list_items(area:Rect2)->void:
 var items:Array=book[leaf].groups[shelf].items
 var high:=38.
 var team:bool=skills and skills.visible and skills.orders.supports(skills.key) and book[leaf].id=="skills"
 var room:=area.size.y-(127. if team else .0)
 if book[leaf].id=="skills":high=clampf(floorf(room/maxi(1,items.size())),20.,high)
 var seenable:=maxi(1,floori(room/high))
 most=maxf(0.,items.size()-seenable)
 scroll=clampf(scroll,0.,most)
 for i in range(int(scroll),mini(items.size(),int(scroll)+seenable)):
  var d:Dictionary=items[i]
  var b:=Rect2(area.position.x+4.,area.position.y+(i-int(scroll))*high,area.size.x-14.,high-(2. if high<28. else 4.))
  note("item%d"%i,b)
  plate(b,b.has_point(pointer),i==item)
  var x:=b.position.x+10.
  if d.has("effect"):
   tx("%02d"%(i+1),x,b.get_center().y,12,GOLD if i==item else FAINT)
   var length:="常驻" if skills and skills.player.still else "%.2f 秒"%d.duration
   rtx(length,b.end.x-9.,b.get_center().y,12,INK if i==item else FAINT)
   x+=27.
  var k:int=index_of.get(d.get("unit",d.get("badge","")),-1)
  var s:int=site_of.get(d.get("site",""),-1)
  if k>=0 or s>=0:
   portrait(k<0,k if k>=0 else s,Rect2(b.position+Vector2(3,3),Vector2(28,28)))
   x+=28.
  tx(fit(d.name,b.end.x-x-34.,15),x,b.get_center().y,15,MISSING if d.has("missing") else (LIGHT if i==item else INK))
  var n:int=d.get("moves",[]).size()
  if n:rtx("%d 招"%n,b.end.x-8.,b.get_center().y,11,FAINT)
 if team:skills.orders.settings(self,area.position.y+mini(items.size(),seenable)*high+6.)
 if skills and skills.visible and skills.flight.visible and book[leaf].id=="skills":
  skills.flight.panel.settings(self,area.position.y+items.size()*high+12.)
 if most>0.:
  var track:=Rect2(area.end.x-7.,area.position.y,3.,seenable*high-4.)
  draw_rect(track,Color(GOLD,.15))
  draw_rect(Rect2(track.position+Vector2(0,track.size.y*scroll/items.size()),Vector2(3.,track.size.y*seenable/items.size())),GOLD)

# A note on as many lines as it needs beside the panels.
func lines_of(s:String)->Array:
 var room:=wide-LEFT-18.-8.-24.-4.
 var out:=[]
 while s!="":
  var n:=s.length()
  if width_of(s,14)>room:
   n=int(s.length()*room/width_of(s,14))
   while n>1 and width_of(s.left(n),14)>room:n-=1
   # Better after a stop or a comma than in the middle of a word.
   for j in range(n,int(n*.6),-1):
    if s[j-1] in "。，；：、":
     n=j
     break
  out.append(s.left(n))
  s=s.substr(n)
 return out

# The bar along the bottom.
func console(x:float,room:float)->void:
 var d:=seen()
 if d.has("effect") and skills and skills.visible:
  dock=Rect2(x,INF,0.,0.)
  skills.player.controls(self,x,tall-34.,room,[["pause","继续" if game.paused else "暂停",game.paused],["slow","半速",game.speed==0],["replay","重播",false],
   ["night","夜晚",night],["live","靶子会还手",live],["look","镜头归位",false],["bare","隐藏界面 H",false]])
  return
 hotkeys=[]
 var acts:=mass_bar() if brawl() else duel_bar() if dueling() else show_bar(d)
 for i in mini(acts.size(),KEYS.length()):
  if acts[i][0]!="none":hotkeys.append(acts[i][0])
 var tools:=setup_bar()
 var inner:=room-24.
 var h:=rows_of(acts,inner,34.,15)+4.
 var extra:=0. if tools.is_empty() else rows_of(tools,inner,26.,13)+8.
 var words:=""
 for m in d.get("moves",[]):
  if not dueling() and shows(m) and m.has("note"):words=m.note
 if brawl():words=d.note
 var said:=lines_of(words)
 var text:=20. if d.has("missing") else said.size()*20.
 var box:=Rect2(x,tall-8.-(h+extra+text+44.),room,h+extra+text+44.)
 dock=box
 note("block",box)
 frame(box)
 var y:=box.position.y+8.
 var tabs:=[]
 if d.has("unit") and not d.has("missing"):tabs=[["mode:show","单独看动作",not arena],["mode:duel","对战　D",arena]]
 var below:=row(tabs,x+12.,y,300.,26.,14) if tabs.size() else y+30.
 tx(d.name,x+(12. if tabs.is_empty() else 230.),y+13.,18,TITLE,title)
 clock_bar(box.end.x-12.,y)
 y=below+2.
 if d.has("missing"):tx("模型还没有移植到 Godot",x+14.,y+8.,14,MISSING)
 else:
  for i in said.size():tx(said[i],x+14.,y+8.+i*20.,14,DIM)
 y+=text
 y=row(acts,x+12.,y,inner,34.,15)
 if tools.size():row(tools,x+12.,y+2.,inner,26.,13)

const SHAKES=["镜头震动","开着：重击和大招会震动镜头，和正式对局一样。"]
const LOOPS=["循环","关着：点一次只放一次。开着：一直重复。"]
# Whether what is shown comes to an end, so that it can be shown again.
func ends()->bool:
 return dueling() or brawl() or play=="build" or seen().has("unit") and play in ["attack","cast","hurt","die"]

# Time and picture, from the right edge. Only what does something for this exhibit is there.
# What comes and goes stands on the left.
func clock_bar(right:float,y:float)->void:
 var list:=[]
 var fought:bool=dueling() or seen().has("unit") and play in ["attack","cast"]
 if brawl() or fought:list.append(["shaking","震动",shaking,false,SHAKES])
 if seen().has("unit"):list.append(["marks","射程圈 V",marks])
 if ends():list.append_array([["replay","再放一次 R",false],["looped","循环 L",looped,false,LOOPS]])
 list.append_array([["pause","继续" if game.paused else "暂停",game.paused],["slow","半速",game.speed==0],
  ["night","夜晚",night],["look","镜头归位",false]])
 var w:=0.
 for c in list:w+=width_of(c[1],13)+22.
 row(list,right-w+4.,y,w+20.,26.,13)

func show_bar(d:Dictionary)->Array:
 var acts:=[]
 if d.has("unit"):
  for a in DOING:
   # The bone witch strikes nobody herself.
   if a[0]=="attack" and d.unit=="core:witch":continue
   acts.append(["do:"+a[0],a[1],play==a[0]])
 elif d.has("site"):
  acts.append(["do:idle","完好",play=="idle" and not worn])
  acts.append(["do:build","施工",play=="build"])
  acts.append(["worn","残血",worn])
  var k:int=request().site
  for i in catalog.designs[k].size()+1 if not catalog.designs[k].is_empty() else 0:acts.append(["level%d"%i,"%d 级"%(i+1),level==i])
 if d.has("unit") and int(index_of.get(d.unit,-1)) in game.world.Ids.heroes:
  acts.append(["level0","平常形态",level==0])
  acts.append(["level1","觉醒形态",level==1])
 var tasks:=chores()
 if d.has("colony") and tasks.is_empty():tasks=[["idle","完好"]]
 for a in tasks:acts.append(["chore:"+a[0],a[1],play==a[0] and not (worn and a[0]=="idle")])
 if lair():acts.append(["worn","残血",worn])
 for i in d.get("moves",[]).size():
  var m:Dictionary=d.moves[i]
  if float(m.get("slot",0))<0. and d.has("unit"):continue
  var idle:bool=is_passive(m)
  var gone:=m.has("missing")
  acts.append(["move%d"%i if not gone and not idle else "none",m.name+("（被动）" if idle else ""),shows(m),gone,[m.name,m.get("note","")+("（还没有移植）" if gone else "")]])
 return acts

func mass_bar()->Array:
 var out:=[]
 for i in MASSES.size():out.append(["mass%d"%i,MASSES[i][1],is_equal_approx(masses,MASSES[i][0])])
 return out

func duel_bar()->Array:
 var out:=[["foes","对手：%s　更换"%catalog.units[rival()].name,choosing],["swap","双方对调",false]]
 for i in COUNTS.size():out.append(["count%d"%i,COUNTS[i][2],friends==COUNTS[i][0] and foes==COUNTS[i][1]])
 return out

func setup_bar()->Array:
 var out:=[]
 if dueling() or brawl():
  for i in GAPS.size():out.append(["gap%d"%i,("起步距离 " if i==0 else "")+GAPS[i][1],is_equal_approx(gap,GAPS[i][0])])
  out.append(["sturdy","双方不掉血",sturdy,false,["双方不掉血","只量伤害、距离和节奏，谁也不会倒下。"]])
  if led():out.append(["skills_on","英雄放技能",skills_on])
  if brawl():out.append(["fast","三倍速",fast])
 elif seen().has("unit") and play in ["attack","cast"]:
  out=[["stand:","站位：默认",stance==""],["stand:near","贴身",stance=="near"],["stand:edge","射程边缘",stance=="edge"],
   ["body:","靶子：普通尸",dummy==""],["body:core:fatty","胖尸",dummy=="core:fatty"],["body:core:plague-king","瘟疫尸王",dummy=="core:plague-king"],["live","靶子会还手",live]]
 return out

func shows(m:Dictionary)->bool:
 if m.has("missing"):return false
 return play=="attack" if m.slot<0 else play=="cast" and m.slot==slot

func is_passive(m:Dictionary)->bool:
 if m.has("missing") or not unit().has("role"):return false
 var h:int=Ids.hero_index(request().unit)
 return h>=0 and int(m.slot)<5 and catalog.champion.spells[h*5+int(m.slot)].passive

# Everybody who can stand on the other side.
func chooser()->void:
 var pages:=range(book.size()).filter(func(i):return folk(i).size()>0)
 if other not in pages:other=pages[0]
 var people:=folk(other)
 var w:=minf(wide-LEFT-RIGHT-60.,760.)
 var columns:=maxi(3,int((w-20.)/148.))
 var box:=Rect2(LEFT+22.,0.,w,96.+ceilf(people.size()/float(columns))*46.)
 box.position.y=maxf(10.,tall-196.-box.size.y)
 note("block",box)
 frame(box)
 tx("选择对手",box.position.x+14.,box.position.y+22.,17,TITLE,title)
 btn("foes","关闭",Rect2(box.end.x-66.,box.position.y+9.,54.,26.))
 var y:=row(pages.map(func(i):return ["other%d"%i,book[i].name,i==other]),box.position.x+12.,box.position.y+42.,w-24.,26.,13)
 box.size.y=maxf(box.size.y,y-box.position.y+ceilf(people.size()/float(columns))*46.)
 var cw:=(w-24.)/columns
 for i in people.size():
  var k:int=people[i]
  var b:=Rect2(box.position.x+12.+(i%columns)*cw,y+4.+(i/columns)*44.,cw-4.,40.)
  note("rival%d"%k,b)
  plate(b,b.has_point(pointer),k==rival())
  portrait(false,k,Rect2(b.position+Vector2(3,3),Vector2(34,34)))
  tx(fit(catalog.units[k].name,cw-50.,14),b.position.x+43.,b.get_center().y,14,LIGHT if k==rival() else INK)

func folk(p:int)->Array:
 var out:=[]
 for g in book[p].groups:
  for d in g.items:
   if index_of.has(d.get("unit","")) and not d.has("missing"):out.append(index_of[d.unit])
 return out
