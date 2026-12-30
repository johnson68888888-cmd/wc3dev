# The heavy shapes of the father's clock and of the riveted chain. world/ahead.gd makes them on other threads.
extends RefCounted
const Clock=preload("res://skills/clockwork.gd")
const Fracture=preload("res://deeds/father/fracture.gd")
const Shards=preload("res://deeds/father/shards.gd")
const Fault=preload("res://deeds/father/fault.gd")
const Link=preload("res://deeds/link.gd")
const TAG="father-"
const PAIRS=["dial","crystal","bridge","minute","dialbreak"]

static func recipes()->Dictionary:
 var out:={TAG+"setts":setts,TAG+"link":Link.mesh.bind(true)}
 for key in PAIRS:
  for low in [false,true]:out[name_of(key,low)]=piece.bind(key,low)
 return out

static func name_of(key:String,low:bool)->String:return TAG+key+("-low" if low else "")

static func piece(key:String,low:bool)->Mesh:
 match key:
  "dial":return Fracture.new().make(low)
  "crystal":return Fracture.new().crystal(low)
  "bridge":return Fracture.Hands.new().bridge(low,Clock.pivots())
  "minute":return Fracture.Hands.new().hand(Clock.HANDS.find(key),low)
 return Shards.new().make(low)

static func setts()->ArrayMesh:return Fault.new().make()

static func taken(key:String,low:=false)->Mesh:
 return load("res://world/ahead.gd").take(name_of(key,low))
