//! Visible calamities, held targets and delayed strikes.
use super::*;
/// What the picture needs of one of them at one step.
#[derive(Clone)]
pub struct Stance {
    pub id: u32,
    pub form: usize,
    pub act: Stunt,
    /// Seconds of its clip, its first pose and how many there are; whether it goes round.
    pub clip: [f32; 3],
    pub loops: bool,
    pub t: f32,
    pub p: P,
    pub prev: P,
    pub yaw: f32,
    pub turn: f32,
    pub k: f32,
    pub count: u32,
    pub raging: f32,
    pub picks: Vec<f32>,
    /// Where it is going for and where its move began.
    pub aim: P,
    pub gate: P,
    pub held: Vec<Held>,
}
/// Somebody one of them has a hold of, `up` metres of the world off the ground.
#[derive(Clone, Copy)]
pub struct Held {
    pub p: P,
    pub up: f32,
    pub big: bool,
}
/// A body that carries the bone emperor's strokes.
#[derive(Clone)]
pub struct Tolled {
    pub p: P,
    pub r: f32,
    pub n: u32,
    pub age: f32,
    pub wall: bool,
}
#[derive(Clone, Default)]
pub struct Stage {
    pub tolled: Vec<Tolled>,
    pub omens: Vec<Omen>,
    pub stances: Vec<Stance>,
    pub coffins: Vec<Coffin>,
    pub servants: Vec<retinue::Attendant>,
}
impl Stage {
    pub fn quiet(&self) -> bool {
        self.omens.is_empty() && self.stances.is_empty() && self.coffins.is_empty() && self.servants.is_empty()
    }
}
impl State {
    /// The matriarch below the ground, or the widow while she is nothing but bats: nobody can strike her.
    pub fn buried(&self, r: &Rules, a: &Lord) -> bool {
        let t = self.seconds(a.start);
        let act = r.war.forms[a.form].clips[a.clip].key;
        a.clip >= war::ULT && (absent(act, t) || birth::within(a.form, act, t))
    }
    /// 0..1: how much of its rage one of them still has.
    pub fn raging(&self, id: u32) -> f32 {
        let m = self.doom.minds.iter().find(|m| m.id == id);
        m.map_or(0., |m| (m.until.saturating_sub(self.step) as f32 * DT).min(1.))
    }
    /// Whatever one of them counts: meals, lit facets, nails.
    pub fn tally(&self, id: u32) -> u32 {
        self.doom.minds.iter().find(|m| m.id == id).map_or(0, |m| m.count)
    }
    /// Those on her threads, or whom time has let go of in her dance.
    fn holds(&self, r: &Rules, act: Stunt, picks: &[f32]) -> Vec<Held> {
        if !matches!(act, Stunt::Puppets | Stunt::Banquet) {
            return vec![];
        }
        let of = |id: &f32| {
            let id = *id as u32;
            if let Some(u) = self.units.iter().find(|u| u.id == id && u.alive()) {
                return Some(Held { p: u.pos, up: u.lift.y(self.step), big: r.units[u.k].body > 1.2 });
            }
            let b = self.sites.iter().find(|b| b.id == id && b.hp > 0.)?;
            Some(Held { p: b.p, up: 0., big: true })
        };
        picks.iter().filter_map(of).take(120).collect()
    }
    pub(in crate::deeds) fn dooms(&self, r: &Rules, out: &mut Stage) {
        let lit = |p: P| self.visible(p);
        out.omens.clear();
        out.omens.extend(self.doom.omens.iter().filter(|o| lit(P(o.p[0] * o.k, o.p[2] * o.k))).cloned());
        out.stances.clear();
        out.coffins.clear();
        out.coffins.extend(self.doom.coffins.iter().filter(|c| lit(c.p)));
        self.attendants(r, &mut out.servants);
        out.tolled.clear();
        for (id, &(n, at)) in &self.doom.tolls {
            let age = self.seconds(at);
            if let Some(u) = self.units.iter().find(|u| u.id == *id && u.alive() && lit(u.pos)) {
                out.tolled.push(Tolled { p: u.pos, r: r.units[u.k].body, n, age, wall: false })
            } else if let Some(b) = self.sites.iter().find(|b| b.id == *id && b.hp > 0. && lit(b.p)) {
                let d = &r.buildings[b.k];
                let wide = math::sqrt((d.width * d.depth) as f32) * 0.5;
                out.tolled.push(Tolled { p: b.p, r: wide, n, age, wall: true })
            }
        }
        for a in self.war.actors.iter().filter(|a| lit(a.last)) {
            let m = self.doom.minds.iter().find(|m| m.id == a.id);
            let f = &r.war.forms[a.form];
            let c = &f.clips[a.clip];
            out.stances.push(Stance {
                id: a.id,
                form: a.form,
                act: c.key,
                clip: [c.seconds, c.start as f32, c.frames as f32],
                loops: a.clip < war::DEATH,
                t: self.seconds(a.start),
                p: a.last,
                prev: a.prev,
                yaw: a.yaw,
                turn: a.old_yaw,
                k: f.scale * self.emergence(r, a),
                count: m.map_or(0, |m| m.count),
                raging: m.map_or(0., |m| m.until.saturating_sub(self.step) as f32 * DT),
                picks: m.map_or(vec![], |m| m.picks.clone()),
                aim: a.target,
                gate: m.map_or(a.last, |m| m.gate),
                held: m.map_or(vec![], |m| self.holds(r, c.key, &m.picks)),
            })
        }
    }
}
