# Which check of the laboratory the command line asks for.
extends RefCounted
const NAMED={"duels":"duels_qa","clicked":"tour_ui","crawl":"crawl","steady":"steady","pace":"pace","brawls":"brawls",
 "melee":"melee_ui","fetched":"idle_qa","presses":"presses","clicks":"clicks"}

static func of(args:PackedStringArray)->String:
 if args.has("skills"):
  if args.has("wings") and not args.has("bench"):
   return "res://lab/wing_crowd.gd" if args.has("swarm") else "res://lab/wing_checks.gd"
  if args.has("swarm"):return "res://lab/skill_siege.gd" if args.has("moving") else "res://lab/skill_crowd.gd"
  return "res://lab/skill_measure.gd" if args.has("bench") else "res://lab/skills_qa.gd"
 if args.has("blows"):return "res://qa/blows.gd"
 for a in NAMED:
  if args.has(a):return "res://lab/%s.gd"%NAMED[a]
 return "res://lab/qa.gd"
