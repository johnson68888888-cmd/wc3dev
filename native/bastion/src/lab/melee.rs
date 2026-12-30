//! Two armies of many kinds. Those who strike by hand stand in front, the others behind them.
use super::*;
use serde_json::{Value, json};

/// Bodies of one side at most.
const MOST: usize = 2000;

impl Exhibit {
    pub fn melee(&self) -> bool {
        self.armies.iter().all(|a| !a.is_empty())
    }
}
impl Sim {
    /// Stages two sides against each other and starts to count.
    pub(super) fn oppose(&mut self, r: &Rules, show: Exhibit, wins: [u32; 2]) {
        let (ours, dummies, sides) = match show.unit.filter(|_| !show.melee()) {
            Some(k) => self.line_up(r, &show, UnitKind::at(k)),
            None => self.deploy(r, &show),
        };
        self.lab = Some(Lab {
            show,
            subject: ours[0],
            dummies,
            from: self.s.step,
            ahead: true,
            score: duel::Tally::round(wins, self.s.step, sides),
            ..Lab::default()
        });
        self.near.rebuild(&self.s.units);
        self.field.rebuild(&self.s, r);
        self.changed = false;
    }
    /// The seat a kind fights for by nature. Whoever takes orders fights for `or`.
    pub(super) fn nature(&self, r: &Rules, k: UnitKind, or: SeatId) -> SeatId {
        if r.units[k].wild.active() && !r.units[k].contract {
            self.s.guards()
        } else if Self::feral(r, k) {
            self.s.raider()
        } else {
            or
        }
    }
    fn deploy(&mut self, r: &Rules, show: &Exhibit) -> (Vec<u32>, Vec<(u32, P)>, [u16; 2]) {
        let me = self.s.acting;
        let rival = SeatId(self.s.mode.seats.len() as u8 - 1);
        // The horde and the wild let each other be. Against one of them the others come as strangers.
        let tame = show.armies[0].iter().all(|a| self.nature(r, UnitKind::at(a.0), me) == me);
        let (ours, here) = self.array(r, show, 0, |g, k| g.nature(r, k, me));
        let (theirs, there) = self.array(r, show, 1, |g, k| if tame { g.nature(r, k, rival) } else { rival });
        self.s.events.rows.clear();
        if show.sturdy {
            for u in &mut self.s.units {
                u.max = u.max.max(100_000.);
                u.hp = u.max
            }
        }
        (ours.into_iter().map(|a| a.0).collect(), theirs, [here, there])
    }
    /// One army in its ranks, and whose seats it fights for.
    fn array(
        &mut self,
        r: &Rules,
        show: &Exhibit,
        side: usize,
        seat_of: impl Fn(&Sim, UnitKind) -> SeatId,
    ) -> (Vec<(u32, P)>, u16) {
        let army = &show.armies[side];
        let mut kinds: Vec<_> = army.iter().map(|a| (UnitKind::at(a.0), a.1)).filter(|a| a.1 > 0).collect();
        // By hand first, then by reach. The greatest bodies stand behind the ranks they would tread down.
        let rank = |k: UnitKind| (r.units[k].body > 1.1, !r.units[k].hand_to_hand(), self.rule_reach(r, k));
        kinds.sort_by(|a, b| rank(a.0).partial_cmp(&rank(b.0)).unwrap());
        let total: f32 = kinds.iter().map(|&(k, n)| n as f32 * math::square(room(r, k))).sum();
        let wide = (math::sqrt(total) * 2.1).max(6.);
        let mut deep = show.gap.unwrap_or(9.).clamp(0., 60.) * 0.5;
        let (mut left, mut seats, mut out) = (MOST, 0, vec![]);
        for (k, n) in kinds {
            let seat = seat_of(self, k);
            seats |= seat.bit();
            let step = room(r, k);
            let file = ((wide / step) as usize).max(1);
            let n = n.min(if war::lord(k) || is_hero(k) { 1 } else { left });
            left -= n;
            for j in 0..n {
                let here = file.min(n - j / file * file);
                let x = ((j % file) as f32 - (here - 1) as f32 * 0.5) * step;
                let z = deep + step * ((j / file) as f32 + 0.5);
                let (z, yaw) = if side == 0 { (-z, 0.) } else { (z, std::f32::consts::PI) };
                let p = HOME.offset(x, z);
                out.push((self.muster_one(r, seat, k, p, yaw, [show.skills, show.level > 0]), p))
            }
            deep += step * n.div_ceil(file) as f32
        }
        (out, seats)
    }
    /// What the panel reads: how many of every kind still stand and what looked wrong.
    pub(super) fn melee_note(&self, r: &Rules, lab: &Lab) -> Value {
        let mut left = [vec![0; r.units.len()], vec![0; r.units.len()]];
        for u in self.s.units.iter().filter(|u| u.alive()) {
            for side in (0..2).filter(|&side| u.seat.in_set(lab.score.sides[side])) {
                left[side][u.k.index()] += 1
            }
        }
        // Whoever was called in the fight has a row too, so that the rows add up to the whole side.
        let stand = |side: usize| {
            let army = &lab.show.armies[side];
            let staged = army.iter().map(|&(k, n)| (k, n.max(left[side][k])));
            let called = (0..left[side].len()).filter(|&k| left[side][k] > 0 && army.iter().all(|a| a.0 != k));
            staged.chain(called.map(|k| (k, left[side][k]))).collect::<Vec<_>>()
        };
        let rows = [stand(0), stand(1)];
        let mut sides = self.sides(lab);
        for side in 0..2 {
            sides[side][1] = json!(rows[side].iter().map(|a| a.1).sum::<usize>())
        }
        let kinds =
            [0, 1].map(|i| rows[i].iter().map(|&(k, n)| json!([UnitKind::at(k), left[i][k], n])).collect::<Vec<_>>());
        json!({"melee":true,"wins":lab.score.wins,"over":lab.score.over>0,
            "sides":sides,"dealt":lab.score.dealt,
            "time":(self.s.step-lab.score.began) as f32*DT,"kinds":kinds,"odd":lab.watch.note()})
    }
}
/// Ground one body gets in the ranks.
fn room(r: &Rules, k: UnitKind) -> f32 {
    (r.units[k].body * 2.4).max(1.)
}
