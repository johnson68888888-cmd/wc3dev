# Keep recent notices in arrival order and fade them even while the game is paused.
extends "res://ui/crest.gd"

func say(words:String,tone:="",place=null)->void:
 var now:=Time.get_ticks_msec()
 var last:Dictionary={}
 for m in news:
  if m.words==words and now<m.start+LINGER[m.tone]:last=m
 if last.is_empty():last={"words":words,"n":0}
 else:news.erase(last)
 last.tone=tone
 last.place=place
 news.append(last)
 if news.size()>3:news.pop_front()
 last.start=now
 last.n+=1
 expire=maxi(expire,now+LINGER[tone])
 queue_redraw()

func messages()->void:
 var now:=Time.get_ticks_msec()
 if now>=expire:
  news.clear()
  return
 for i in range(news.size()-1,-1,-1):
  var row:Dictionary=news[i]
  if now>=row.start+LINGER[row.tone]:news.remove_at(i)
 var y:=mid_low+12. if game.mode=="battle" else tall-40.-28.*news.size()
 for m in news:
  var rest:int=m.start+LINGER[m.tone]-now
  var a:=clampf(rest/float(FADE),0.,1.)
  var words:String=m.words+("  ×%d"%m.n if m.n>1 else "")
  var w:=width_of(words,12)*.5+34.
  var dark:=Color(.03,.025,.02,.88*a)
  across(Rect2(wide*.5-w,y-12,w,24),Color(dark,0.),dark)
  across(Rect2(wide*.5,y-12,w,24),dark,Color(dark,0.))
  tx(words,wide*.5,y,12,Color(TONES[m.tone],a),body,true)
  y+=28.
  if rest<=FADE:again()
  elif game.mode!="battle" or game.paused or game.dialog:redraw_after((rest-FADE)*.001)
