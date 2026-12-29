# Sounds of the visible buildings, sampled with their existing construction and firing updates.
extends RefCounted
const GUNS={"tower":"atk-tower","ballista":"atk-ballista","catapult":"atk-stone",
 "frost":"atk-frost","dock":"atk-artillery","spike":"atk-bone"}

static func work(audio,b:Dictionary,action:String,kind:="work")->void:
 var key:String=audio.site(b)
 var material:String="stone" if key=="house" and b.tier>0 else audio.book.materials.get(key,"")
 var p:=Vector3(b.x,b.y+1.,b.z)
 audio.cue("b-"+material+"-"+action,p,kind)
 if action=="built" and key=="totem":audio.cue("cast-totem",p,"room")
 if action=="up" and key=="house":audio.cue("job-raise",p,"room")

static func change(audio,b:Dictionary,old:Dictionary)->void:
 if audio.host.muted or audio.step<0:return
 if old.is_empty():
  if b.progress<.15:work(audio,b,"place")
  return
 if b.tier>old.tier:work(audio,b,"up")
 if b.progress>=1. and old.progress<1.:work(audio,b,"built")
 if b.repair and not old.repair:work(audio,b,"mend")
 if b.hp<old.hp and b.fresh:work(audio,b,"hit2" if old.hp-b.hp>=40 else "hit","wound")
 var p:=Vector3(b.x,b.y+1.,b.z)
 if b.open!=old.open:audio.cue("job-gate-up" if b.open else "job-gate-down",p,"work")
 if b.crew.size()!=old.crew.size():
  audio.cue("job-recall" if b.crew.size()>old.crew.size() else "job-lift",p,"work")
 # Only ordinary batteries reset their cooldown on the release step. Mechanical and arcane towers have move events.
 if b.cool>old.cool:
  var key:String=audio.site(b)
  if GUNS.has(key):audio.cue(GUNS[key],p,"shot")
