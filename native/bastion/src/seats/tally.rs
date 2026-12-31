//! What one player did in a battle, for the end screen. Reported, saved, never read by a rule.
use super::*;
use crate::kinds::Projectile;
/// Who struck last.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub enum Cause {
    Tower,
    Siege,
    Soldier,
    Hero,
    Skill,
    #[default]
    Other,
}
impl Cause {
    pub fn of(m: &Missile) -> Self {
        match m.kind {
            Projectile::Tower
            | Projectile::Camp(_)
            | Projectile::Arrow
            | Projectile::Frost
            | Projectile::DeepFrost
            | Projectile::Incendiary => {
                if m.splash > 0. {
                    Self::Siege
                } else {
                    Self::Tower
                }
            }
            _ => Self::Soldier,
        }
    }
}
#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Run {
    /// Kills in the order of `Cause`.
    pub kills: [u32; 6],
    pub dealt: f32,
    pub taken: f32,
    pub gold: [i64; 2],
    pub wood: [i64; 2],
    pub built: u32,
    pub lost: u32,
    pub crowd: i32,
    /// Items dropped, by quality.
    pub items: Vec<u32>,
    /// Buildings other than walls lost, by wave.
    pub leaks: Vec<u32>,
    purse: Option<[i32; 2]>,
    seen: u32,
    health: f32,
}
impl Run {
    fn count(list: &mut Vec<u32>, at: usize) {
        if list.len() <= at {
            list.resize(at + 1, 0)
        }
        list[at] += 1
    }
    pub fn loses(&mut self, wall: bool, wave: u32) {
        self.lost += 1;
        if !wall {
            Self::count(&mut self.leaks, wave as usize)
        }
    }
}
impl Seat {
    /// Books what the purse gained or paid since the last call. Runs around every order and after every step.
    fn settle(&mut self) {
        let run = &mut self.record.run;
        let now = [self.gold, self.wood];
        let old = run.purse.replace(now).unwrap_or(now);
        for (book, change) in [&mut run.gold, &mut run.wood].into_iter().zip([now[0] - old[0], now[1] - old[1]]) {
            book[usize::from(change < 0)] += i64::from(change.abs())
        }
    }
}
impl crate::game::Sim {
    pub fn settle(&mut self) {
        self.s.seats[self.s.acting].settle()
    }
    pub fn tally(&mut self, r: &Rules) {
        self.settle();
        let crowd = if self.s.step.is_multiple_of(HZ) { self.population(r).0 } else { 0 };
        let seat = &mut self.s.seats[self.s.acting];
        let hp = self.s.units.iter().find(|u| u.id == seat.leader.id).map_or(0., |u| u.hp);
        let run = &mut seat.record.run;
        run.crowd = run.crowd.max(crowd);
        run.taken += (run.health - hp).max(0.);
        run.health = hp;
        for d in seat.kit.drops.iter().filter(|d| d.id > run.seen) {
            Run::count(&mut run.items, d.gear.q)
        }
        run.seen = seat.kit.serial
    }
}
#[cfg(test)]
mod tests {
    use crate::tests::setup;
    #[test]
    fn the_purse_book_balances_and_kills_have_a_cause() {
        let (r, mut g) = setup();
        let old = g.s.seats[g.s.acting].gold;
        for _ in 0..3600 {
            g.step(&r)
        }
        let seat = &g.s.seats[g.s.acting];
        let run = &seat.record.run;
        assert!(run.gold[0] > 0 && run.crowd > 0);
        assert_eq!(i64::from(seat.gold - old), run.gold[0] - run.gold[1]);
        assert_eq!(run.kills.iter().sum::<u32>(), seat.kills);
    }
}
