//! Restore the actual worker checkpoint, then feed only the remaining player inputs.
use super::*;
impl Recording {
    pub(super) fn resume(&self, g: &mut Sim, r: &Rules, state: &str) -> Result<(), String> {
        let initial = (g.s.trip, g.s.trial, g.s.heavy, g.s.war.mode, g.s.matchup);
        g.load(r, state)?;
        let s = &g.s;
        if initial != (s.trip, s.trial, s.heavy, s.war.mode, s.matchup)
            || s.mode != self.mode
            || s.land.seed != self.seed
            || s.difficulty != self.difficulty
            || s.step >= self.until
            || s.end != 0
        {
            return Err("存档与回放场次不符".into());
        }
        let history = &g.history;
        let n = history.orders.len();
        let Some(prefix) = self.orders.get(..n) else { return Err("存档指令数超过回放".into()) };
        let encode = |a: &[Stamped]| r.keys.using(|| serde_json::to_vec(a)).map_err(|_| "指令无法编码");
        if !self.checks.starts_with(&history.checks) || encode(prefix)? != encode(&history.orders)? {
            return Err("存档的指令或校验历史与回放不符".into());
        }
        Ok(())
    }
}
impl Session {
    pub fn audit_save(&self, text: &str, state: &str, range: Option<RangeInclusive<u32>>) -> Result<Report, String> {
        let (g, mismatch) = self.game.reconstruct_from(&self.rules, text, range, Some(state), |_| {})?;
        Ok(Report::from_game(&g, mismatch))
    }
}
#[cfg(test)]
mod tests {
    #[test]
    fn resume_consumes_exactly_the_unsaved_suffix_including_the_open_input_step() {
        let (r, mut g) = crate::tests::setup();
        g.start(&r, 29, 1., false);
        for _ in 0..116 {
            g.step(&r)
        }
        g.command(&r, r#"{"op":"pause","paused":true}"#).unwrap();
        let saved = g.save();
        g.command(&r, r#"{"op":"pause","paused":false}"#).unwrap();
        g.command(&r, r#"{"op":"build","k":"core:house","p":[8.5,0.5]}"#).unwrap();
        for _ in 0..180 {
            g.step(&r)
        }
        let tape = g.recording().unwrap();
        let (other, error) = g.reconstruct_from(&r, &tape, None, Some(&saved), |_| {}).unwrap();
        assert!(error.is_none());
        assert_eq!(g.history.checks, other.history.checks);
        let mut bad: serde_json::Value = serde_json::from_str(&saved).unwrap();
        bad["history"]["orders"][0]["sequence"] = serde_json::json!(4);
        assert!(g.reconstruct_from(&r, &tape, None, Some(&bad.to_string()), |_| {}).is_err());
    }
}
