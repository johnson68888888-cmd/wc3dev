# Keys in props.json, prop-detail.json and the siege pack share the same finish on the map and in the lab.
extends RefCounted

# Minimum dry roughness, dielectric reflection, fraction of the metal map, normal strength.
const LEAF=Vector4(.79,.16,0.,.42)
const STONE=Vector4(.75,.19,0.,.94)
const WOOD=Vector4(.76,.21,.7,.85)
const CLOTH=Vector4(.8,.18,.68,.68)
const HORN=Vector4(.66,.24,.4,.69)
const FORGED=Vector4(.61,.29,.93,.7)
const ICE=Vector4(.29,.45,.05,.51)
const AMBER=Vector4(.43,.36,.24,.52)

static func finish(key:String)->Vector4:
 var name_key:=key.trim_prefix("detail-").trim_prefix("prop-").trim_prefix("siege-")
 if name_key.begins_with("arcane-") or name_key.begins_with("tide-"):
  if name_key in ["arcane-W02","arcane-W10"]:return CLOTH
  if name_key in ["arcane-keep","arcane-house","arcane-wall","arcane-gate"]:return STONE
  return FORGED
 match name_key:
  "shrub","reeds","ground-sedge","ground-meadow","ground-fern","ground-briar":return LEAF
  "ground-iceThicket","ground-iceSpire","missiles-frostDart","relics-iceShard","relics-oathCrystal":return ICE
  "missiles-acidGlob","thornwood-resin-jar","dress-amethyst":return AMBER
  "banner","canyon-wagon","canyon-supplies":return CLOTH
  "arms","relics-bloodBlade","relics-goldFeather","dress-orrery","dress-anchor","dress-lamp":return FORGED
  "thornwood-braced-pike","thornwood-net-crossbow","thornwood-amber-staff","dress-starlamp":return FORGED
  "sky-keep","sky-house","sky-wall","sky-gate":return FORGED
  "calamity-spire","calamity-sorrow-well":return HORN
  "dress-bones","dress-ribs","dress-clam","thornwood-spider-brood","thornwood-beetle-husk":return HORN
  "stone","missiles-siegeStone","canyon-ore","canyon-cliff","canyon-bridge","thornwood-antler-stone":return STONE
  "dress-pillar","dress-lavaarch","dress-basalt","dress-column","dress-menhir","dress-statue":return STONE
  "camps-campAltar","dress-coral","thornwood-boar-wallow":return STONE
 if name_key.begins_with("ground-"):return STONE
 return WOOD

static func apply(mat:ShaderMaterial,key:String)->void:
 var layer:=finish(key)
 mat.set_shader_parameter("finish",layer)
 mat.set_shader_parameter("foliage",layer==LEAF)

static func goods(view)->Dictionary:
 var items:Dictionary=view.read_json("props")
 var close:Dictionary=view.read_json("prop-detail")
 var halls:Dictionary=view.read_json("factions")
 items.meshes.merge(halls.meshes)
 items.props.merge(halls.props)
 for key in close:
  if not items.meshes.has(key):continue
  var piece:Dictionary=close[key]
  piece.glow=items.meshes[key][0].glow
  items.meshes[key]=[piece]
 return items
