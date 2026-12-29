//! The model laboratory: one exhibit on open ground that repeats one thing. Movement, blows, casts and falls run through
//! the rules of a real match, so what is seen here is what a match shows. Never part of a saved game.
use crate::{deeds::doom::birth, game::Sim, kinds::*, math, model::*, space::reach::Reach, war};
use serde::Deserialize;
mod duel;
#[cfg(test)]
mod tests;

const HOME: P = P(0., 0.);
/// The ends of the walk ahead of and behind the middle.
const PACE: f32 = 9.;
/// Steps before the first move: enough to stand, too few to wait for.
const REST: u32 = 3;

#[derive(Clone, Copy, Default, PartialEq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Play {
    #[default]
    Idle,
    Walk,
    Attack,
    Cast,
    Hurt,
    Die,
    Build,
    /// Two sides that fight until one is gone.
    Duel,
}
/// What the player asks to see. Kinds are the handles of the loaded catalog.
#[derive(Clone, Copy, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct Exhibit {
    pub unit: Option<usize>,
    pub site: Option<usize>,
    pub play: Play,
    pub slot: usize,
    pub level: usize,
    /// Share of its life a building has left.
    pub life: f32,
    /// Targets fight back and can die.
    pub live: bool,
    pub night: bool,
    /// Whom it faces, in a fight or as a target.
    pub foe: Option<usize>,
    pub foes: usize,
    pub friends: usize,
    /// Open ground between the two bodies.
    pub gap: Option<f32>,
    /// Blows are measured, nobody loses life.
    pub sturdy: bool,
    /// Heroes cast whatever is ready.
    pub skills: bool,
    /// It is shown a single time and then stands. Without it the move comes again and again.
    pub once: bool,
}
pub struct Lab {
    show: Exhibit,
    subject: u32,
    dummies: Vec<(u32, P)>,
    /// Hurt friends of a healer.
    patients: Vec<u32>,
    from: u32,
    /// The one move that was asked for has begun.
    spent: bool,
    ahead: bool,
    score: duel::Tally,
    /// How far the subject's nearest foe was in the last step.
    measured: f32,
}
impl Lab {
    pub fn duel(&self) -> bool {
        self.show.play == Play::Duel
    }
    /// Ordinary blows are part of what was asked for.
    pub fn blows(&self) -> bool {
        matches!(self.show.play, Play::Attack | Play::Duel) && !self.spent
    }
    /// The great move that was asked for.
    pub fn slot(&self) -> Option<usize> {
        (self.show.play == Play::Cast && !self.spent).then_some(self.show.slot)
    }
    /// It has shown what it was asked for.
    pub fn spent(&self) -> bool {
        self.spent
    }
}
/// Whether the move is a blow of the tail.
fn lashes(r: &Rules, show: &Exhibit) -> bool {
    let form = show.unit.and_then(|k| UnitKind::LORDS.iter().position(|l| l.index() == k)).map(|i| &r.war.forms[i]);
    let clip = form.and_then(|f| f.clips.get((show.slot + war::BASIC).checked_sub(1)?));
    show.slot > 1 && clip.is_some_and(|c| c.key == crate::deeds::doom::Stunt::Sweep)
}
impl Sim {
    /// One body alone shows what it can. A duel goes by the rules of the game.
    pub fn staged(&self) -> bool {
        self.lab.as_ref().is_some_and(|l| !l.duel())
    }
    pub fn exhibit(&mut self, r: &Rules, show: Exhibit) -> Result<(), &'static str> {
        if show.unit.is_some_and(|k| k >= r.units.len()) || show.site.is_some_and(|k| k >= r.buildings.len()) {
            return Err("没有这个展品");
        }
        let wins = self.lab.take().filter(|l| l.show == show).map_or([0; 2], |l| l.score.wins);
        let fight = show.play == Play::Duel && show.unit.is_some();
        if fight {
            let foe = show.foe.map_or(UnitKind::WALKER, UnitKind::at);
            self.begin_mode(r, Self::rival_mode(r, foe), 11, 1., false)
        } else {
            self.start(r, 11, 1., false)
        }
        self.s.trial = true;
        self.s.units.clear();
        self.s.camps.clear();
        self.s.events.rows.clear();
        for w in &mut self.s.waves {
            w.next = 90_000_000
        }
        for a in &mut self.s.trees {
            if a.p.dist2(HOME) < 60. * 60. {
                a.stock = 0
            }
        }
        // The keep only has to exist. It stands out of sight.
        for b in &mut self.s.sites {
            b.p = P(-70., -70.)
        }
        let me = self.s.acting;
        let mut subject = 0;
        if fight {
            let (ours, dummies, sides) = self.line_up(r, &show, UnitKind::at(show.unit.unwrap()));
            let score = duel::Tally::round(wins, self.s.step, sides);
            self.lab = Some(Lab {
                show,
                subject: ours[0],
                dummies,
                patients: vec![],
                from: self.s.step,
                spent: false,
                ahead: true,
                score,
                measured: 0.,
            });
            self.near.rebuild(&self.s.units);
            self.field.rebuild(&self.s, r);
            self.changed = false;
            return Ok(());
        }
        if let Some(k) = show.unit.map(UnitKind::at) {
            self.s.spawn(r, me, k, HOME, false);
            let u = self.s.units.last_mut().unwrap();
            u.yaw = 0.;
            subject = u.id;
            if is_hero(k) {
                self.hero_spawned(r, k);
                self.groom(r, k, show.level > 0 || show.play == Play::Cast && show.slot > 4);
                self.s.events.rows.clear();
            }
            if war::lord(k) {
                self.s.war.mode = 2;
                let form = UnitKind::LORDS.iter().position(|l| *l == k).unwrap();
                let u = self.s.units.last().unwrap();
                self.s.war.actors.push(war::Lord {
                    seat: me,
                    id: u.id,
                    form,
                    hp: u.hp,
                    max: u.max,
                    ..Default::default()
                });
                if show.play == Play::Cast && self.birth_of(r, &show).is_some() {
                    self.raise_lair(r, form)
                }
            }
        }
        if let Some(k) = show.site.map(Building::at) {
            for (i, top) in [2, 1, 2, 2, 2, 1, 1].into_iter().enumerate() {
                self.s.seats[me].tech.levels[12 + i] = top.min(show.level as u32);
            }
            self.s.seats[me].tech.refresh(r);
            let d = &r.buildings[k];
            let row = if matches!(k, Building::WOOD | Building::STONE) { 5 } else { 1 };
            for i in 0..row {
                let id = self.s.next();
                let full = self.s.seats[me].tech.max_hp(r, k);
                let p = P((d.width % 2) as f32 * 0.5 + i as f32 - (row / 2) as f32, (d.depth % 2) as f32 * 0.5);
                let time = ticks(6.);
                let building = show.play == Play::Build;
                self.s.sites.push(Site {
                    seat: me,
                    id,
                    k,
                    p,
                    hp: full * if show.life > 0. { show.life.min(1.) } else { 1. },
                    left: if building { time } else { 0 },
                    duration: if building { time } else { 0 },
                    ..Site::default()
                });
                subject = id;
            }
        }
        if let Some(k) = show.site.filter(|_| show.play != Play::Build) {
            self.company(r, k)
        }
        if show.unit == Some(GHOUL.index()) {
            // What it is worth comes from the knight who raised it.
            self.s.seats[self.s.acting].hero = Some(UnitKind::FROST_KNIGHT);
            self.groom(r, UnitKind::FROST_KNIGHT, false)
        }
        self.lab = Some(Lab {
            show,
            subject,
            dummies: vec![],
            patients: vec![],
            from: self.s.step,
            spent: false,
            ahead: true,
            score: duel::Tally::default(),
            measured: 0.,
        });
        self.muster(r);
        self.near.rebuild(&self.s.units);
        self.field.rebuild(&self.s, r);
        self.changed = false;
        Ok(())
    }
    /// A hero of the last level with every skill learned, his weapon awake on the second level of the exhibit.
    fn groom(&mut self, r: &Rules, k: UnitKind, top: bool) {
        let h = &mut self.s.seats[self.s.acting].leader;
        h.level = 10;
        h.xp = *r.champion.xp_to.last().unwrap();
        h.toggles = [false; 5];
        for j in 0..5 {
            h.skills[j] = r.champion.spells[k.hero_slot() * 5 + j].learn_at.len().max(1) as _
        }
        let kit = &mut self.s.seats[self.s.acting].kit;
        kit.slots[0] = None;
        if top {
            let base = r.stores.kinds[k.hero_slot()].weapon.unwrap_or(0);
            kit.slots[0] = Some(kit.workshop.roll_item(r, k.hero_slot(), base, 3, r.stores.loot.lv_max));
            kit.level[0] = r.stores.upgrade.max;
        }
        self.recalculate(r, true);
    }
    /// The form whose birth was asked for.
    fn birth_of(&self, r: &Rules, show: &Exhibit) -> Option<usize> {
        let k = show.unit.map(UnitKind::at)?;
        let form = UnitKind::LORDS.iter().position(|l| *l == k)?;
        let clip = (show.slot + war::BASIC).checked_sub(1)?;
        (show.slot > 1 && birth::clip(r, form) == Some(clip)).then_some(form)
    }
    /// Whether the exhibit is to be born now.
    pub fn births(&self, r: &Rules) -> bool {
        self.lab.as_ref().is_some_and(|l| l.slot().is_some() && self.birth_of(r, &l.show).is_some())
    }
    /// The lair it comes out of stands behind it.
    fn raise_lair(&mut self, r: &Rules, form: usize) {
        let (stands, _) = birth::ground(r, form, HOME, 0.);
        let p = P(HOME.0 - stands.0, HOME.1 - stands.1);
        let k = r.unsealed.seal.sites[form].site;
        let id = self.s.next();
        self.s.sites.push(Site { seat: self.s.acting, id, k, p, hp: r.buildings[k].hp, ..Site::default() });
        self.s.seal.lairs = vec![Default::default(); r.unsealed.seal.sites.len()];
        self.s.seal.lairs[form].p = p
    }
    /// How far off the targets stand.
    fn stand_off(&self, r: &Rules, show: &Exhibit) -> f32 {
        if let Some(k) = show.unit.map(UnitKind::at) {
            let d = &r.units[k];
            if war::lord(k) {
                let form = &r.war.forms[UnitKind::LORDS.iter().position(|l| *l == k).unwrap()];
                // What strikes round itself needs them close by.
                let slot = show.slot;
                let round = slot > 1
                    && form.clips.get(slot + crate::war::BASIC - 1).is_some_and(|c| {
                        matches!(c.key, crate::deeds::doom::Stunt::Overload | crate::deeds::doom::Stunt::Swap)
                    });
                // Her jaws are short.
                let jaws = slot == 0 && form.clips.iter().any(|c| c.key == crate::deeds::doom::Stunt::Bite);
                if show.play == Play::Cast && (jaws || lashes(r, show)) {
                    return 6. * form.scale;
                }
                return if show.play == Play::Cast && !round {
                    (9.5 * form.scale).max(form.reach + 4.)
                } else {
                    form.reach * 0.8
                };
            }
            if let Some(m) = r.sky.machine(k).filter(|m| show.play != Play::Cast && m.reach < 5.) {
                return m.body + m.reach * 0.7;
            }
            if let Some(m) = r.arcane.mage(k) {
                let slot = if show.play == Play::Cast { show.slot + 1 } else { 0 };
                let far = m.moves.get(slot).map_or(8., |w| w.cast);
                return m.body + if far < 5. { far * 0.7 } else { (far * 0.7).min(11.) };
            }
            if let Some(m) = r.legion.kin(k) {
                let slot = if show.play == Play::Cast { show.slot + 1 } else { 0 };
                let w = &m.moves[slot.min(m.moves.len() - 1)];
                let far = w.range.unwrap_or(m.range);
                return if far < 4.6 { far * 0.8 } else { (far * 0.72).max(w.near + 0.8) };
            }
            if let Some((_, s)) = r.doom.servitor(k) {
                let k = r.war.forms[war::VIGIL].scale;
                return k * if show.play == Play::Cast { s.from * 0.7 } else { s.reach * 0.7 };
            }
            if let Some(f) = r.tide.fighter(k).filter(|f| show.play != Play::Cast && f.blow.range < 4.) {
                return f.blow.range * 0.85;
            }
            if d.wild.active() {
                // The stag's thorns bloom round himself.
                let round = d.wild == crate::wild::Aspect::Stag && show.slot == 1;
                return match show.play {
                    Play::Cast if round => 5.,
                    Play::Cast => 9.,
                    _ => d.body + 1.3,
                };
            }
            return if is_hero(k) && show.play == Play::Cast {
                4.5
            } else if d.range > 3. {
                (d.range * 0.72).max(d.min + 1.)
            } else {
                d.range * 0.8 + d.body
            };
        }
        show.site.map_or(8., |k| {
            if self.mech(r, k) == Some(crate::deeds::sky::Mech::P05) {
                return 3.6;
            }
            let d = &r.buildings[Building::at(k)];
            (d.range * 0.7).clamp(8., 16.)
        })
    }
    /// Too near or too far for the move that was asked for, it would never come.
    fn within(&self, r: &Rules, show: &Exhibit, off: f32, foe: UnitKind) -> f32 {
        let Some(k) = show.unit.map(UnitKind::at) else { return off };
        let (d, body) = (&r.units[k], r.units[foe].body);
        let slot = if show.play == Play::Cast { show.slot + 1 } else { 0 };
        if let Some(m) = r.legion.kin(k) {
            let w = &m.moves[slot.min(m.moves.len() - 1)];
            let wide = (body - crate::deeds::horde::PLAIN).max(0.);
            return off.min(w.range.unwrap_or(m.range) + wide - 0.05).max(w.near + wide + 0.15);
        }
        if let Some(m) = r.arcane.mage(k) {
            return m.moves.get(slot).map_or(off, |w| off.min(m.body + w.cast + body - 0.1));
        }
        if let Some(w) = r.tide.fighter(k).filter(|_| show.play == Play::Cast).and_then(|f| f.skills.get(show.slot)) {
            return off.min(w.range - 0.1);
        }
        if show.play != Play::Attack {
            return off;
        }
        let far = Reach::of(d, d.range).body(r, foe) + self.rule_reach(r, k) - 0.05;
        let off = if war::lord(k) { off } else { off.min(far) };
        if d.min > 0. { off.max(d.min + body + 0.3) } else { off }
    }
    fn spring(&self, r: &Rules, k: usize) -> bool {
        r.arcane.tower(Building::at(k)).is_some_and(|t| t.id == crate::deeds::arcane::Tower::Spring)
    }
    fn mech(&self, r: &Rules, k: usize) -> Option<crate::deeds::sky::Mech> {
        r.sky.yard.work(Building::at(k)).map(|w| w.id)
    }
    /// What it does shows only on others: a spring joins a tower of frost and one of lightning, a pylon needs a second,
    /// an overloader towers to drive, a shield something to cover.
    fn company(&mut self, r: &Rules, show: usize) {
        use crate::deeds::{arcane::Tower, sky::Mech};
        let forge = |id, x, z| (r.sky.yard.plan(id).site, P(x, z));
        let all = match self.mech(r, show) {
            Some(Mech::P05) => vec![forge(Mech::P05, 9., 0.5)],
            Some(Mech::P04) => vec![forge(Mech::T01, -8.5, 0.5), forge(Mech::T05, 8.5, 0.5)],
            Some(Mech::P06) => vec![forge(Mech::T01, -5.5, 2.5), forge(Mech::T02, 5.5, 2.5)],
            Some(_) => vec![],
            None if self.spring(r, show) => {
                [(Tower::Rime, P(-9., 0.)), (Tower::Storm, P(9.5, 0.5))].map(|(t, p)| (r.arcane.plan(t).site, p)).into()
            }
            None => vec![],
        };
        for (k, p) in all {
            let (seat, id, hp) = (self.s.acting, self.s.next(), r.buildings[k].hp);
            self.s.sites.push(Site { seat, id, k, p, hp, ..Site::default() })
        }
    }
    fn muster(&mut self, r: &Rules) {
        let Some(mut lab) = self.lab.take() else { return };
        let old: Vec<u32> = lab.dummies.iter().map(|d| d.0).collect();
        self.s.units.retain(|u| !old.contains(&u.id) && !lab.patients.contains(&u.id));
        lab.dummies.clear();
        lab.patients.clear();
        let show = lab.show;
        use crate::deeds::sky::Mech;
        let mech = show.site.filter(|_| show.play != Play::Build).and_then(|k| self.mech(r, k));
        let needs = matches!(mech, Some(Mech::P04 | Mech::P05 | Mech::P06));
        let armed = show.site.is_some_and(|k| r.buildings[Building::at(k)].damage > 0. || self.spring(r, k) || needs)
            && show.play != Play::Build;
        let kin = show.unit.and_then(|k| r.legion.kin(UnitKind::at(k)));
        let chore = kin.and_then(|k| k.moves.get(show.slot + 1)).is_some_and(|d| d.chore);
        let calm = show.play == Play::Cast && (chore || self.birth_of(r, &show).is_some());
        if matches!(show.play, Play::Attack | Play::Cast) && !calm || armed {
            let off = self.stand_off(r, &show);
            let chosen = show.foe.map(UnitKind::at);
            let n = match show.foes {
                0 if show.play == Play::Cast || armed => 14,
                0 => 3,
                n => n.min(60),
            };
            // A chosen distance counts from body to body.
            let size = |k: UnitKind| r.units[k].body;
            let off = show
                .gap
                .zip(show.unit)
                .map_or(off, |(g, k)| g + size(UnitKind::at(k)) + size(chosen.unwrap_or(UnitKind::WALKER)));
            let off = self.within(r, &show, off, chosen.unwrap_or(UnitKind::WALKER));
            for j in 0..n {
                let row = j / 5;
                let side = ((j % 5) as f32 + 1.) / 2.;
                let x = math::floor(side) * if j % 2 == 0 { 1. } else { -1. } * 1.25;
                let p = HOME.offset(x + row as f32 * 0.3, off + row as f32 * 1.35);
                let wide = chosen.map_or(1., |k| (size(k) * 1.9).max(1.));
                let mut p = HOME.offset((p.0 - HOME.0) * wide, off + row as f32 * 1.35 * wide);
                // A tail finds only those behind it.
                if row > 0 && show.play == Play::Cast && lashes(r, &show) {
                    p = HOME.offset(p.0 - HOME.0, -off - (row - 1) as f32 * 1.35)
                }
                let k = chosen.unwrap_or(if j == 5 { UnitKind::FATTY } else { UnitKind::WALKERS[j % 2] });
                self.s.spawn(r, self.s.raider(), k, p, false);
                let u = self.s.units.last_mut().unwrap();
                u.yaw = std::f32::consts::PI;
                lab.dummies.push((u.id, p));
            }
        }
        let heals = |f: &crate::deeds::Fighter| f.skills.iter().any(|d| d.key == crate::deeds::Move::Mend);
        let healer = show.unit.and_then(|k| r.tide.fighter(UnitKind::at(k))).is_some_and(heals)
            || show
                .unit
                .and_then(|k| r.sky.machine(UnitKind::at(k)))
                .is_some_and(|m| m.role == crate::deeds::sky::Role::Healer);
        let mage = show.unit.and_then(|k| r.arcane.mage(UnitKind::at(k))).map(|m| m.id);
        let far = mage == Some(crate::deeds::arcane::Id::Weaver);
        let healer = healer || far || mage == Some(crate::deeds::arcane::Id::Dawn);
        if healer && (show.play == Play::Cast || mage.is_some() && !far && show.play == Play::Attack) {
            for (x, z) in [(-3., 4.), (2., 6.), (5., 2.), (-6., 1.), (0., 9.)] {
                self.s.spawn(
                    r,
                    self.s.acting,
                    UnitKind::WALKER,
                    HOME.offset(x * if far { 2.4 } else { 1. }, z * if far { 2.4 } else { 1. }),
                    false,
                );
                lab.patients.push(self.s.units.last().unwrap().id)
            }
        }
        if mech == Some(Mech::P03) {
            for (role, x) in [(crate::deeds::sky::Role::Guard, -3.), (crate::deeds::sky::Role::Scorpion, 3.)] {
                let k = r.sky.form(role).map_or(UnitKind::WALKER, |m| m.unit);
                self.s.spawn(r, self.s.acting, k, HOME.offset(x, 7.), false);
                lab.patients.push(self.s.units.last().unwrap().id)
            }
        }
        lab.from = self.s.step;
        self.lab = Some(lab);
    }
    /// Whether the exhibit is in the middle of a blow or a cast, whoever leads it.
    fn at_it(&self, id: u32) -> bool {
        let s = &self.s;
        // An ordinary blow is not the move that was asked for. The witch strikes nobody, she swings to call the dead.
        let cast = self.lab.as_ref().is_some_and(|l| l.show.play == Play::Cast);
        let struck = |u: &Body| u.windup > 0 || u.swing > 0 && u.swing + 2 >= s.step;
        s.units.iter().any(|u| u.id == id && (!cast || s.band.summons(id)) && struck(u))
            || s.war.actors.iter().any(|a| a.id == id && a.clip >= war::ULT)
            || s.house.performers.iter().any(|m| m.id == id && m.act.is_some())
            || s.realm.mages.iter().any(|m| m.id == id && m.act.is_some())
            || s.war_of_forge.engines.iter().any(|e| e.id == id && e.act.is_some())
            || s.band.raiders.iter().any(|m| m.id == id && m.act.is_some())
            || s.doom.at_it(id)
            || s.wilderness.iter().any(|a| a.id == id && a.at_it())
    }
    /// Before every step: hold the targets in place, turn the walker round and give the word for the next cast.
    pub fn rehearse(&mut self, r: &Rules) {
        let Some(mut lab) = self.lab.take() else { return };
        self.s.end = 0;
        for w in &mut self.s.waves {
            w.next = if lab.show.night { self.s.step + 2 } else { 90_000_000 }
        }
        let t = self.s.step;
        let age = t - lab.from;
        let show = lab.show;
        if lab.duel() {
            let done = self.spar(r, &mut lab);
            self.lab = Some(lab);
            if done && !show.once {
                let _ = self.exhibit(r, show);
            }
            return;
        }
        lab.spent |= show.once && self.at_it(lab.subject);
        let me = self.s.acting;
        let mut standing = false;
        // Whoever the father is about to send back walks off first, or nobody would see him sent.
        let astray = self.s.band.astray(lab.subject);
        for (id, p) in &lab.dummies {
            let Some(u) = self.s.units.iter_mut().find(|u| u.id == *id) else { continue };
            standing |= u.alive();
            if let Some(far) = astray.filter(|_| !show.live && u.alive()) {
                let yaw = p.0 * 1.7 + p.1 * 2.9;
                (u.hp, u.stun, u.windup, u.yaw) = (u.max, 0, 0, yaw);
                (u.prev, u.pos) = (u.pos, p.along(yaw, far));
                continue;
            }
            if !show.live && u.alive() {
                u.stun = u.stun.max(t + 3);
                u.hp = u.max;
                if show.play == Play::Attack {
                    u.pos = *p;
                    u.prev = *p;
                }
            }
        }
        for u in self.s.units.iter_mut().filter(|u| lab.patients.contains(&u.id)) {
            u.stun = u.stun.max(t + 3);
            if age.is_multiple_of(ticks(3.4)) {
                u.hp = u.max * 0.3
            }
        }
        let gone = !lab.dummies.is_empty() && !standing && !lab.spent;
        if show.site.is_some() && age % 9 == 4 {
            self.try_dome(r, lab.subject);
            self.try_shield(r, lab.subject)
        }
        let found = self.s.units.iter().position(|u| u.id == lab.subject && u.alive());
        let Some(i) = found else {
            let built = show.site.is_some() && self.s.sites.iter().any(|b| b.id == lab.subject);
            let done = if built {
                show.play == Play::Build && age > ticks(9.)
            } else {
                age > ticks(if show.unit.is_some_and(|k| war::lord(UnitKind::at(k))) { 9. } else { 5. })
            };
            self.lab = Some(lab);
            // Shown once, the fallen stays where it fell.
            if show.once {
                return;
            }
            if done {
                let _ = self.exhibit(r, show);
            } else if gone {
                self.muster(r)
            }
            return;
        };
        // One that has woken as another form is shown so until it rests. Then the round begins again.
        let woken = self.s.war.actors.iter().any(|a| a.id == lab.subject && a.clip == war::IDLE);
        if woken && !show.once && show.unit.is_some_and(|k| UnitKind::at(k) != self.s.units[i].k) {
            self.lab = Some(lab);
            let _ = self.exhibit(r, show);
            return self.rehearse(r);
        }
        if r.doom.servitor(self.s.units[i].k).is_some() {
            // Its first step comes before anybody attends to it (deeds/doom/retinue.rs).
            self.s.units[i].cool = t + 3
        }
        let hero = self.s.units[i].hero();
        let lord = self.s.war.actors.iter().position(|a| a.id == lab.subject && a.clip != war::DEATH);
        let every = if lord.is_some() || show.once { 20 } else { ticks(3.4) };
        let due = !lab.spent && age >= REST && (age - REST).is_multiple_of(every);
        let mark = lab.dummies.first().map(|d| d.1);
        if show.play != Play::Die {
            let u = &mut self.s.units[i];
            u.hp = u.max;
        }
        match show.play {
            Play::Walk => {
                let p = self.s.units[i].pos;
                if lab.ahead && p.1 > HOME.1 + PACE - 1. {
                    lab.ahead = false
                } else if !lab.ahead && p.1 < HOME.1 - PACE + 1. {
                    lab.ahead = true
                }
                let to = HOME.offset(0., if lab.ahead { PACE } else { -PACE });
                if lord.is_none() {
                    self.s.units[i].goal = Some(to);
                    self.s.units[i].tolerance = 0.4;
                }
            }
            Play::Hurt if age.is_multiple_of(24) && age > 0 && !lab.spent => {
                let blow = self.s.units[i].max * 0.1;
                self.s.units[i].damage(t, blow, &mut self.s.events);
                lab.spent = show.once
            }
            Play::Die if age == REST => {
                let blow = self.s.units[i].hp * 2.;
                // Nothing wakes here, so a first form falls like any other body.
                self.s.units[i].condition.second = false;
                self.s.units[i].damage(t, blow, &mut self.s.events);
                lab.from = t;
            }
            Play::Cast if hero && due => {
                let owner = &mut self.s.seats[me].leader;
                owner.cooldown = [0; 5];
                owner.mana = owner.mana.max(9999.);
                if show.slot > 4 {
                    self.vow();
                    lab.spent = show.once
                } else {
                    lab.spent = self.cast(r, show.slot, mark).is_ok() && show.once
                }
            }
            _ => {}
        }
        let u = &mut self.s.units[i];
        if show.play == Play::Cast || hero && show.play != Play::Attack || lab.spent && u.windup == 0 {
            u.cool = t + 5;
            u.victim = 0
        } else if show.play == Play::Attack && r.units[u.k].scales_with_waves {
            // The dead have no reach of their own. They claw at whomever they hunt.
            u.victim = lab.dummies.first().map_or(0, |d| d.0)
        }
        if let Some(j) = lord {
            let mut a = self.s.war.actors[j];
            a.next = u32::MAX;
            a.look = t + 40;
            let still = a.clip < war::ULT;
            a.mark = lab.dummies.first().map_or(0, |d| d.0);
            if still {
                a.target = mark.unwrap_or(HOME.offset(0., if lab.ahead { 60. } else { -60. }))
            }
            match show.play {
                Play::Walk => a.ready = 0,
                Play::Cast if show.slot == 1 && still && due => self.unleash(r, &mut a, war::ULT, 1),
                Play::Cast if show.slot > 1 && still && due => {
                    let clip = war::BASIC + show.slot - 1;
                    if clip < r.war.forms[a.form].clips.len() {
                        self.begin_doom(r, &mut a, clip)
                    }
                }
                Play::Cast | Play::Attack if show.slot == 0 && still && due => self.unleash(r, &mut a, war::BASIC, 1),
                _ if still => a.ready = t + 9,
                _ => {}
            }
            self.s.war.actors[j] = a;
        }
        let slot = lab.slot();
        self.assemble(r);
        for m in &mut self.s.house.performers {
            let deeds = self.s.units.iter().find(|u| u.id == m.id).and_then(|u| r.tide.fighter(u.k));
            if let Some(f) = deeds {
                m.rehearse(f, slot)
            }
        }
        for a in &mut self.s.wilderness {
            a.rehearse(t, slot)
        }
        let rested = self.s.band.rested(lab.subject, t) || self.s.doom.rested(lab.subject);
        let gone = gone || show.play == Play::Cast && rested && !show.once;
        let k = self.s.units[i].k;
        if gone && (r.legion.kin(k).is_some() || r.doom.servitor(k).is_some()) {
            let u = &mut self.s.units[i];
            (u.pos, u.prev, u.yaw) = (HOME, HOME, 0.)
        }
        // A charge or a leap ends elsewhere. The next round begins in the middle again.
        let calm = !hero || !self.s.seats[me].leader.busy() && self.s.seats[me].leader.storm <= t;
        let p = self.s.units[i].pos;
        if show.play == Play::Cast
            && !show.once
            && calm
            && age > REST
            && (age + 8) % ticks(3.4) == REST
            && p.dist2(HOME) > 1.
        {
            let casting = self.s.units[i].condition.casting > t;
            let busy = self.s.war.actors.iter().any(|a| a.clip >= war::ULT);
            if !casting && !busy {
                let u = &mut self.s.units[i];
                (u.pos, u.prev, u.yaw) = (HOME, HOME, 0.);
                if hero {
                    self.s.seats[me].leader.p = HOME
                }
            }
        }
        self.lab = Some(lab);
        if gone {
            self.muster(r)
        }
    }
}
