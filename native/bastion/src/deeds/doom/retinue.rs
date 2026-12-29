//! Those who serve the pale widow: a guard, a warlock and an executioner. They step out of her coffins, walk like
//! everybody else, and have a plain blow and one great skill each. Both they and the coffins can be struck.
use super::*;
use crate::kinds::UnitKind;
use crate::war::Blow;

/// How wide the guard stabs and the executioner mows.
const STAB: f32 = 1.1;
const MOWS: f32 = 1.35;
/// Out of the coffin: he stands in it until `FROM`, and is `FAR` metres before it at `TO`.
mod steps {
    pub const FROM: f32 = 0.28;
    pub const TO: f32 = 0.95;
    pub const FAR: f32 = 6.;
    /// Nobody strikes him before that.
    pub const OPEN: f32 = 0.5;
}
/// Three rushes of the guard; each throws a crescent of blood `RUNS` metres on.
pub mod moons {
    pub const RUSH: f32 = 3.6;
    /// Seconds a rush takes, up to its blow.
    pub const QUICK: f32 = 0.12;
    pub const RUNS: f32 = 13.;
    pub const HALF: f32 = 3.1;
    pub const OVER: f32 = 0.3;
    pub const SHARE: f32 = 0.5;
}
/// The warlock's star of blood goes to pieces over the crowd: spears for `LASTS` seconds, then they burst.
pub mod star {
    pub const R: f32 = 6.4;
    pub const HIGH: f32 = 10.5;
    pub const FALLS: f32 = 0.3;
    pub const LASTS: f32 = 0.45;
    pub const SHARE: f32 = 0.85;
    pub const BURSTS: f32 = 1.15;
    pub const BURST: f32 = 0.5;
}
/// The executioner leaps on the thick of them from second `UP`; what he hooks he draws in, and it bursts.
pub mod harvest {
    pub const UP: f32 = 0.3;
    pub const HIGH: f32 = 9.;
    pub const R: f32 = 7.;
    pub const SHARE: f32 = 1.1;
    pub const DRAWS: f32 = 0.32;
    pub const BURSTS: f32 = 0.42;
    pub const BURST: f32 = 0.8;
}
/// Her skirt on the ground: how far it reaches behind and before her, how wide it is, how fast one steps aside.
mod skirt {
    pub const BACK: f32 = -5.;
    pub const AHEAD: f32 = 1.;
    pub const R: f32 = 5.;
    pub const SPEED: f32 = 9.;
}
const TURN: f32 = 4.;

#[derive(Clone, Deserialize)]
pub struct Act {
    pub seconds: f32,
    pub hits: Vec<f32>,
}
/// One of the three as data, in the widow's metres. `wait` and `skill`: seconds between two blows and two skills;
/// `from`: how close he must be for the skill; `fall`: how long he takes to die.
#[derive(Clone, Deserialize)]
pub struct Servitor {
    pub unit: UnitKind,
    pub reach: f32,
    pub share: f32,
    pub wait: f32,
    pub skill: f32,
    pub from: f32,
    pub strike: Act,
    pub feat: Act,
    pub emerge: f32,
    pub fall: f32,
}
#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Task {
    Rest,
    Emerge,
    Strike,
    Feat,
}
#[derive(Clone, Deserialize, Serialize)]
pub struct Servant {
    pub id: u32,
    /// Which of the three, by his place among the coffins.
    pub who: usize,
    /// His lady, or himself in the laboratory.
    pub by: u32,
    h: Hand,
    /// When he goes back to what he came from.
    until: u32,
    pub act: Task,
    pub t: f32,
    was: f32,
    /// Seconds until the next blow and the next skill. They run while he is at nothing.
    rest: f32,
    skill: f32,
    mark: u32,
    /// Where his skill is aimed, and where he stood as it began.
    aim: P,
    left: P,
}
/// What the picture needs of one of them, alive or dead. `fell`: seconds since then, below 0 while he lives.
#[derive(Clone)]
pub struct Attendant {
    pub who: usize,
    pub act: Task,
    pub t: f32,
    pub p: P,
    pub prev: P,
    pub fell: f32,
}
impl crate::kinds::roster::Plays for Servitor {
    fn kinds(&self) -> impl Iterator<Item = UnitKind> {
        std::iter::once(self.unit)
    }
}
impl Servitor {
    fn act(&self, of: Task) -> Option<&Act> {
        match of {
            Task::Strike => Some(&self.strike),
            Task::Feat => Some(&self.feat),
            _ => None,
        }
    }
    fn seconds(&self, of: Task) -> f32 {
        self.act(of).map_or(self.emerge, |a| a.seconds)
    }
}
impl Book {
    pub fn servitor(&self, k: UnitKind) -> Option<(usize, &Servitor)> {
        self.servants.place(k).map(|i| (i, &self.servants[i]))
    }
}
impl Servant {
    /// How far through the leap of the executioner's skill at second `t`, 0..1.
    fn leapt(&self, d: &Servitor, t: f32) -> f32 {
        if self.who != HEADSMAN || self.act != Task::Feat {
            return 0.;
        }
        ((t - harvest::UP) / (d.feat.hits[0] - harvest::UP)).clamp(0., 1.)
    }
}
/// Their places in the row of coffins, from her left to her right.
pub const WARLOCK: usize = 0;
pub const HEADSMAN: usize = 1;
pub const GUARD: usize = 2;

impl State {
    fn servant_of(&self, r: &Rules, u: &Body) -> Option<&Servant> {
        r.doom.servitor(u.k)?;
        self.doom.servants.iter().find(|s| s.id == u.id && s.act != Task::Rest)
    }
    /// First pose and number of poses of each move as tools/retinue.mjs bakes them.
    pub fn servant_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        let s = self.servant_of(r, u)?;
        let (first, n) = match s.act {
            Task::Strike => (80., 32.),
            Task::Feat => (112., 44.),
            _ => (156., 24.),
        };
        let over = r.doom.servants[s.who].seconds(s.act);
        let at = |t: f32| first + (n - 1.) * (t / over).clamp(0., 1.);
        Some((at(s.t), at(s.t) - at(s.was)))
    }
    /// Metres the leaping executioner is off the ground, and a step ago.
    pub fn servant_lift(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        let s = self.servant_of(r, u)?;
        let d = &r.doom.servants[s.who];
        let high = |t: f32| {
            let u = s.leapt(d, t);
            harvest::HIGH * s.h.k * 4. * u * (1. - u)
        };
        (s.act == Task::Feat && s.who == HEADSMAN).then(|| (high(s.t), high(s.was)))
    }
    pub(super) fn attendants(&self, r: &Rules, out: &mut Vec<Attendant>) {
        out.clear();
        if self.doom.serial == 0 {
            return;
        }
        for u in self.units.iter().filter(|u| self.visible(u.pos)) {
            let Some((who, _)) = r.doom.servitor(u.k) else { continue };
            let s = self.doom.servants.iter().find(|s| s.id == u.id);
            let (act, t) = s.map_or((Task::Rest, 0.), |s| (s.act, s.t));
            let fell = if u.alive() { -1. } else { u.age as f32 * DT };
            out.push(Attendant { who, act, t, p: u.pos, prev: u.prev, fell })
        }
    }
}
impl Doom {
    /// Whether the next round of this one begins with the coming step, in the laboratory.
    pub fn at_it(&self, id: u32) -> bool {
        self.servants.iter().any(|s| s.id == id && matches!(s.act, Task::Strike | Task::Feat))
    }
    pub fn rested(&self, id: u32) -> bool {
        self.servants.iter().any(|s| s.id == id && s.act == Task::Rest && s.skill > 0. && s.skill <= DT)
    }
}
impl Sim {
    pub(super) fn place_of(&self, id: u32) -> Option<usize> {
        self.near.index_of(&id).copied().or_else(|| self.s.units.iter().position(|u| u.id == id))
    }
    /// He or it is gone without anybody's credit.
    fn sink(&mut self, id: u32) {
        if let Some(i) = self.place_of(id).filter(|&i| self.s.units[i].alive()) {
            let u = &mut self.s.units[i];
            u.hp = 0.;
            u.credit = None
        }
    }
    /// All she called before goes as she calls again.
    pub(super) fn dismiss(&mut self, by: u32) {
        let d = &self.s.doom;
        let hers = d.servants.iter().filter(|s| s.by == by).map(|s| s.id);
        let ids: Vec<u32> = hers.chain(d.coffins.iter().filter(|c| c.by == by).map(|c| c.id)).collect();
        for id in ids {
            self.sink(id)
        }
    }
    /// The lid falls: he who lies in it steps out.
    pub(super) fn step_out(&mut self, r: &Rules, c: &Coffin) {
        if self.s.units.len() >= MAX_BODIES {
            return;
        }
        let p = if self.field.free(c.p) { c.p } else { self.field.opening(c.p).unwrap_or(c.p) };
        self.s.spawn(r, c.h.seat, r.doom.servants[c.who].unit, p, false);
        let u = self.s.units.last_mut().unwrap();
        (u.yaw, u.hide, u.cool) = (c.yaw, 1., self.s.step + 3);
        let id = u.id;
        self.enlist(id, c.who, c.by, c.h, c.at + ticks(summon::LASTS), Task::Emerge)
    }
    fn enlist(&mut self, id: u32, who: usize, by: u32, h: Hand, until: u32, act: Task) {
        // The skills of the three do not all come at once.
        // On show it answers at once.
        let skill = if self.staged() && by == id { 0. } else { 0.3 + 0.5 * [2., 0., 1.][who] };
        let at = P(0., 0.);
        let h = Hand { id, ..h };
        let own = Servant { id, who, by, h, until, act, t: 0., was: 0., rest: 0., skill, mark: 0, aim: at, left: at };
        self.s.doom.serial += 1;
        self.s.doom.servants.push(own)
    }
    pub(super) fn attend(&mut self, r: &Rules) {
        if self.staged() {
            self.exhibit_servants(r)
        }
        if self.s.doom.servants.is_empty() {
            return;
        }
        let mut all = std::mem::take(&mut self.s.doom.servants);
        all.retain_mut(|s| {
            let stays = self.serve(r, s);
            if !stays {
                self.sink(s.id);
                self.call_off(s.id)
            }
            stays
        });
        self.s.doom.servants = all
    }
    /// One that stands in the laboratory by himself is his own master.
    fn exhibit_servants(&mut self, r: &Rules) {
        let alone = |u: &&Body| u.alive() && !self.s.doom.servants.iter().any(|s| s.id == u.id);
        let new: Vec<_> =
            self.s.units.iter().filter(alone).filter_map(|u| Some((*u, r.doom.servitor(u.k)?.0))).collect();
        for (u, who) in new {
            let h = Hand { id: u.id, seat: u.seat, form: war::VIGIL, might: 1., k: r.war.forms[war::VIGIL].scale };
            self.enlist(u.id, who, u.id, h, u32::MAX, Task::Rest)
        }
    }
    /// One step of one of them. False once he is no more.
    fn serve(&mut self, r: &Rules, s: &mut Servant) -> bool {
        let now = self.s.step;
        let Some(i) = self.place_of(s.id).filter(|&i| self.s.units[i].alive()) else { return false };
        let lady = self.s.war.actors.iter().find(|a| a.id == s.by && a.clip != war::DEATH).copied();
        if s.by != s.id {
            let Some(a) = lady else { return false };
            // They swear themselves to what she becomes, and are not called back any more.
            if a.form == war::ANCESTOR || r.war.forms[a.form].clips[a.clip].key == Stunt::Redden {
                s.until = u32::MAX
            }
        }
        if now >= s.until {
            return false;
        }
        s.was = s.t;
        s.t += DT;
        let u = &mut self.s.units[i];
        // He never strikes the common blow of the crowd or of a soldier.
        (u.windup, u.swing) = (0, 0);
        if self.s.teams.guided(u.seat) {
            u.cool = now + 3
        }
        u.hide = if s.act == Task::Emerge && s.t < steps::OPEN { 1. } else { 0. };
        if s.act == Task::Rest {
            self.ponder(r, s, i)
        } else {
            self.enact(r, s, i)
        }
        if let Some(a) = lady.filter(|a| s.act != Task::Emerge && !self.s.buried(r, a)) {
            self.make_way(r, &a, i)
        }
        true
    }
    fn stand(&mut self, i: usize) {
        let u = &mut self.s.units[i];
        u.prev = u.pos;
        u.condition.casting = self.s.step + 1
    }
    fn carry(&mut self, i: usize, q: P) {
        if self.field.pass(q, self.s.units[i].seat) {
            self.s.units[i].pos = q
        }
    }
    /// Nobody stands in her train: who is caught in it walks out of it.
    fn make_way(&mut self, r: &Rules, lady: &Lord, i: usize) {
        let k = r.war.forms[lady.form].scale;
        let (s, c) = math::sin_cos(lady.yaw);
        let u = self.s.units[i].pos;
        let (x, z) = ((u.0 - lady.last.0) / k, (u.1 - lady.last.1) / k);
        let along = (x * s + z * c).clamp(skirt::BACK, skirt::AHEAD);
        let (ox, oz) = (x - s * along, z - c * along);
        let d = math::hypot(ox, oz);
        if d >= skirt::R {
            return;
        }
        let by = (skirt::R - d).min(skirt::SPEED * DT) * k;
        // Right on her line: to her right.
        let (ux, uz) = if d > 0.05 { (ox / d, oz / d) } else { (-c, s) };
        self.carry(i, u.offset(ux * by, uz * by))
    }
    /// Between two moves: whoever is in reach is faced and struck, otherwise he walks on with the horde.
    fn ponder(&mut self, r: &Rules, s: &mut Servant, i: usize) {
        s.rest -= DT;
        s.skill -= DT;
        let d = &r.doom.servants[s.who];
        let u = self.s.units[i];
        if u.goal.is_some() || u.stun.max(u.rise) > self.s.step {
            return;
        }
        let k = s.h.k;
        let (x, z) = (u.pos.0 / k, u.pos.1 / k);
        // In the laboratory he does only what is asked for.
        let asked = self.lab.as_ref().filter(|_| s.by == s.id).map(|l| (l.blows(), l.slot() == Some(0)));
        let (blows, feats) = asked.unwrap_or((true, true));
        let ready = s.skill <= 0. && feats;
        let near = self.prey(r, s.h, x, z, if ready { d.from } else { d.reach });
        let far = |p: &Prey| p.from(x, z).2 - p.r;
        // The one he is at already, while in reach: with a ring of them about him the nearest changes too fast to face.
        let kept = near.iter().find(|p| p.id == s.mark && far(p) < d.reach);
        let Some(p) = kept.or_else(|| near.iter().find(|p| p.kind != Breed::Wall)).or(near.first()).copied() else {
            s.mark = 0;
            return;
        };
        if !blows && !feats {
            return;
        }
        s.mark = p.id;
        self.stand(i);
        let me = &mut self.s.units[i];
        let off = wrap(math::atan2(p.x - x, p.z - z) - me.yaw);
        me.yaw += off.clamp(-TURN * DT, TURN * DT);
        if off.abs() - TURN * DT >= 0.15 || !(ready || s.rest <= 0. && blows) {
            return;
        }
        s.rest = d.wait;
        (s.t, s.was) = (0., 0.);
        s.act = Task::Strike;
        if ready {
            s.act = Task::Feat;
            s.skill = if asked.is_some() { 1. } else { d.skill };
            s.left = u.pos;
            let (ax, az) = self.thick(r, s.h, p.x, p.z);
            s.aim = P(ax * k, az * k)
        }
    }
    /// One step of the move he is in. Nothing breaks it off but his death.
    fn enact(&mut self, r: &Rules, s: &mut Servant, i: usize) {
        self.stand(i);
        let d = &r.doom.servants[s.who];
        let (u, k) = (self.s.units[i], s.h.k);
        let share = |from: f32, to: f32| ((s.t.min(to) - s.was.max(from)) / (to - from)).max(0.);
        match (s.act, s.who) {
            (Task::Emerge, _) => {
                let by = share(steps::FROM, steps::TO) * steps::FAR * k;
                self.carry(i, u.pos.along(u.yaw, by))
            }
            (Task::Feat, GUARD) => {
                let by: f32 = d.feat.hits.iter().map(|h| share(h - moons::QUICK, *h)).sum();
                self.carry(i, u.pos.along(u.yaw, by * moons::RUSH * k))
            }
            (Task::Feat, HEADSMAN) if s.leapt(d, s.t) > 0. && s.leapt(d, s.was) < 1. => {
                let on = s.leapt(d, s.t);
                self.carry(i, s.left.offset((s.aim.0 - s.left.0) * on, (s.aim.1 - s.left.1) * on))
            }
            _ => {}
        }
        if let Some(act) = d.act(s.act) {
            for (n, &at) in act.hits.iter().enumerate() {
                if s.was < at && s.t >= at {
                    self.serve_blow(r, s, i, n)
                }
            }
        }
        if s.t >= d.seconds(s.act) {
            s.act = Task::Rest;
            (s.t, s.was) = (0., 0.)
        }
    }
    fn serve_blow(&mut self, r: &Rules, s: &Servant, i: usize, n: usize) {
        let d = &r.doom.servants[s.who];
        let (u, h) = (self.s.units[i], s.h);
        let (x, z, yaw) = (u.pos.0 / h.k, u.pos.1 / h.k, u.yaw);
        let at = [x, 0., z];
        match (s.act, s.who) {
            (Task::Strike, GUARD) => {
                self.portend(Sign::Lunge, h, at, yaw, d.reach, &[]);
                for p in self.prey(r, h, x, z, d.reach + 1.) {
                    if p.in_strip(x, z, yaw, 0., d.reach, STAB) {
                        self.maul(r, h, &p, None, Blow::damage(d.share));
                    }
                }
            }
            (Task::Strike, WARLOCK) => {
                let Some(p) = self.known(r, h, s.mark) else { return };
                let (sy, cy) = math::sin_cos(yaw);
                self.portend(Sign::Bolt, h, [x + sy * 2., 4.6, z + cy * 2.], yaw, 0.4, &[p.x, p.z]);
                self.owe(h, 0.4, Fate::Bolt, &[s.mark as f32], true)
            }
            (Task::Strike, _) => {
                self.portend(Sign::Mow, h, at, yaw, d.reach, &[]);
                for p in self.fanned(r, h, x, z, yaw, d.reach, MOWS) {
                    self.maul(r, h, &p, None, Blow::damage(d.share));
                }
            }
            (_, GUARD) => {
                self.portend(Sign::Moon, h, at, yaw, moons::RUNS, &[n as f32]);
                self.owe(h, moons::OVER * 0.5, Fate::Moon, &[x, z, yaw, n as f32], true)
            }
            (_, WARLOCK) => {
                let (ax, az) = (s.aim.0 / h.k, s.aim.1 / h.k);
                self.portend(Sign::Starfall, h, [ax, 0., az], yaw, star::R, &[x, star::HIGH, z]);
                self.owe(h, star::FALLS + star::LASTS * 0.5, Fate::Star, &[ax, az, 0.], true);
                self.owe(h, star::BURSTS, Fate::Star, &[ax, az, 1.], true)
            }
            _ => {
                self.portend(Sign::Harvest, h, at, yaw, harvest::R, &[]);
                for p in self.prey(r, h, x, z, harvest::R) {
                    self.maul(r, h, &p, None, Blow { hold: 0.4, ..Blow::damage(harvest::SHARE) });
                }
                self.owe(h, harvest::DRAWS, Fate::Hooks, &[x, z], true);
                self.owe(h, harvest::BURSTS + 0.16, Fate::Hooked, &[x, z], true)
            }
        }
    }
    /// Whoever has that number, if he lives.
    fn known(&self, r: &Rules, h: Hand, id: u32) -> Option<Prey> {
        if let Some(&i) = self.near.index_of(&id) {
            let u = self.s.units.get(i).filter(|u| u.id == id && u.alive())?;
            let kind = if u.hero() { Breed::Hero } else { Breed::Man };
            return Some(Prey { kind, i, id, x: u.pos.0 / h.k, z: u.pos.1 / h.k, r: r.units[u.k].body / h.k });
        }
        let i = self.s.sites.iter().position(|b| b.id == id && b.hp > 0.)?;
        let p = self.s.sites[i].p;
        Some(Prey { kind: Breed::Wall, i, id, x: p.0 / h.k, z: p.1 / h.k, r: 0. })
    }
}
/// What lands after the beat that called for it.
pub fn befall(g: &mut Sim, r: &Rules, d: &Due) {
    let (h, a) = (d.h, &d.a);
    if d.deed == Fate::Bolt {
        if let Some(p) = g.known(r, h, a[0] as u32) {
            g.maul(r, h, &p, None, Blow::damage(r.doom.servants[WARLOCK].share));
        }
        return;
    }
    let (x, z) = (a[0], a[1]);
    let reach = match d.deed {
        Fate::Moon => moons::RUNS + 2.,
        Fate::Star => star::R,
        _ => harvest::R,
    };
    for p in g.prey(r, h, x, z, reach) {
        let (dx, dz, far) = p.from(x, z);
        let (way, blow) = match d.deed {
            Fate::Moon if !p.in_strip(x, z, a[2], 0., moons::RUNS, moons::HALF) => continue,
            Fate::Moon => {
                let shove = if a[3] == 2. { 2. } else { 0.6 };
                (Some((dx, dz)), Blow { shove, ..Blow::damage(moons::SHARE) })
            }
            Fate::Star if a[2] == 0. => (None, Blow { hold: 0.6, ..Blow::damage(star::SHARE) }),
            Fate::Star => (None, Blow { lift: 1.6, ..Blow::damage(star::BURST) }),
            // Hooked and drawn in, nobody past the middle.
            Fate::Hooks => (Some((dx, dz)), Blow { shove: -far.min(2.), ..Blow::default() }),
            _ => (None, Blow { lift: 2., ..Blow::damage(harvest::BURST) }),
        };
        g.maul(r, h, &p, way, blow);
    }
}
