//! Travel requires an explicit order. Walking past an arch never redirects a unit.
use super::*;
impl State {
    fn portal_exit(&self, r: &Rules, from: usize) -> Option<P> {
        let layer = &r.maps[self.trip?.key].layer;
        let entry = layer.sites.get(from)?;
        if !self.seats[self.acting].frontier.claims[from].own {
            return None;
        }
        match entry.skin.as_str() {
            "arcane-portal" => Some(self.centre().offset(0., r.buildings[CC].width as f32 * 0.5 + 2.)),
            "gate" => layer
                .sites
                .iter()
                .enumerate()
                .find(|(i, d)| *i != from && d.skin == "gate" && self.seats[self.acting].frontier.claims[*i].own)
                .map(|(_, d)| d.p()),
            _ => None,
        }
    }
    pub fn portal_at(&self, r: &Rules, p: P) -> u16 {
        let Some(t) = self.trip else { return 0 };
        for (i, d) in r.maps[t.key].layer.sites.iter().enumerate() {
            if matches!(d.skin.as_str(), "gate" | "arcane-portal")
                && d.boxes
                    .first()
                    .is_some_and(|b| (d.x - p.0).abs() <= b.w as f32 + 0.5 && (d.z - p.1).abs() <= b.h as f32 + 0.5)
                && self.portal_exit(r, i).is_some()
            {
                return (i + 1) as u16;
            }
        }
        0
    }
}
impl Sim {
    pub fn approach(&self, r: &Rules, p: P) -> Option<P> {
        if let Some(t) = self.s.trip {
            for (i, d) in r.maps[t.key].layer.sites.iter().enumerate() {
                let opened = d.kind == Kind::Cache && self.s.claimed(i) && !d.hall;
                if opened
                    || !d
                        .boxes
                        .first()
                        .is_some_and(|b| (d.x - p.0).abs() <= b.w as f32 + 0.5 && (d.z - p.1).abs() <= b.h as f32 + 0.5)
                {
                    continue;
                }
                let reach = d.reach.ceil() as i32;
                let mut best = f32::INFINITY;
                let mut result = None;
                for x in -reach..=reach {
                    for z in -reach..=reach {
                        let spot = d.p().offset(x as f32, z as f32);
                        let d2 = spot.dist2(d.p());
                        if d2 > d.reach.powi(2) || !self.field.free(spot) {
                            continue;
                        }
                        let cost = d2
                            + 0.04 * spot.dist2(p)
                            + if self.field.dist[spot.cell()] == u16::MAX { 500. } else { 0. };
                        if cost < best {
                            best = cost;
                            result = Some(spot)
                        }
                    }
                }
                if result.is_some() {
                    return result;
                }
            }
        }
        self.field.opening(p)
    }
    pub fn travel(&mut self, r: &Rules, u: &mut Body) -> bool {
        let Some(t) = self.s.trip else { return false };
        let from = u.portal as usize - 1;
        let Some(dst) = self.s.portal_exit(r, from) else {
            u.portal = 0;
            return false;
        };
        let entry = &r.maps[t.key].layer.sites[from];
        if entry.p().dist2(u.pos) > r.frontier.r.powi(2) {
            return false;
        }
        u.portal = 0;
        let Some(mut exit) = self.approach(r, dst) else { return false };
        let spot = exit.along(u.id as f32 * 2.3999631, 0.45 + (u.id % 7) as f32 * 0.21);
        if self.field.free(spot) {
            exit = spot
        }
        u.pos = exit;
        u.prev = exit;
        u.goal = None;
        u.victim = 0;
        u.due = 0;
        if !self
            .s
            .cues
            .iter()
            .rev()
            .take(12)
            .any(|c| c.key == "passage" && c.p == entry.p() && self.s.step - c.start < 5)
        {
            self.s.cue("passage", entry.p(), exit, 1.5, 0.86);
            self.sound |= 1 << 11;
        }
        true
    }
}
