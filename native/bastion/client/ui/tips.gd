# Rich tooltips: a title with its key, the kind line, costs, text, a comparison, source rows and a faint footer.
# A spec is a Dictionary: title, color, edge, key, sub, tone, power, cost [[icon,amount,enough]], need, lines [text or
# [text,colour]], vs {name,gain,rows}, rows [[label,value,mood]] with mood 1 good and -1 bad, rows_first, foot [texts].
extends "res://ui/parts.gd"
const BONE_DIM=Color("#9d9384")
# One wake-up for a stationary cursor or fading text. A running match already supplies step updates.
var wake:=Timer.new()

func _init()->void:
 add_child(wake)
 wake.one_shot=true
 wake.timeout.connect(queue_redraw)

func redraw_after(seconds:float)->void:
 if wake.is_stopped() or wake.time_left>seconds:wake.start(seconds)

func again()->void:
 if game.mode!="battle" or game.paused or game.dialog:redraw_after(1./30.)

const HOVER_MS=120
var ripe_since:=0
var ripe_last:=0
var ripe_spot:=Rect2()

# Like `note`, with the spec built only while the mouse is there.
func rich(id:String,box:Rect2,make:Callable)->void:
 note(id,box)
 if box.has_point(pointer):
  var d:Dictionary=make.call()
  if not d.is_empty():tip=[window_box(box),[d.get("title","")],d]

func signed(v:float,digits:=0,unit:="")->String:
 var s:=String.num(absf(v),digits)
 if s.contains("."):s=s.rstrip("0").trim_suffix(".")
 return ("-" if v<0. else "+")+s+unit

# Shown after a short rest, at once while moving from one control to the next.
func ripe(box:Rect2,now:=Time.get_ticks_msec())->bool:
 if box!=ripe_spot:
  ripe_spot=box
  ripe_since=now if ripe_last==0 or now-ripe_last>400 else now-HOVER_MS
 if now-ripe_since<HOVER_MS:
  redraw_after((HOVER_MS+1.-now+ripe_since)*.001)
  return false
 ripe_last=now
 return true

var avoid_plate:=Rect2()
const GAP=7.

# Use a flank when neither vertical space fits, then keep clear of the wave dial and boss bars.
func tip_area(box:Rect2,size:Vector2)->Rect2:
 var left:=box.position.x-GAP*2.
 var right:=wide-box.end.x-GAP*2.
 var above:=box.position.y-GAP*2.
 var below:=tall-box.end.y-GAP*2.
 var vertical:=minf(maxf(above,below)/size.y,(wide-GAP*2.)/size.x)
 var side:=minf(maxf(left,right)/size.x,(tall-GAP*2.)/size.y)
 var factor:=clampf(maxf(vertical,side),.01,1.)
 var extent:=size*factor
 var x:=clampf(box.position.x,GAP,wide-extent.x-GAP)
 var y:=box.position.y-extent.y-GAP
 if above<extent.y:
  if below>=extent.y:y=box.end.y+GAP
  else:
   x=box.position.x-extent.x-GAP if left>right else box.end.x+GAP
   y=clampf(box.position.y,GAP,tall-extent.y-GAP)
 var area:=Rect2(Vector2(x,y),extent)
 if avoid_plate.has_area() and area.intersects(avoid_plate):
  var edge:=avoid_plate.position.x-extent.x-GAP
  if box.get_center().x>=wide*.5:edge=avoid_plate.end.x+GAP
  var next:=Rect2(edge,y,extent.x,extent.y)
  if edge>=GAP and next.end.x<=wide-GAP and not next.intersects(box):area=next
  else:
   y=maxf(box.end.y,avoid_plate.end.y)+GAP
   if y+extent.y<=tall-GAP:area.position.y=y
 if factor<1.:
  zoomed(factor)
  place(0.,0.)
 return Rect2(area.position/factor,size)

func rich_tip(box:Rect2,d:Dictionary)->void:
 if not game.qa and not ripe(box):return
 var tint:Color=d.get("color",TITLE)
 var parts:=[]
 var head:Array=fold(d.title,TIP_TEXT-(30. if d.has("key") else 0.),13,title if Words.english else body)
 for i in head.size():parts.append([head[i],13,tint,18.,title,"",INK])
 parts.append(["-",0,GOLD,11.,body,"",INK])
 if d.get("sub","")!="":
  for s in fold(d.sub,TIP_TEXT,10):parts.append([s,10,d.get("tone",BONE_DIM),15.,body,"",INK])
 if d.has("power"):parts.append([tr("战力"),11,BONE_DIM,19.,body,"!"+str(int(d.power)),TITLE])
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
 var area:=tip_area(box,Vector2(w+23.,h+19.))
 paint_tip(area,w,d,parts)
 seat(0,0)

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
  for s in fold(tr("对比 {0}").format([d.vs.name]),TIP_TEXT,10):parts.append([s,10,BONE_DIM,15.,body,"",INK])
  parts.append([tr("战力"),11,BONE_DIM,18.,body,"!"+("+" if gain>0 else "")+str(gain),UP if gain>0 else (EMBER if gain<0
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
