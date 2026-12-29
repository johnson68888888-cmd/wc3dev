//! Who goes for whom in a fight of the laboratory.
use super::*;

impl Sim {
    /// Those who take orders are sent on to the nearest foe. The horde is told whom to hunt.
    pub(super) fn send_on(&mut self, r: &Rules, lab: &mut Lab) {
        let t = self.s.step;
        let melee = lab.show.melee();
        let places: Vec<(P, u16, u32, f32)> =
            self.s.units.iter().filter(|u| u.alive()).map(|u| (u.pos, u.seat.bit(), u.id, r.units[u.k].body)).collect();
        lab.measured = 0.;
        for i in 0..self.s.units.len() {
            let u = self.s.units[i];
            // In a crowd everybody looks round five times a second, not in every step.
            let turn = (t + u.id).is_multiple_of(4);
            if !u.alive() || u.hold || melee && !turn && u.id != lab.subject {
                continue;
            }
            let against = self.s.teams.foes(u.seat);
            let near = places
                .iter()
                .filter(|q| q.1 & against != 0)
                .map(|q| (q.0.dist2(u.pos), q))
                .min_by(|a, b| a.0.total_cmp(&b.0));
            let Some((d2, &(p, _, id, body))) = near else { continue };
            if u.id == lab.subject {
                lab.measured = math::sqrt(d2)
            }
            if !war::lord(u.k) && turn {
                self.point_at(r, i, (p, id, body), d2)
            }
        }
    }
    /// Sends one body on to the foe `id` at `p`, whose square distance is `d2`.
    fn point_at(&mut self, r: &Rules, i: usize, (p, id, body): (P, u32, f32), d2: f32) {
        let u = self.s.units[i];
        let guided = self.s.teams.guided(u.seat);
        let hand = r.units[u.k].hand_to_hand();
        let stop = self.rule_reach(r, u.k).max(self.stats(r, &u).range) * if hand { 0.96 } else { 0.94 }
            + if hand { body * 0.9 } else { 0. };
        let min = r.units[u.k].min;
        let v = &mut self.s.units[i];
        if guided && min > 0. && d2 < math::square(min + body + 0.5) {
            // Too close for its shells: it falls back first.
            v.goal = Some(v.pos.along(p.aim(v.pos), 4.));
            v.tolerance = 0.3;
            v.due = 0;
        } else if guided {
            v.goal = (d2 > stop * stop).then_some(p);
            v.tolerance = stop;
            v.due = 0;
        } else if v.windup == 0 && v.camp == 0 {
            v.victim = id;
            v.target_site = false;
            v.due = self.s.step + 6;
        }
    }
}
impl Lab {
    /// Whether this leader is only shown walking up and down.
    pub fn leads(&self, id: u32) -> bool {
        self.show.play == Play::Walk && self.subject == id
    }
}
