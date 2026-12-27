//! Profile all eight commanders with the same force, camera and load as the original mass drill.
use super::lobby::Town;
use super::*;
use crate::Session;
impl Session {
    pub fn commanders(&mut self) -> crate::research::Answer {
        let r = &self.rules;
        let key = r.maps.iter().position(|b| b.starts.len() >= COMMANDERS).ok_or("缺少八城地图")?;
        let colors = [
            [62, 164, 255],
            [110, 214, 94],
            [255, 144, 53],
            [224, 120, 252],
            [255, 210, 71],
            [59, 230, 214],
            [255, 115, 150],
            [219, 227, 242],
        ];
        let towns = colors
            .into_iter()
            .enumerate()
            .map(|(start, color)| Town { start, color, level: 5, human: false, team: 1 })
            .collect();
        let mut mode = Lobby {
            key,
            towns,
            level: 1.,
            p: P::default(),
            sky: 0,
            fog: false,
            waves: true,
            split: false,
            rivals: false,
        }
        .assemble(r)?;
        for seat in mode.seats.iter_mut().filter(|s| s.base) {
            let arc = std::f32::consts::TAU * (seat.id.0 as f32 + 0.5) / COMMANDERS as f32;
            let p = P::default().along(arc, 15.);
            seat.spawn = P::center(p.cell());
        }
        mode.validate()?;
        self.game.begin_mode(r, mode, 3, 1., true);
        self.reset_stage();
        Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn every_general_thinks_and_the_warmup_can_be_rewound() {
        let (r, _) = crate::tests::setup();
        let config =
            crate::Catalog::load(std::path::Path::new("data"), std::path::Path::new("target/no-packs")).unwrap();
        let mut s = Session::new(&config, &[], &[], "out/data".into());
        s.commanders().unwrap();
        let g = &mut s.game;
        let state = &g.s;
        assert_eq!(state.units.len(), 14_000);
        assert_eq!(state.live_seats().count(), COMMANDERS);
        for id in state.live_seats() {
            assert_eq!(state.units.iter().filter(|u| u.seat == id).count(), 500);
        }
        g.command(&r, r#"{"op":"all"}"#).unwrap();
        assert_eq!(g.s.units.iter().filter(|u| g.marked(u)).count(), 4000);
        let before = g.save();
        let mut stamps = vec![];
        for _ in 0..12 {
            g.step(&r);
            let turns =
                g.s.live_seats()
                    .filter(|&id| g.s.seats[id].ai.plan.as_ref().is_some_and(|p| p.measured == g.s.step))
                    .count();
            assert!(turns <= 1);
            if turns == 1 {
                stamps.push(g.s.step);
            }
        }
        assert_eq!(stamps.len(), COMMANDERS);
        let after = crate::digest::full(&g.s);
        g.load(&r, &before).unwrap();
        for _ in 0..12 {
            g.step(&r);
        }
        assert_eq!(after, crate::digest::full(&g.s));
    }
}
