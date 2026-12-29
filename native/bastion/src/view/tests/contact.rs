//! Compare actual wounds and newly launched shots with the baked contact clocks. Delayed effects have their own clock.
use super::*;
use crate::deeds::doom::retinue::Task;
use picture::Picture;

struct Clip<'a> {
    time: f32,
    base: f32,
    frames: f32,
    seconds: f32,
    hits: &'a [f32],
}
fn clip<'a>(g: &Sim, r: &'a Rules, u: &Body, v: &View) -> Option<Clip<'a>> {
    let k = u.k;
    if let Some(m) = r.sky.machine(k) {
        let a = v.scene.stage.stances.iter().find(|a| a.id == u.id)?;
        let c = m.clip(a.act?);
        return Some(Clip { time: a.t, base: c.base, frames: c.frames, seconds: c.seconds, hits: &c.hits });
    }
    if let Some(m) = r.arcane.mage(k) {
        let a = v.scene.court.stances.iter().find(|a| a.id == u.id)?;
        let c = m.clip(a.act?);
        return Some(Clip { time: a.t, base: c.base, frames: c.frames, seconds: c.seconds, hits: &c.hits });
    }
    if let Some(m) = r.tide.fighter(k) {
        let a = g.s.house.performers.iter().find(|a| a.id == u.id)?;
        let c = m.deed(a.act?);
        let time = (g.s.step - a.start) as f32 * DT;
        return Some(Clip { time, base: c.base, frames: c.frames, seconds: c.seconds, hits: &c.hits });
    }
    if let Some((who, m)) = r.doom.servitor(k) {
        let a = v.scene.doom.servants.iter().find(|a| a.who == who)?;
        let (c, base, frames) = match a.act {
            Task::Strike => (&m.strike, 80., 32.),
            Task::Feat => (&m.feat, 112., 44.),
            _ => return None,
        };
        return Some(Clip { time: a.t, base, frames, seconds: c.seconds, hits: &c.hits });
    }
    let a = g.s.war.actors.iter().find(|a| a.id == u.id && a.clip >= war::ULT)?;
    let c = &r.war.forms[a.form].clips[a.clip];
    let time = (g.s.step - a.start) as f32 * DT;
    Some(Clip { time, base: c.start as f32, frames: c.frames as f32, seconds: c.seconds, hits: &c.hits })
}

impl meter::Counts {
    fn compare(&mut self, shot: bool, bad: bool) {
        if shot {
            self.shots += 1;
            self.early += u32::from(bad)
        } else {
            self.hits += 1;
            self.contact += u32::from(bad)
        }
    }
    pub fn contact(&mut self, g: &Sim, r: &Rules, u: &Body, v: &View, p: Picture) {
        let t = g.s.step;
        // The lab also arms every guided body with a soldier's weapon, even a calamity with its own clock.
        let fired = !war::lord(u.k) && g.s.shots.iter().any(|m| m.fired == t && m.shooter == u.id)
            || v.scene.stage.shots.iter().any(|s| s.t == 0.)
            || v.scene.court.shots.iter().any(|s| s.t == 0.)
            || v.scene.casts.iter().any(|s| s.by == u.id && s.start == t && s.loose && s.v != [0.; 3]);
        let hurt = g.s.events.rows.iter().any(|m| {
            matches!(m.event,
            Event::Hit{target,amount,..} if m.step==t && target!=u.id && amount>0.)
        });
        if !hurt && !fired {
            return;
        }
        if let Some(c) = clip(g, r, u, v) {
            let time = (p.key - c.base) * c.seconds / (c.frames - 1.);
            if fired && let Some(&first) = c.hits.first() {
                self.compare(true, time + 0.001 < first);
            }
            // A late projectile, pool or secondary explosion is not a body strike.
            if hurt && c.hits.iter().any(|&at| (at..at + DT + 0.0001).contains(&c.time)) {
                self.compare(false, (time - c.time).abs() > 0.001)
            }
        } else if let Some(kin) = r.legion.kin(u.k) {
            if let Some(a) = v.scene.camp.stances.iter().find(|a| a.id == u.id)
                && let Some(n) = a.act
            {
                let d = &kin.moves[n];
                if hurt
                    && a.t <= d.seconds
                    && d.events
                        .iter()
                        .any(|e| e.amount > 0. && e.release == 0. && (e.time..e.time + DT + 0.0001).contains(&a.t))
                {
                    self.compare(false, (p.key - kin.pose(d, a.t)).abs() > 0.001)
                }
            }
        } else if fired || hurt && r.units[u.k].hand_to_hand() && u.swing == t {
            let key = 20. + 19. * crate::strike::contact(r, u.k);
            let margin = g.strike_pose(r, u).map_or(0., |b| b.pace * 0.51) + 0.001;
            let error = key - p.key;
            self.compare(fired, p.clip != 1 || if fired { error > margin } else { error.abs() > margin })
        }
    }
}
