//! Select the human controller and send only legal opening and scripted orders.
use super::*;
use crate::seats::deputy::{Plot, Update};

pub(super) struct Opening {
    altar: Option<u32>,
    pub(super) orders: std::collections::VecDeque<(u32, Order)>,
    pub refused: usize,
}

impl Fixture<'_> {
    pub(super) fn solo(&self) -> (&str, Option<u8>) {
        match self.group.strip_suffix(['3', '4']) {
            Some(name @ ("easy" | "normal" | "hard" | "nightmare" | "hell")) => {
                (name, Some(if self.group.ends_with('4') { 4 } else { 3 }))
            }
            _ => (self.group, None),
        }
    }
    pub(super) fn scripted(&self) -> bool {
        matches!(self.group, "orders71" | "orders72" | "fixed72" | "hard72" | "nightmare72" | "hell72")
    }
    pub(super) fn opening(&self, g: &mut Sim, r: &Rules) -> Result<Opening, String> {
        let id = g.s.acting;
        let mut input = Opening { altar: None, orders: Default::default(), refused: 0 };
        if let Some(level) = self.solo().1 {
            let settings = Update { level: Some(level), on: Some(true), ..Default::default() };
            g.submit(r, id, Order::Deputy { settings })?;
            if level == 3 {
                g.submit(r, id, Order::HeroPilot { on: Some(true), choose: Some(true) })?;
                input.altar = Some(founding_altar(g, r)?);
            }
        } else if self.group == "towers" {
            for module in [Domain::Economy, Domain::City] {
                g.submit(r, id, Order::Delegate { module, enabled: true })?;
            }
        } else if self.scripted() {
            if self.key != 0 {
                return Err("The defense tape uses Ring Fortress coordinates".into());
            }
            input.orders = r
                .keys
                .using(|| serde_json::from_str(include_str!("../../client/qa/defense.json")))
                .map_err(|e| e.to_string())?;
            if self.group == "orders71" {
                input.orders.retain(|(_, cmd)| !matches!(cmd, Order::Train { .. }));
            }
        }
        Ok(input)
    }
}

// Grade three can pilot a hero but needs the player to build the altar and choose the first recruit.
fn founding_altar(g: &mut Sim, r: &Rules) -> Result<u32, String> {
    let id = g.s.acting;
    let home = g.s.mode.slot(id).spawn;
    for distance in r.deputy.tower_ring {
        let d = distance as f32;
        for (x, z) in [(d, d), (-d, d), (-d, -d), (d, -d)] {
            let plot = Plot { k: Building::HERO_ALTAR, p: home.offset(x, z), vertical: false };
            if plot.executable(g, r) {
                g.submit(r, id, plot.order())?;
                return Ok(g.s.next_id);
            }
        }
    }
    Err("no legal opening altar".into())
}

impl Opening {
    pub(super) fn add_moves(&mut self, input: &str) -> Result<(), String> {
        let mut moves: Vec<(u32, Order)> = serde_json::from_str(input).map_err(|e| e.to_string())?;
        let mut last = self.orders.back().map_or(0, |v| v.0);
        for (step, cmd) in &mut moves {
            let Order::Move { units, .. } = cmd else { return Err("expected movement orders".into()) };
            if *step < last || *step >= LIMIT {
                return Err("expected chronological movement orders before the league limit".into());
            }
            if units.is_empty() {
                units.reserve_exact(MAX_BODIES);
            }
            last = *step;
        }
        self.orders.extend(moves);
        Ok(())
    }

    pub(super) fn issue(&mut self, g: &mut Sim, r: &Rules) -> Result<(), String> {
        let id = g.s.acting;
        if let Some(site) = self.altar
            && g.s.step.is_multiple_of(HZ)
            && let Some(i) = g.site_index(site)
            && g.recruit_check(r, HERO, &g.s.sites[i], g.population(r)).is_ok()
        {
            g.submit(r, id, Order::Train { k: HERO, site })?;
            self.altar = None;
        }
        while self.orders.front().is_some_and(|row| row.0 == g.s.step) {
            let (step, mut cmd) = self.orders.pop_front().unwrap();
            if let Order::Move { units, .. } = &mut cmd
                && units.is_empty()
            {
                units.extend(g.s.units.iter().filter(|u| u.seat == id && u.alive() && !u.hero()).map(|u| u.id));
            }
            // Starting camps change ids between seeds. The tape orders its hero at its only altar.
            if let Order::Train { site, .. } = &mut cmd
                && let Some(b) = g.s.sites.iter().find(|b| b.seat == id && b.k == Building::HERO_ALTAR)
            {
                *site = b.id;
            }
            if let Err(why) = g.submit(r, id, cmd) {
                eprintln!("script step={step}: {why}");
                self.refused += 1;
            }
        }
        Ok(())
    }
}
