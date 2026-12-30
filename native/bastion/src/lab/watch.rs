//! Looks over a big fight for bodies that do what nobody would do: stand about, tread on the spot, spin, jump or lie in
//! one another. The panel counts them, so whoever watches knows where to look.
use super::{ground::Ground, *};
use crate::deeds::place;
use serde_json::{Value, json};

/// Seconds one body is watched before it is judged.
const SPAN: f32 = 3.;
/// Oddities remembered with their place.
const KEPT: usize = 60;
const NAMES: [&str; 8] = ["发呆", "原地打转", "转圈", "瞬移", "重叠", "跑远", "出手滑步", "隔空挥砍"];
const IDLE: usize = 0;
const TREAD: usize = 1;
const SPIN: usize = 2;
const JUMP: usize = 3;
const LAP: usize = 4;
const AWAY: usize = 5;
const SLIDE: usize = 6;
const MISS: usize = 7;

#[derive(Clone, Copy)]
struct Habit {
    from: u32,
    at: P,
    yaw: f32,
    path: f32,
    turn: f32,
    busy: bool,
    /// Metres walked with the arm raised.
    slid: f32,
    lapped: bool,
}
struct Oddity {
    what: usize,
    step: u32,
    k: UnitKind,
    p: P,
    far: f32,
}
#[derive(Default)]
pub(super) struct Watch {
    /// What is known of everybody, row by row as the list had them in the last step.
    habits: Vec<(u32, Option<Habit>)>,
    before: Vec<(u32, Option<Habit>)>,
    /// Those in the middle of a move of their own, in order.
    performing: Vec<u32>,
    counts: [u32; NAMES.len()],
    seen: Vec<Oddity>,
    standing: usize,
}
impl Watch {
    fn known(&self, i: usize, id: u32) -> Option<Habit> {
        let at = if self.before.get(i).is_some_and(|h| h.0 == id) { i } else { place(&self.before, id, |h| h.0)? };
        self.before[at].1
    }
    fn tell(&mut self, what: usize, step: u32, u: &Body, far: f32) {
        self.counts[what] += 1;
        if self.seen.len() < KEPT {
            self.seen.push(Oddity { what, step, k: u.k, p: u.pos, far })
        }
    }
    pub(super) fn note(&self) -> Value {
        let rows = self.seen.iter().rev().take(6);
        json!({"counts":NAMES.iter().zip(self.counts).map(|(n,c)|json!([n,c])).collect::<Vec<_>>(),
            "last":rows.map(|o|json!([NAMES[o.what],o.k,o.p,o.step as f32*DT,o.far])).collect::<Vec<_>>()})
    }
    #[cfg(test)]
    pub(super) fn counts(&self) -> [u32; NAMES.len()] {
        self.counts
    }
    /// Every oddity in words, for the check that runs without a picture.
    #[cfg(test)]
    pub(super) fn report(&self, r: &Rules) -> String {
        let mut by = std::collections::BTreeMap::<(usize, String), (u32, String)>::new();
        for o in &self.seen {
            let first = format!("{:.0} s at {:.0},{:.0} foe {:.1}", o.step as f32 * DT, o.p.0, o.p.1, o.far);
            by.entry((o.what, r.keys.using(|| serde_json::to_string(&o.k).unwrap()))).or_insert((0, first)).0 += 1
        }
        let mut out = format!("{:?}", NAMES.iter().zip(self.counts).collect::<Vec<_>>());
        for ((what, name), (n, first)) in by {
            out += &format!("\n   {} {name} x{n}: {first}", NAMES[what])
        }
        out
    }
}
impl Sim {
    /// Once a step, after everybody has moved.
    pub(super) fn oversee(&self, r: &Rules, ground: &Ground, w: &mut Watch) {
        let t = self.s.step;
        let units = &self.s.units;
        // Whoever has just killed his man strikes where nobody stands any more.
        let standing = units.iter().filter(|u| u.alive()).count();
        let fell = standing < std::mem::replace(&mut w.standing, standing);
        w.performing.clear();
        w.performing.extend(self.performing());
        w.performing.sort_unstable();
        std::mem::swap(&mut w.habits, &mut w.before);
        w.habits.clear();
        for (i, u) in units.iter().enumerate() {
            // Whoever has moved up in the list is watched from the start again.
            let known = self.near.index_of(&u.id).filter(|&&at| at == i).and_then(|_| w.known(i, u.id));
            if !u.alive() || war::lord(u.k) {
                w.habits.push((u.id, known));
                continue;
            }
            let fresh =
                Habit { from: t, at: u.pos, yaw: u.yaw, path: 0., turn: 0., busy: false, slid: 0., lapped: false };
            let mut h = known.unwrap_or(fresh);
            self.habit(r, w, u, &mut h);
            if !fell && u.swing > 0 && u.swing == t && r.units[u.k].hand_to_hand() {
                let foe = ground.nearest(u.pos, self.s.teams.foes(u.seat));
                let far = foe.map_or(0., |(d2, v)| math::sqrt(d2) - v.body);
                if far > self.rule_reach(r, u.k) + 1. {
                    w.tell(MISS, t, u, far)
                }
            }
            if t - h.from >= ticks(SPAN) {
                let lap = self.overlap(r, i);
                self.judge(r, ground, w, u, h, lap);
                h = Habit { lapped: lap > 0., yaw: h.yaw, ..fresh }
            }
            w.habits.push((u.id, Some(h)));
        }
    }
    /// Adds this step to what is known of a body.
    fn habit(&self, r: &Rules, w: &mut Watch, u: &Body, h: &mut Habit) {
        let t = self.s.step;
        let step = math::sqrt(u.pos.dist2(u.prev));
        // The picture turns a body half of the way in every step, so only what is left of a jerk is seen.
        let half = std::f32::consts::PI;
        let turn = (math::rem_euclid(u.yaw - h.yaw + half, half * 2.) - half) * 0.5;
        h.path += step;
        h.turn += turn.abs();
        h.yaw += turn;
        let held = u.stun > t || u.rise > t || u.condition.casting > t;
        let at_it = self.strikes(u) || w.performing.binary_search(&u.id).is_ok();
        if u.windup > 0 && u.hit + 10 < t && !at_it {
            h.slid += step
        }
        h.busy |= held || u.windup > 0 || u.swing + 2 > t || at_it;
        // A leap, a charge or a blow that throws him is a deed. Walking is not that fast.
        if step > (r.units[u.k].speed * DT * 6.).max(1.5) && !h.busy && u.hit + 10 < t {
            w.tell(JUMP, t, u, step)
        }
    }
    /// How deep this body stands in one before it in the list, as a share of both.
    fn overlap(&self, r: &Rules, i: usize) -> f32 {
        let units = &self.s.units;
        let (u, mut lap) = (&units[i], 0.);
        let body = r.units[u.k].body;
        self.near.visit(u.pos, body + r.widest, |j| {
            // The dead have left the ranks since these were counted.
            let Some(v) = units.get(j) else { return true };
            let both = body + r.units[v.k].body;
            let off = math::sqrt(v.pos.dist2(u.pos));
            if j < i && v.alive() && off < both * 0.4 {
                lap = 1. - off / both
            }
            lap == 0.
        });
        lap
    }
    /// What a body did in the last seconds.
    fn judge(&self, r: &Rules, ground: &Ground, w: &mut Watch, u: &Body, h: Habit, lap: f32) {
        let t = self.s.step;
        let far = math::sqrt(u.pos.dist2(HOME));
        for (what, odd, much) in [
            (AWAY, far > 110., far),
            (SPIN, h.turn > std::f32::consts::TAU * 2., h.turn),
            (LAP, lap > 0. && h.lapped, lap),
            (SLIDE, h.slid > 0.8, h.slid),
        ] {
            if odd {
                w.tell(what, t, u, much)
            }
        }
        if h.busy || u.hold || math::sqrt(u.pos.dist2(h.at)) > 0.6 {
            return;
        }
        let Some((d2, foe)) = ground.nearest(u.pos, self.s.teams.foes(u.seat)) else { return };
        let far = math::sqrt(d2);
        if h.path > 1.8 {
            w.tell(TREAD, t, u, far)
        } else if !ground.taken(u.pos.along(u.pos.aim(foe.p), r.units[u.k].body + 0.7), u.id, 0.7) {
            // Whoever finds somebody in his way to the foe waits for his turn.
            w.tell(IDLE, t, u, far)
        }
    }
}
