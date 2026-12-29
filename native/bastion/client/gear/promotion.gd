# Promotion and gem sockets for the selected item.
extends "res://gear/inscription.gd"

func choice_height()->float:return 84. if Words.english else 65.

func promote_tray(g:Dictionary)->void:
 var orange:bool=g.q==3
 var leg=chosen_legend(g)
 var give:=orange and route<0
 var list:=donors()
 var about:=legend_text(leg) if leg!=null else (tr("选择传奇效果") if orange else tr("保留强化与词条"))
 var words:=fold(about,172.,10)
 var flow:=maxf(51.6,words.size()*15.+10.)
 var rows:=ceili(list.size()/8.)
 var mid:=0.
 if orange:mid=(rows*36.+(5. if rows else 0.)+25. if give else choice_height())+8.3
 var y:=anvil(tr("升品"),flow+8.3+mid+33.)
 var x:=TRAY_RIGHT-319.2
 promotion_preview(g,leg,words,x,y,flow)
 y+=flow+8.3
 if orange and give:
  y=donor_grid(list,rows,leg,x,y)
 elif orange:
  y=legend_choices(g,x,y)
 foot_rule(y)
 y+=20.5
 var cost:int=rules.stores.promote[g.q]
 cost_mark(2,cost,x,y)
 var lack:bool=state.items.mats[2]<cost
 var want:=orange and leg==null
 var s:=tr("升品石不足") if lack else (tr("确认献祭") if give else tr("确认升品"))
 var about_btn:=tr("需要 {0} 颗升品石，当前仅有 {1} 颗").format([int(cost),int(state.items.mats[2])]) if lack \
  else ((tr("请先选择一件未锁定的橙装作为祭品") if give
  else tr("请先选择一项传奇效果")) if want else (tr("消耗选中的橙装祭品转移传奇效果并升品") if give else tr("消耗 {0} 颗升品石提升装备品质").format([
   int(cost)])))
 var bw:=width_of(s,11)+14.
 small_knob("rise",s,Rect2(x+308.4-bw,y-12.5,bw,25),false,not lack and not want,func():return {"title":tr("确认献祭") \
  if give \
  else tr("确认升品"),"lines":[about_btn]})

func promotion_preview(g:Dictionary,leg,words:Array,x:float,y:float,flow:float)->void:
 draw_rect(Rect2(x,y,308.4,flow),WELL)
 var text_w:=0.
 for s in words:text_w=maxf(text_w,width_of(s,10))
 var cx:=x+154.2-(41.6*2.+22.+5.+text_w)*.5
 var cy:=y+flow*.5
 var a:=Rect2(cx,cy-20.8,41.6,41.6)
 var b:=Rect2(cx+63.6,cy-20.8,41.6,41.6)
 glyph(g,a,2.)
 tx("→",cx+52.6,cy,12,LIGHT,body,true)
 if leg!=null:legendary(leg,b)
 else:base_icon(int(g.base),b)
 rim(b,QUALITY[int(g.q)+1],2.)
 for box in [a,b]:
  if g.level>0:outlined_level(int(g.level),box)
 rich("block",a,gear_tip.bind(g))
 rich("block",b,promoted_tip.bind(g))
 for i in words.size():tx(words[i],b.end.x+5,cy-(words.size()-1)*7.5+i*15.,10,INK)

func donor_grid(list:Array,rows:int,leg,x:float,y:float)->float:
 for i in list.size():
  var box:=Rect2(x+(i%8)*38.9,y+floori(i/8.)*36.,35.6,32.7)
  var other:Dictionary=state.items.slots[list[i]]
  note("donor%d"%list[i],box)
  plate(box,box.has_point(pointer),donor==list[i])
  glyph(other,Rect2(box.get_center()-Vector2(13.3,13.3),Vector2(26.6,26.6)),1.)
  rich("donor%d"%list[i],box,func():return {"title":tr("{0}（{1} 级）").format([label(other),int(other.lv)]),
   "color":QUALITY[4], \
   "lines":[legend_text(other.leg)]})
 y+=rows*36.+(5. if rows else 0.)
 if leg!=null:tx(tr("永久消耗 · {0}（{1} 级）").format([label(state.items.slots[donor]),int(state.items.slots[donor].lv)]),
  x,y+12.5,11,EMBER)
 else:tx(tr("无可用祭品") if list.is_empty() else tr("选择祭品"),x,y+12.5,11,INK)
 small_knob("route0",tr("返回"),Rect2(x+308.4-40,y,40,25))
 y+=33.3
 return y

func legend_choices(g:Dictionary,x:float,y:float)->float:
 var n:int=g.choices.size()+1
 var w:=(308.4-5.*(n-1))/n
 for i in n:
  var box:=Rect2(x+i*(w+5.),y,w,choice_height())
  var last:=i==n-1
  var id:="route%d"%i if not last else "route-1"
  note(id,box)
  var on:=route==i and not last
  plate(box,box.has_point(pointer),on)
  var pic:=Rect2(box.get_center().x-19,y+5,38,38)
  if last:mat_icon(2,pic)
  else:legend_icon(g.choices[i],pic)
  var words:String=tr("献祭") if last else rules.stores.legends[g.choices[i]].name
  var ink:=LIGHT if on else (INK if last or box.has_point(pointer) else BONE_DIM)
  if Words.english:caption(words,box.grow_individual(0,-43,0,0),11,ink)
  else:tx(fit(words,w-4.,10),box.get_center().x,y+54,10,ink,body,true)
  if last:rich(id,box,func():return {"title":tr("献祭刻印"),"lines":[tr("消耗一件未锁定的橙装，转移其传奇效果，退还宝石")]})
  else:
   var k:int=g.choices[i]
   rich(id,box,func():return {"title":rules.stores.legends[k].name,"color":QUALITY[4],"lines":[legend_text(k)]})
 y+=choice_height()+8.3
 return y

func outlined_level(n:int,box:Rect2)->void:
 var s:="+%d"%n
 var x:=box.end.x-3-width_of(s,9,numbers)
 outlined(s,x,box.end.y-3,9,INK)

func socket_tray(g:Dictionary)->void:
 var count:int=g.holes.size()
 hole=clampi(hole,0,maxi(0,count-1))
 var now=g.holes[hole] if count>0 else null
 var stock:=[]
 for j in range(3,12):
  if state.items.mats[j]>0:stock.append(j)
 var h:=23.4+18.
 if count>0:
  h+=5.8+25.+5.8+15.+stock.size()*33.8
  if now!=null:h+=33.8
 var box:=Rect2(TRAY_RIGHT-266.7,TRAY_LOW-h,266.7,h)
 tray(box)
 var x:=box.position.x+11.7
 var w:=box.size.x-23.4
 var y:=box.position.y+11.7
 tx(tr("镶嵌 · {0}").format([(tr("选择宝石孔") if count>0 else tr("此装备没有孔"))]),x,y+9,12,WARM,title)
 small_knob("benchoff",tr("收起"),Rect2(box.end.x-7.5-32,box.position.y+7.5,32,21))
 if count==0:return
 y+=23.8
 var bx:=x
 for i in count:
  var s:="%d · %s"%[i+1,tr("空孔") if g.holes[i]==null else rules.stores.mats[g.holes[i]]]
  var bw:=width_of(s,10)+10.
  small_knob("hole%d"%i,s,Rect2(bx,y,bw,25),i==hole)
  bx+=bw+3.5
 y+=30.8
 if now!=null:
  small_knob("eject",tr("免费取下 · {0}").format([jewel_text(g,int(now))]),Rect2(x,y,w,28))
  y+=33.8
 tx(tr("库存 · 点击镶嵌，替换时退回原宝石") if not stock.is_empty() else tr("库存没有宝石"),x,y+7,10,INK)
 y+=20.8
 for j in stock:
  var same:bool=now!=null and int(now)==j
  var b:=Rect2(x,y,w,28)
  var id:="gem%d"%j if not same else "block"
  var hot:=knob(id,b,false,not same)
  mat_icon(j,Rect2(x+6,y+5,18.3,18.3))
  tx("%s ×%d"%[jewel_text(g,j),state.items.mats[j]],x+30,y+14,11,Color(WARM if hot else INK,.55 if same else 1.))
  rich(id,b,func():return {"title":rules.stores.mats[j],"lines":[tr("当前宝石孔已镶嵌此宝石") if same \
   else tr("{0} · 点击镶嵌（替换免费退回原宝石）").format([jewel_text(g,j)])]})
  y+=33.8
