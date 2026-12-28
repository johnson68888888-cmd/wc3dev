//! Observe only. A calm garrison still has to think and take useful actions.
//! A soldier holding a position or actively fighting is not blocked on a march.
use super::*;
use crate::{research::TOWER, seats::members};
use std::collections::{BTreeMap, VecDeque};

#[derive(Default)]
pub(super) struct Stats {
    pub(super) volleys: super::volley::Volley,
    castle: u32,
    health: f32,
    activity: u32,
    previous: u32,
    buildings: BTreeMap<usize, (u32, VecDeque<u32>)>,
    marches: BTreeMap<u32, (P, u32, u32)>,
    pub damage: f32,
    pub lost: f32,
    pub idle: u32,
    pub no_order: u32,
    pub stuck: u32,
    pub group: u32,
    pub blocked: u32,
    pub rebuild: usize,
    pub towers: usize,
    pub troops: usize,
    pub besieging: usize,
    pub attacking: usize,
    late: u32,
}
pub(super) struct Watch {
    pub seats: Vec<Stats>,
    pub ai: (u32, u64),
    decisions: Vec<(u32, u64, bool, bool)>,
    grid: Vec<u64>,
    revision: u64,
}
impl Watch {
    pub fn new(g: &Sim) -> Self {
        Self {
            seats: g
                .s
                .mode
                .seats
                .iter()
                .filter(|c| c.base)
                .map(|c| {
                    let b = g.s.base(c.id).unwrap();
                    Stats { castle: b.id, health: b.hp, ..Default::default() }
                })
                .collect(),
            grid: vec![0; SIDE * SIDE],
            revision: 0,
            ai: (0, 0),
            decisions: vec![],
        }
    }
    pub fn observe(&mut self, g: &mut Sim, r: &Rules) {
        let s = &g.s;
        let t = s.step;
        super::volley::observe(g, r, &mut self.seats);
        for msg in &s.events.rows {
            if let Event::Hit { target, amount, .. } = msg.event
                && let Some(a) = self.seats.iter_mut().find(|a| a.castle == target)
            {
                a.damage += amount;
            }
        }
        let changed = self.revision != g.field.revision;
        let mut thinking = false;
        for id in members(s.teams.bases) {
            let a = &s.seats[id];
            let row = &mut self.seats[id.index()];
            if a.eliminated {
                row.lost = row.lost.max(row.health);
                continue;
            }
            if let Some(b) = s.base(id) {
                row.health = b.max_hp(r, &a.tech);
                row.lost = row.lost.max(row.health - b.hp);
            }
            if changed && !open_exit(g, id, &mut self.grid) {
                row.blocked += 1;
            }
            if let Some(p) = a.ai.plan.as_deref() {
                thinking |= p.measured == t;
                row.late = row.late.max(t.saturating_sub(p.measured));
                row.no_order = row.no_order.max(t.saturating_sub(p.last));
                if p.last == t {
                    row.activity = t
                }
            } else {
                row.late = row.late.max(t);
            }
            if changed {
                row.build(s, id)
            }
            if t.is_multiple_of(HZ) {
                row.movement(s, id)
            }
        }
        self.revision = g.field.revision;
        let placed = s.events.rows.iter().any(|e| matches!(e.event, Event::Placed));
        for (step, nano) in g.timings.drain_ai() {
            self.decisions.push((step, nano, thinking, placed));
            if nano > self.ai.1 {
                self.ai = (step, nano)
            }
        }
    }
    pub fn trace(&self, g: &Sim, r: &Rules) -> Value {
        let s = &g.s;
        let towns=members(s.teams.bases).map(|id|{
            let a=&s.seats[id];
            let row=&self.seats[id.index()];
            let units=s.units.iter().filter(|u|u.alive()&&u.seat==id).collect::<Vec<_>>();
            let home=s.mode.slot(id).spawn;
            let out=units.iter().filter(|u|u.pos.dist2(home)>24.*24.).count();
            let work=a.ai.plan.as_deref();
            let far=units.iter().max_by(|a,b|a.pos.dist2(home).total_cmp(&b.pos.dist2(home)));
            json!({"hp":s.base(id).map(|b|b.hp),"sites":s.sites.iter().filter(|b|b.seat==id).count(),
                "combat":[units.iter().filter(|u|u.hp>=u.max*0.47&&!u.hero()).count(),units.iter().filter(|u|u.k==UnitKind::MORTAR).count(),units.iter().filter(|u|s.tactics.active(u.id)).count()],
                "base":([MILL,Building::HOUSE,Building::BARRACKS,TOWER].map(|k|s.sites.iter().filter(|b|b.seat==id&&b.k==k).count())),
                "upgrades":&a.tech.levels[..3],"mind":work.map(|p|(p.issued,p.scout_due,p.army_due,p.patrol)),
                "men":units.len(),"outside":out,"stocks":[a.gold,a.wood],"kills":a.kills,"deaths":a.deaths,
                "volleys":row.volleys, "castlesHit":row.damage,"last":work.map(|p|p.last),"activity":row.activity,
                "scout":work.map(|p|p.scout),"tasks":work.map(|p|p.missions),"work":work.map(|p|p.work),
                "point":work.map(|p|p.point),"front":far.map(|u|(u.pos,u.goal)),"stuck":row.stuck,"blocked":row.blocked})
        }).collect::<Vec<_>>();
        // A commander can stay busy repairing an outpost while the final attacker never moves.
        // Capture both sides outside the AI timing window. These diagnostics never enter its observations.
        let pressure = s
            .sites
            .iter()
            .filter(|b| b.hit > 0 && b.hit + HZ * 20 >= s.step)
            .take(16)
            .map(|b| json!([b.seat, b.id, r.keys.buildings[b.k.index()], b.p, b.hp, b.hit, b.repair]))
            .collect::<Vec<_>>();
        let mut survivors = Vec::new();
        let mut active = 0;
        if !s.mode.waves.is_empty() && s.waves.iter().all(|w| s.last_wave(r, w.number) && w.remaining == 0) {
            for u in s.units.iter().filter(|u| !u.seat.in_set(s.teams.bases) && u.alive() && !u.asleep && u.camp == 0) {
                active += 1;
                if survivors.len() < 16 || u.k == KING {
                    survivors.push(json!([
                        u.seat,
                        u.id,
                        r.keys.units[u.k.index()],
                        u.pos,
                        u.hp,
                        u.victim,
                        u.swing,
                        g.field.dist[u.pos.cell()],
                        s.visible(u.pos)
                    ]));
                }
            }
        }
        json!({"active":active,"step":s.step,"wave":s.phase().number,"towns":towns,"units":s.units.len(),
            "pressure":pressure,"survivors":survivors})
    }
    pub fn ai_steps(&self) -> String {
        use std::fmt::Write;
        let mut csv = String::from("tick,ai_ns,scheduled,placed\n");
        for &(step, nano, active, placed) in &self.decisions {
            writeln!(&mut csv, "{step},{nano},{},{}", u8::from(active), u8::from(placed)).unwrap();
        }
        csv
    }
    pub fn ai_p95(&self) -> f64 {
        let mut times = self.decisions.iter().filter_map(|&(_, n, active, _)| active.then_some(n)).collect::<Vec<_>>();
        times.sort_unstable();
        times.get((95 * times.len()).div_ceil(100).saturating_sub(1)).copied().unwrap_or(0) as f64 / 1000.
    }
    pub fn faults(&self) -> Vec<String> {
        let mut out = Vec::new();
        for (i, s) in self.seats.iter().enumerate() {
            for (bad, label) in [
                (s.late > 4 * HZ, "scheduling"),
                (s.idle >= 120 * HZ, "idle"),
                (s.stuck >= 60 * HZ, "stuck"),
                (s.group >= 3, "group"),
                (s.blocked != 0, "exit"),
                (s.rebuild >= 4, "rebuild"),
            ] {
                if bad {
                    out.push(format!("{i}/{label}"))
                }
            }
        }
        out
    }
}
impl Stats {
    fn build(&mut self, s: &State, id: SeatId) {
        let mut towers = 0;
        for b in s.sites.iter().filter(|b| b.seat == id && b.hp > 0.) {
            if b.k == TOWER {
                towers += 1
            }
            let (last, recent) = self.buildings.entry(b.p.cell()).or_default();
            if *last != b.id {
                recent.retain(|t| *t + 120 * HZ >= s.step);
                recent.push_back(s.step);
                *last = b.id;
                self.rebuild = self.rebuild.max(recent.len())
            }
        }
        self.towers = self.towers.max(towers);
    }
    fn movement(&mut self, s: &State, id: SeatId) {
        let seat = &s.seats[id];
        let t = s.step;
        if self.previous != seat.kills + seat.deaths {
            self.activity = t;
            self.previous = seat.kills + seat.deaths;
        }
        let mut moving = 0;
        let mut near = 0;
        let mut attacking = 0;
        let rival = members(s.teams.foes(id) & s.teams.bases)
            .filter(|&q| !s.seats[q].eliminated)
            .map(|q| s.mode.slot(q).spawn)
            .collect::<Vec<_>>();
        let mut total = 0;
        for u in s.units.iter().filter(|u| u.seat == id && u.alive()) {
            total += 1;
            if rival.iter().any(|&p| u.pos.dist2(p) <= 26. * 26.) {
                near += 1;
                if u.swing + HZ * 4 >= t && u.swing > 0 {
                    attacking += 1;
                }
            }
            if u.swing > 0 && u.swing + 4 * HZ >= t
                || u.windup > 0
                || u.hit != 0 && u.hit + HZ >= t
                || u.stun >= t
                || u.post > 0
                || u.hold
            {
                continue;
            }
            if u.goal.is_none() && !s.tactics.active(u.id) {
                continue;
            }
            let m = self.marches.entry(u.id).or_insert((u.pos, t, t));
            if m.0.dist2(u.pos) > 1. {
                self.activity = t;
                *m = (u.pos, t, t);
            }
            m.2 = t;
            if t - m.1 == HZ * 30 {
                eprintln!(
                    "stuck step={t} city={} id={} unit={:?} pos={:?} goal={:?} victim={}",
                    id.0, u.id, u.k, u.pos, u.goal, u.victim
                );
            }
            self.stuck = self.stuck.max(t - m.1);
            if t - m.1 >= 30 * HZ {
                moving += 1
            }
        }
        self.marches.retain(|_, m| m.2 == t);
        self.group = self.group.max(moving);
        self.idle = self.idle.max(t - self.activity);
        self.troops = self.troops.max(total);
        self.besieging = self.besieging.max(near);
        self.attacking = self.attacking.max(attacking);
    }
}
// Multi-source flood from all open cells bordering the command center, checked on each revision.
fn open_exit(g: &Sim, id: SeatId, grid: &mut [u64]) -> bool {
    let origin = g.s.mode.slot(id).spawn;
    let tag = g.field.revision * 16 + id.index() as u64 + 1;
    let mut queue =
        crate::space::footprint(origin, (7, 7)).filter(|&c| g.field.pass(P::center(c), id)).collect::<VecDeque<_>>();
    while let Some(i) = queue.pop_front() {
        if grid[i] == tag {
            continue;
        }
        grid[i] = tag;
        let p = P::center(i);
        if !g.field.pass(p, id) {
            continue;
        }
        if p.dist2(origin) > 24. * 24. {
            return true;
        }
        queue.extend([i - 1, i + 1, i - SIDE, i + SIDE]);
    }
    false
}
