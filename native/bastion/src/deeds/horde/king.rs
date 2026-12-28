//! The corpse king's rage: at two thirds of his life he calls his guard and begins to charge, at one third he quickens
//! and the ground dies round him. The web game's boss/boss.ts.
use super::*;

const PLAIN_BLOW: usize = 0;
const ROAR: usize = 1;
const MUSTER: usize = 3;
const NOVA: usize = 4;

#[derive(Clone, Copy, Default, Deserialize, Serialize)]
pub struct Rage {
    /// 0 before he has come, then 1..3.
    pub stage: u32,
    /// His guard is still to be called.
    due: bool,
}
impl Rage {
    pub fn calm(&self) -> bool {
        self.stage == 0
    }
    pub(super) fn allows(&self, kin: &Kin, n: usize) -> bool {
        kin.reign.is_none() || self.stage >= kin.moves[n].stage && (n != MUSTER || self.due)
    }
}
/// What a blow of his leaves in the ground.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Wound {
    Slam,
    Echo,
    Nova,
    Call,
}
impl Wound {
    pub fn of(n: usize) -> Self {
        [Self::Slam, Self::Echo, Self::Nova, Self::Call][n.min(3)]
    }
}
impl State {
    pub(super) fn fury(&self, r: &Rules, u: &Body) -> f32 {
        let wild = self.band.raiders.iter().any(|m| m.id == u.id && m.rage.stage > 2);
        let reign = r.legion.kin(u.k).and_then(|k| k.reign.as_ref());
        reign.filter(|_| wild).map_or(1., |q| q.pace)
    }
}
impl Sim {
    /// Counts his stages. True when he has just begun to roar.
    pub(super) fn rule(&mut self, kin: &Kin, reign: &Reign, m: &mut Raider, i: usize) -> bool {
        if self.lab.is_some() {
            return false;
        }
        let (now, u) = (self.s.step, self.s.units[i]);
        let left = u.hp / u.max;
        let stage = 1 + reign.rage.iter().filter(|share| left <= **share).count() as u32;
        let was = m.rage.stage;
        m.rage.stage = was.max(stage);
        m.ready.resize(kin.moves.len(), 0);
        if was < 2 && stage > 1 {
            m.rage.due = true
        }
        if was < 3 && stage > 2 {
            m.ready[NOVA] = now + ticks(reign.wait)
        }
        if m.act.is_none() {
            let open = |n: usize| m.rage.allows(kin, n);
            // He enters roaring, and his guard rises wherever he stands.
            let call = if was == 0 { Some(ROAR) } else { Some(MUSTER).filter(|_| m.rage.due && open(MUSTER)) };
            if let Some(n) = call {
                m.rage.due &= n != MUSTER;
                self.set_out(kin, m, i, n, u.pos.along(u.yaw, 1.), 0.);
                return true;
            }
        } else if m.act == Some(PLAIN_BLOW) && m.t == 0. && m.rage.stage > 2 {
            m.ready[PLAIN_BLOW] = m.ready[PLAIN_BLOW].saturating_sub(ticks(reign.haste))
        }
        false
    }
    pub(super) fn wound_ground(&mut self, u: &Body, e: &Contact, p: P) {
        let n = match e.kind.as_str() {
            "echo" => Wound::Echo,
            "nova" => Wound::Nova,
            "muster" => Wound::Call,
            "strike" => Wound::Slam,
            _ => return,
        };
        let at = self.s.step;
        self.s.band.verses.push(Verse { n: n as usize, p, yaw: u.yaw, reach: e.r, at, king: true })
    }
    /// What his voice does. True when that is all.
    pub(super) fn decree(&mut self, r: &Rules, reign: &Reign, u: &Body, e: &Contact) -> bool {
        match e.kind.as_str() {
            "wake" => {
                for q in self.s.units.iter_mut() {
                    if q.asleep && q.camp == 0 && q.seat == u.seat && q.pos.dist2(u.pos) <= e.r * e.r {
                        q.asleep = false
                    }
                }
            }
            "muster" => {
                for k in 0..reign.guards {
                    let turn = u.yaw + k as f32 / reign.guards as f32 * std::f32::consts::TAU;
                    let p = u.pos.along(turn, reign.ring);
                    if self.lab.is_none() && self.field.free(p) {
                        self.s.spawn(r, u.seat, UnitKind::ELITE, p, false)
                    }
                }
            }
            _ => return false,
        }
        true
    }
}
