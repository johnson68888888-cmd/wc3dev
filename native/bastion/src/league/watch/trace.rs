//! Town activity and remaining pressure outside commander observations.
use super::*;
impl Watch {
    fn town(&self, s: &State, id: SeatId) -> Value {
        let a = &s.seats[id];
        let row = &self.seats[id.index()];
        let units = s.units.iter().filter(|u| u.alive() && u.seat == id).collect::<Vec<_>>();
        let home = s.mode.slot(id).spawn;
        let out = units.iter().filter(|u| u.pos.dist2(home) > 24. * 24.).count();
        let work = a.ai.plan.as_deref();
        let far = units.iter().max_by(|a, b| a.pos.dist2(home).total_cmp(&b.pos.dist2(home)));
        let combat = [
            units.iter().filter(|u| u.hp >= u.max * 0.47 && !u.hero()).count(),
            units.iter().filter(|u| u.k == UnitKind::MORTAR).count(),
            units.iter().filter(|u| s.tactics.active(u.id)).count(),
        ];
        let base = [MILL, Building::HOUSE, Building::BARRACKS, TOWER]
            .map(|k| s.sites.iter().filter(|b| b.seat == id && b.k == k).count());
        json!({
            "hp": s.base(id).map(|b| b.hp),
            "sites": s.sites.iter().filter(|b| b.seat == id).count(),
            "combat": combat,
            "base": base,
            "upgrades": &a.tech.levels[..3],
            "mind": work.map(|p| (p.issued, p.scout_due, p.army_due, p.patrol)),
            "men": units.len(),
            "outside": out,
            "stocks": [a.gold, a.wood],
            "kills": a.kills,
            "deaths": a.deaths,
            "volleys": row.volleys,
            "castlesHit": row.damage,
            "last": work.map(|p| p.last),
            "activity": row.activity,
            "scout": work.map(|p| p.scout),
            "tasks": work.map(|p| p.missions),
            "work": work.map(|p| p.work),
            "point": work.map(|p| p.point),
            "front": far.map(|u| (u.pos, u.goal)),
            "stuck": row.stuck,
            "blocked": row.blocked
        })
    }
    pub fn trace(&self, g: &Sim, r: &Rules) -> Value {
        let s = &g.s;
        let towns = members(s.teams.bases).map(|id| self.town(s, id)).collect::<Vec<_>>();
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
}
