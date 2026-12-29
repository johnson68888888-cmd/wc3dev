# Which pose a calamity shows. Its walk keeps to the ground it covers, and one move flows into the next.
extends RefCounted
const IDLE:=0
const WALK:=1
# Steps it takes to flow into a move, and back into standing or walking.
const INTO:=3.
const BACK:=5.
# Steps without a stride after which a walker stands, and after which nothing is known of the pose before.
const STILL:=3.
const STALE:=6.
var known:={}

# The frame to show, the one it comes from and how much of that is left.
func pose(a:Dictionary,f:Dictionary,p:Vector3,step:float,great:float)->Vector3:
 var s:Dictionary=known.get(a.id,{})
 if s.is_empty() or s.form!=a.form or step<s.step or step-s.step>STALE:
  s={form=a.form,step=step,at=p,phase=0.,still=0.,clip=a.clip,start=a.start,since=step-BACK,past=0.,frame=0.}
  known[a.id]=s
 var moved:=Vector2(p.x-s.at.x,p.z-s.at.z).length()
 s.still=0. if moved>.002*(step-s.step) else s.still+step-s.step
 var id:int=IDLE if a.clip==WALK and s.still>STILL else a.clip
 # Only a move begins anew with its own clock.
 var start:float=a.start if id>WALK else 0.
 if id!=s.clip or start!=s.start and id>WALK:
  s.past=s.frame
  # A frame that came late does not eat up the way over.
  s.since=maxf(s.step,step-1.)
  if id==WALK:s.phase=0.
 s.clip=id
 s.start=start
 s.phase=fposmod(s.phase+moved/maxf(f.stride*great,.1),1.)
 s.at=p
 s.step=step
 var clip:Dictionary=f.clips[id]
 var u:float=s.phase
 if id!=WALK:
  u=maxf(0.,(step-a.start)*.05)/clip.seconds
  u=fposmod(u,1.) if id==IDLE else clampf(u,0.,1.)
 s.frame=clip.start+u*(clip.frames-1.)
 return Vector3(s.frame,s.past,1.-smoothstep(0.,INTO if id>WALK else BACK,step-s.since))

# Nobody sees it now, so there is no pose to flow out of.
func forget(a:Dictionary)->void:
 known.erase(a.id)
