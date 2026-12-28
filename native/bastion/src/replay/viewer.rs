//! An independent viewing clock drives the recorded input stream. Never send playback controls as player orders.
mod keys;
#[cfg(test)]
mod tests;
use super::*;
use keys::Bookmarks;
use serde_json::{Value, json};
use std::{
    path::Path,
    sync::LazyLock,
    time::{Duration, Instant},
};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Settings {
    speeds: Vec<f32>,
    key_every: u32,
    seek_ms: u64,
    seek_seconds: u32,
    #[serde(rename = "cacheMiB")]
    cache_mib: usize,
    max_keys: usize,
}
static PLAY: LazyLock<Settings> = LazyLock::new(|| {
    #[derive(Deserialize)]
    struct Tables {
        replay: Settings,
    }
    let s = serde_json::from_str::<Tables>(include_str!("../../data/view.json")).expect("view settings").replay;
    assert!(
        s.speeds.contains(&1.)
            && s.speeds.iter().all(|n| n.is_finite() && *n > 0.)
            && s.key_every > 0
            && s.max_keys > 1
            && s.seek_ms > 0
    );
    s
});

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "snake_case", deny_unknown_fields)]
pub(crate) enum Control {
    Stop,
    Pause { paused: bool },
    Speed { index: usize },
    Seek { step: u32 },
    Eye { seat: Option<SeatId> },
}

pub(crate) struct Viewer {
    tape: Recording,
    keys: Bookmarks,
    eye: Option<SeatId>,
    speed: usize,
    paused: bool,
    goal: Option<u32>,
    error: Option<String>,
    revision: u64,
}
impl Viewer {
    pub fn read(s: &mut Session, path: &Path) -> Result<Self, String> {
        let text = std::fs::read_to_string(path).map_err(|_| "回放无法读取")?;
        let (viewer, g) = Self::start(&s.game, &s.rules, &text)?;
        s.game = g;
        Ok(viewer)
    }
    fn start(g: &Sim, r: &Rules, text: &str) -> Result<(Self, Sim), String> {
        let (tape, mut g) = Recording::prepare(g, r, text)?;
        if tape.tail.step != tape.until || tape.orders.last().is_some_and(|o| o.step > tape.until + 1) {
            return Err("回放的结束步数无效".into());
        }
        let mut player = Self {
            eye: Some(g.s.mode.viewer()),
            speed: PLAY.speeds.iter().position(|v| *v == 1.).unwrap(),
            paused: false,
            goal: None,
            error: None,
            revision: 1,
            keys: Bookmarks::initial(&g),
            tape,
        };
        if player.tape.until == 0 {
            player.finish(&mut g, r)?
        }
        Ok((player, g))
    }
    pub fn seeking(&self) -> bool {
        self.goal.is_some()
    }
    /// True means old transforms, fog, messages, particles and hits must be retired together.
    pub fn control(&mut self, g: &mut Sim, r: &Rules, command: Control) -> Result<bool, &'static str> {
        match command {
            Control::Stop => {
                self.goal = None;
                self.paused = true;
                self.keys.clear();
                return Ok(false);
            }
            Control::Eye { seat } => {
                if let Some(id) = seat
                    && (!g.s.mode.valid_id(id) || !id.in_set(g.s.teams.bases))
                {
                    return Err("只能切换到参战城主或全图");
                }
                if self.eye == seat {
                    return Ok(false);
                }
                self.eye = seat;
                self.reset(g, r);
                return Ok(true);
            }
            Control::Seek { step } => {
                if step > self.tape.until {
                    return Err("跳转位置超出回放范围");
                }
                self.jump(g, r, step);
                return Ok(true);
            }
            Control::Speed { index } => {
                if index >= PLAY.speeds.len() {
                    return Err("回放倍速无效");
                }
                self.speed = index;
                self.paused = false;
            }
            Control::Pause { paused } => self.paused = paused,
        }
        if self.error.is_some() {
            self.paused = true;
            return Err("回放校验失败，无法继续");
        }
        if !self.paused && g.s.step == self.tape.until && self.goal.is_none() {
            if self.tape.until == 0 {
                self.paused = true;
                return Ok(false);
            }
            self.jump(g, r, 0);
            return Ok(true);
        }
        Ok(false)
    }
    fn jump(&mut self, g: &mut Sim, r: &Rules, to: u32) {
        let force = self.error.take().is_some();
        self.keys.seek(g, r, to, force);
        self.goal = (g.s.step != to).then_some(to);
        if g.s.step == self.tape.until {
            self.paused = true
        }
        self.reset(g, r);
    }
    fn reset(&mut self, g: &mut Sim, r: &Rules) {
        self.revision += 1;
        g.ui = Default::default();
        g.s.events.rows.clear();
        if !self.seeking() {
            g.resume_marks(r)
        }
    }
    fn input(&mut self, g: &mut Sim, r: &Rules) -> Result<(), String> {
        let step = g.s.step + 1;
        let orders = &mut self.tape.orders[g.history.orders.len()..];
        let n = orders.partition_point(|o| o.step <= step);
        if n > 0 {
            g.playback(r, &mut orders[..n]).map_err(|e| format!("回放第 {step} 步指令无效，{e}"))?
        }
        Ok(())
    }
    fn finish(&mut self, g: &mut Sim, r: &Rules) -> Result<(), String> {
        // Commands accepted during the last open boundary belong to the tail, after the step's checkpoint.
        self.input(g, r)?;
        if g.history.checks.len() != self.tape.checks.len() || g.history.orders.len() != self.tape.orders.len() {
            return Err("回放检查点或指令数量不符".into());
        }
        self.paused = true;
        self.tape.tail.compare(Checkpoint::new(&g.s))
    }
    fn next(&mut self, g: &mut Sim, r: &Rules) -> Result<(), String> {
        self.input(g, r)?;
        if g.s.end != 0 || g.history.clock.paused {
            return Err(format!("回放第 {} 步无法继续", g.s.step + 1));
        }
        let i = g.history.checks.len();
        g.step(r);
        if let Some(&actual) = g.history.checks.get(i) {
            self.tape.checks.get(i).ok_or_else(|| format!("回放缺少第 {} 步校验", actual.step))?.compare(actual)?
        }
        if g.s.step == self.tape.until {
            self.finish(g, r)?
        } else if g.s.step.is_multiple_of(PLAY.key_every) {
            self.keys.add(g)
        }
        Ok(())
    }
    fn push(&mut self, g: &mut Sim, r: &Rules) -> bool {
        if let Err(why) = self.next(g, r) {
            self.error = Some(why);
            self.paused = true;
            self.goal = None;
            return false;
        }
        true
    }
    pub fn advance(&mut self, g: &mut Sim, r: &Rules, n: u32) {
        for _ in 0..n {
            if self.paused || self.seeking() || !self.push(g, r) {
                break;
            }
        }
    }
    /// Yield to later seeks, a map change or shutdown after one small piece of a long reconstruction.
    pub fn seek_slice(&mut self, g: &mut Sim, r: &Rules) {
        let Some(goal) = self.goal else { return };
        let begin = Instant::now();
        loop {
            g.s.events.rows.clear();
            if !self.push(g, r) || g.s.step == goal {
                self.goal = None;
                self.reset(g, r);
                return;
            }
            if begin.elapsed() >= Duration::from_millis(PLAY.seek_ms) {
                break;
            }
        }
        g.s.events.rows.clear();
    }
    pub fn panel(&self, g: &Sim) -> Value {
        let cities = crate::seats::members(g.s.teams.bases)
            .map(|id| {
                let slot = g.s.mode.slot(id);
                json!({"id":id,"team":slot.team,"color":slot.color,"spawn":slot.spawn,"out":g.s.seats[id].eliminated})
            })
            .collect::<Vec<_>>();
        json!({"until":self.tape.until,"index":self.speed,"speeds":PLAY.speeds,"jump":PLAY.seek_seconds*HZ,
            "paused":self.paused,"goal":self.goal,"eye":self.eye,"cities":cities,"error":self.error,"revision":self.revision,
            "waves":!g.s.mode.waves.is_empty(),"checked":g.history.checks.len(),"end":g.s.step==self.tape.until&&self.error.is_none()})
    }
    /// Change the lens only while building the packet. Neither the acting seat nor its fog may reach a replay step.
    pub fn project(&self, s: &mut Session, draw: impl FnOnce(&mut Session)) {
        let original = s.game.s.acting;
        let seat = self.eye.unwrap_or(original);
        s.game.s.acting = seat;
        let mask = self.eye.is_none().then(|| {
            let eyes = &mut s.game.s.seats[seat].eyes;
            let all = vec![u8::MAX; eyes.mask.len()];
            std::mem::replace(&mut eyes.mask, all)
        });
        draw(s);
        if let Some(previous) = mask {
            s.game.s.seats[seat].eyes.mask = previous
        }
        s.game.s.acting = original;
    }
}
