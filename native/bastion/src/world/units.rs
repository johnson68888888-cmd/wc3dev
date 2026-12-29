//! Create a body with its wave growth and deterministic appearance.
use super::*;
use crate::math;
impl State {
    pub fn spawn(&mut self, r: &Rules, seat: SeatId, k: UnitKind, pos: P, sleep: bool) {
        let n = self.mode.waves.iter().position(|c| c.seat == seat).unwrap_or(0);
        self.spawn_at(r, seat, k, pos, sleep, self.waves.get(n).map_or(0, |w| w.number));
    }
    pub(crate) fn spawn_wave(&mut self, r: &Rules, seat: SeatId, k: UnitKind, pos: P, n: u32) {
        self.spawn_at(r, seat, k, pos, false, n);
    }
    fn spawn_at(&mut self, r: &Rules, seat: SeatId, k: UnitKind, pos: P, sleep: bool, n: u32) {
        let d = &r.units[k];
        let autonomous = !self.teams.guided(seat);
        let growth = if d.scales_with_waves && k != KING && !crate::war::lord(k) {
            self.growth_wave(r, n).saturating_sub(1) as f32
        } else {
            0.
        };
        let hp = if d.veteran(k) {
            math::round(d.hp * self.seats[seat].tech.boost.hp)
        } else {
            d.hp * (1. + growth * self.wave_growth(r).0)
        };
        let hp = if d.scales_with_waves { hp * r.preset.zombie_hp * self.journey.enemy_hp(r, k) } else { hp };
        let id = self.next();
        let mut look = crate::random::Dice::appearance(self.land.seed, id);
        let b = Body {
            strains: self.strains(seat),
            id,
            k,
            pos,
            prev: pos,
            hp,
            max: hp,
            growth,
            asleep: sleep,
            hide: self.seats[seat].frontier.won.ward(r),
            seat,
            yaw: if autonomous { pos.aim(P(0., 0.)) } else { 0. },
            scale: d.scale[0] + look.unit() * (d.scale[1] - d.scale[0]),
            phase: look.unit(),
            ..Body::default()
        };
        if d.wild.active() {
            self.wilderness.push(crate::wild::Ancient::new(b.id, d.wild))
        }
        self.units.push(b);
    }
}
