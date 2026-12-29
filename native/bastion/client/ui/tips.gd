# Rich tooltips: a title with its key, the kind line, costs, text, a comparison, source rows and a faint footer.
# A spec is a Dictionary: title, color, edge, key, sub, tone, power, cost [[icon,amount,enough]], need, lines [text or
# [text,colour]], vs {name,gain,rows}, rows [[label,value,mood]] with mood 1 good and -1 bad, rows_first, foot [texts].
extends "res://ui/parts.gd"
const BONE_DIM=Color("#9d9384")
const TIP_TEXT=267.
var folds:={}
var ripe_since:=0
var ripe_last:=0
var ripe_spot:=Rect2()

# Chinese breaks anywhere except before closing marks. A number or a Latin word stays in one piece.
func fold(s:String,width:=TIP_TEXT,n:=11)->Array:
 var key:="%s|%d|%d"%[s,width,n]
 if folds.has(key):return folds[key]
 if folds.size()>600:folds.clear()
 var out:=[]
 var row:=""
 var used:=0.
 var i:=0
 while i<s.length():
  var word:=s[i]
  i+=1
  if word=="\n":
   out.append(row.strip_edges())
   row=""
   used=0.
   continue
  if word.unicode_at(0)<256 and word!=" ":
   while i<s.length() and s.unicode_at(i)<256 and s[i]!=" ":
    word+=s[i]
    i+=1
  while i<s.length() and s[i] in "，。、；：！？）％」》…":
   word+=s[i]
   i+=1
  var w:=width_of(word,n)
  if used+w>width and row!="":
   out.append(row.strip_edges())
   row=""
   used=0.
   if word==" ":continue
  row+=word
  used+=w
 if row.strip_edges()!="":out.append(row.strip_edges())
 folds[key]=out
 return out

# Like `note`, with the spec built only while the mouse is there.
func rich(id:String,box:Rect2,make:Callable)->void:
 note(id,box)
 if box.has_point(pointer):
  var d:Dictionary=make.call()
  if not d.is_empty():tip=[Rect2(box.position+at,box.size),[d.get("title","")],d]

func signed(v:float,digits:=0,unit:="")->String:
 var s:=String.num(absf(v),digits)
 if s.contains("."):s=s.rstrip("0").trim_suffix(".")
 return ("-" if v<0. else "+")+s+unit

# Shown after a short rest, at once while moving from one control to the next.
func ripe(box:Rect2)->bool:
 var now:=Time.get_ticks_msec()
 if box!=ripe_spot:
  ripe_spot=box
  ripe_since=now if now-ripe_last>400 else now-300
  if ripe_since==now:get_tree().create_timer(.31).timeout.connect(queue_redraw)
 if now-ripe_since<300 and not game.qa:return false
 ripe_last=now
 return true

func rich_tip(box:Rect2,d:Dictionary)->void:
 if not ripe(box):return
 var tint:Color=d.get("color",TITLE)
 var parts:=[]
 var head:Array=fold(d.title,TIP_TEXT-(30. if d.has("key") else 0.),13)
 for i in head.size():parts.append([head[i],13,tint,18.,title,"",INK])
 parts.append(["-",0,GOLD,11.,body,"",INK])
 if d.get("sub","")!="":
  for s in fold(d.sub,TIP_TEXT,10):parts.append([s,10,d.get("tone",BONE_DIM),15.,body,"",INK])
 if d.has("power"):parts.append(["战力",11,BONE_DIM,19.,body,"!"+str(int(d.power)),TITLE])
 if d.has("cost"):parts.append(["$",11,INK,21.,body,"",INK])
 if d.get("need","")!="":
  for s in fold(d.need,TIP_TEXT):parts.append([s,11,EMBER,17.,body,"",INK])
 tip_details(d,parts)
 var w:=142.
 var h:=0.
 for p in parts:
  h+=p[3]
  if p[1]==0:continue
  var side:=0. if p[5]=="" else width_of(p[5].trim_prefix("!"),13,numbers)+(6. if p[5][0]=="!" else 18.)
  w=maxf(w,width_of(p[0],p[1],p[4])+side)
 if d.has("key"):w=maxf(w,width_of(head[0],13,title)+maxf(12.,width_of(d.key,9,numbers)+6.)+12.)
 w=minf(w,TIP_TEXT)
 var area:=Rect2(0,0,w+23.,h+19.)
 area.position.x=clampf(box.position.x,7.,maxf(7.,wide-7.-area.size.x))
 area.position.y=box.position.y-area.size.y-7.
 if area.position.y<7.:area.position.y=minf(box.end.y+7.,maxf(7.,tall-area.size.y-7.))
 paint_tip(area,w,d,parts)

func tip_details(d:Dictionary,parts:Array)->void:
 var words:=[]
 for l in d.get("lines",[]):
  var s:String=l if l is String else l[0]
  for q in fold(s):words.append([q,11,INK if l is String else l[1],16.8,body,"",INK])
 var rows:=[]
 for r in d.get("rows",[]):
  var mood:int=r[2] if r.size()>2 else 0
  rows.append([r[0],11,FAINT,16.5,body,str(r[1]),INK if not mood else (UP if mood>0 else EMBER)])
 if d.get("rows_first",false):
  parts.append_array(rows)
  if not rows.is_empty() and not words.is_empty():parts.append(["~",0,LINE,9.,body,"",INK])
  parts.append_array(words)
 else:
  parts.append_array(words)
  if not rows.is_empty():
   parts.append(["~",0,LINE,9.,body,"",INK])
   parts.append_array(rows)
 if d.has("vs"):
  var gain:int=d.vs.gain
  parts.append(["~",0,LINE,9.,body,"",INK])
  for s in fold("对比 "+d.vs.name,TIP_TEXT,10):parts.append([s,10,BONE_DIM,15.,body,"",INK])
  parts.append(["战力",11,BONE_DIM,18.,body,"!"+("+" if gain>0 else "")+str(gain),UP if gain>0 else (EMBER if gain<0
   else INK)])
  for r in d.vs.rows:parts.append([r[0],11,UP if r[1] else EMBER,16.,body,"",INK])
 if not d.get("foot",[]).is_empty():
  parts.append(["~",0,LINE,9.,body,"",INK])
  for l in d.foot:
   for s in fold(l,TIP_TEXT,10):parts.append([s,10,FAINT,14.8,body,"",INK])

func paint_tip(area:Rect2,w:float,d:Dictionary,parts:Array)->void:
 bordered_panel(area,14.,Color(.094,.078,.067,.97),Color(.039,.035,.031,.98),Color(GOLD,.6))
 if d.has("edge"):draw_rect(Rect2(area.position,Vector2(area.size.x,2.)),d.edge)
 var x:=area.position.x+11.5
 var y:=area.position.y+9.
 for p in parts:
  var mid:float=y+p[3]*.5
  if p[0]=="-":
   across(Rect2(x,mid,w,1),Color(GOLD,.6),Color(GOLD,.05))
   jewel(x+w*.5,mid,3.)
  elif p[0]=="~":draw_rect(Rect2(x,mid,w,1),Color(GOLD,.22))
  elif p[0]=="$":
   var cx:=x
   for c in d.cost:
    icon(c[0],Rect2(cx,mid-8,16,16))
    var many:=str(int(c[1]))
    tx(many,cx+20,mid,12,INK if c[2] else EMBER,numbers)
    cx+=32.+width_of(many,12,numbers)
  else:
   tx(p[0],x,mid,p[1],p[2],p[4])
   if p[5]!="":
    if p[5][0]=="!":tx(p[5].substr(1),x+width_of(p[0],p[1],p[4])+6.,mid,13,p[6],numbers)
    else:rtx(p[5],x+w,mid,11,p[6],numbers if p[5].unicode_at(0)<256 else body)
  y+=p[3]
 if d.has("key"):cap(d.key,area.end.x-11.5-maxf(12.,width_of(d.key,9,numbers)+6.),area.position.y+12.)
