//! Reproducible games on the actual baked maps. Only accepted player commands go into the tape.
#[cfg(test)]
mod tests;
mod volley;
mod watch;
use crate::{
    Catalog,
    game::Sim,
    model::*,
    orders::Order,
    seats::{Domain, Lobby, lobby::Town},
};
use serde_json::{Value, json};
use std::{fs, io::Write, path::Path, time::Instant};
use watch::Watch;
pub struct Fixture<'a> {
    pub group: &'a str,
    pub seed: u32,
    pub rotation: usize,
    pub key: usize,
}
const LIMIT: u32 = 90 * 60 * HZ;
impl Fixture<'_> {
    fn layout(&self, r: &Rules) -> Result<Lobby, String> {
        let b = r.maps.get(self.key).ok_or("unknown map")?;
        let (levels, level, contest, waves) = match self.group {
            "normal" | "towers" => (&[3][..], 1., false, true),
            "hard" => (&[3][..], 1.5, false, true),
            "nightmare" => (&[3][..], 2.2, false, true),
            "coop" | "split" | "rivals" => (&[3, 3, 3][..], 1., false, true),
            "coalition8" => (&[3; crate::seats::COMMANDERS][..], 1., false, true),
            "brawl" => (&[3, 3, 3][..], 1., true, false),
            "mixed" => (&[3, 3, 3][..], 1., true, true),
            "duel3" => (&[3, 1][..], 1., true, false),
            "duel5" => (&[5, 1][..], 1., true, false),
            _ => return Err(format!("unknown group {}", self.group)),
        };
        let towns = levels
            .iter()
            .enumerate()
            .map(|(j, &level)| Town {
                team: if contest { j as u8 + 1 } else { 1 },
                human: self.group == "towers",
                level,
                color: [255, 100, j as u8],
                start: (j + self.rotation) % levels.len(),
            })
            .collect();
        Ok(Lobby {
            key: self.key,
            p: b.home,
            level,
            sky: 0,
            fog: true,
            waves,
            split: matches!(self.group, "split" | "rivals"),
            rivals: self.group == "rivals",
            towns,
        })
    }
    pub fn play(&self, root: &Path, out: &Path) -> Result<(), String> {
        fs::create_dir_all(out).map_err(|e| e.to_string())?;
        let catalog = Catalog::load(root, &out.join("no-packs"))?;
        let r = &catalog.rules;
        let mut g = Sim { data: root.into(), ..Default::default() };
        let lobby = self.layout(r)?;
        let mode = lobby.assemble(r)?;
        let trip = r.maps[self.key].trip(self.key, true, lobby.sky);
        g.begin_trip(r, mode, trip, lobby.level, self.seed)?;
        if self.group == "towers" {
            for module in [Domain::Economy, Domain::City] {
                g.submit(r, g.s.acting, Order::Delegate { module, enabled: true })?;
            }
        }
        let start = Instant::now();
        let mut file = fs::File::create(out.join("trace.jsonl")).map_err(|e| e.to_string())?;
        let mut watch = Watch::new(&g);
        g.timings.record(true);
        while g.s.step < LIMIT && g.s.end == 0 {
            g.step(r);
            watch.observe(&mut g, r);
            if g.s.step.is_multiple_of(20 * HZ) || g.s.end != 0 {
                writeln!(file, "{}", watch.trace(&g, r)).map_err(|e| e.to_string())?;
            }
            g.s.events.rows.clear();
        }
        let report = self.report(&g, &lobby, &watch, start.elapsed().as_secs_f64());
        fs::write(out.join("ai.csv"), watch.ai_steps()).map_err(|e| e.to_string())?;
        fs::write(out.join("record.json"), g.recording()?).map_err(|e| e.to_string())?;
        fs::write(out.join("result.json"), format!("{report}\n")).map_err(|e| e.to_string())?;
        println!("{report}");
        Ok(())
    }
    fn report(&self, g: &Sim, lobby: &Lobby, watch: &Watch, seconds: f64) -> Value {
        let s = &g.s;
        let cities = lobby
            .towns
            .iter()
            .zip(&s.mode.seats)
            .map(|(town, cfg)| {
                let seat = &s.seats[cfg.id];
                let stats = &watch.seats[cfg.id.index()];
                let score = s.result(cfg);
                let plan = seat.ai.plan.as_ref().unwrap();
                json!({"level":town.level,"spot":town.start,"team":town.team,"won":s.winner==Some(town.team),
               "fallen":seat.record.fallen,"deaths":score["deaths"],"kills":score["kills"],"ruins":score["ruins"],
               "damage":stats.damage,"maxHpLoss":stats.lost,"orders":seat.ai.actions,
               "turns":plan.turns,"work":plan.work,"tasks":plan.missions,
               "idle":stats.idle,"noOrder":stats.no_order,"stuck":stats.stuck,"stuckGroup":stats.group,
               "blocked":stats.blocked,
               "rebuilds":stats.rebuild,
               "towers":stats.towers,
               "peak":stats.troops,
               "arrived":stats.besieging,
               "firing":stats.attacking})
            })
            .collect::<Vec<_>>();
        let colonies = s
            .mode
            .waves
            .iter()
            .filter_map(|src| {
                let c = s.seats[src.seat].colony.as_ref()?;
                Some(json!({"seat":src.seat,"built":c.built,"raids":c.raids,"launched":c.sent,"spent":c.spent,
                "goods":c.goods,"fallen":c.fallen,"full":c.full,"waiting":c.hatch.len()}))
            })
            .collect::<Vec<_>>();
        json!({"colonies":colonies,"group":self.group,"seed":self.seed,"rotation":self.rotation,"map":self.key,
             "step":s.step,"wave":s.phase().number,"winner":s.winner,"end":s.end,
             "hash":format!("{:016x}",crate::digest::full(s)),"cities":cities,
             "elapsedSeconds":seconds,"aiMaxUs":watch.ai.1 as f64/1000.,"aiMaxStep":watch.ai.0,
             "aiP95Us":watch.ai_p95(),"faults":watch.faults()})
    }
}
