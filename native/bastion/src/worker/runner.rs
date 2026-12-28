use super::*;
use std::time::Instant;
fn open(s: &mut Session, start: Launch) -> Result<String, &'static str> {
    let (g, r) = (&mut s.game, &s.rules);
    match start {
        Launch::Battle { seed, level, mass } => g.start(r, seed, level, mass),
        Launch::Trial { hero, opponent } => {
            if opponent == 0 {
                g.trial(r, crate::kinds::UnitKind::at(hero))
            } else {
                g.encounter(r, crate::kinds::UnitKind::at(hero), crate::wild::Aspect::from_menu(opponent))
            }
        }
        Launch::Lab(show) => g.exhibit(r, show)?,
        Launch::Map(lobby) => lobby.open(g, r)?,
        Launch::Siege { style, tier } => {
            g.open_siege(r, style, tier)?;
        }
        Launch::Load { path } => return disk::open(s, &path),
        Launch::Resume => {
            if g.s.sites.is_empty() {
                return Err("未开始游戏");
            }
        }
    }
    Ok(String::new())
}
#[derive(Default)]
struct Delta {
    generation: u64,
    reset: bool,
    changed: bool,
    recheck: bool,
    steps: u32,
    credits: u32,
    replies: Vec<Reply>,
    cost: u64,
}
impl Delta {
    fn execute(&mut self, s: &mut Session, id: u64, task: Task) {
        let result = match task {
            Task::Open(start) => {
                *self = Self { generation: id, ..Self::default() };
                let result = open(s, start);
                self.reset = result.is_ok();
                self.changed = self.reset;
                result
            }
            Task::Save(path, local) => disk::save(s, &path, &local),
            Task::Record(path) => s.recording().and_then(|text| disk::write(&path, None, &text)),
            Task::Command(request) => {
                let result = request.and_then(|cmd| s.game.accept(&s.rules, cmd));
                self.changed |= result.is_ok();
                self.recheck |= result.is_ok();
                result.map(|_| String::new())
            }
            #[cfg(test)]
            Task::Digest => Ok(format!("{:016x}", crate::digest::full(&s.game.s))),
        };
        let (error, value) = match result {
            Ok(v) => (String::new(), v),
            Err(e) => (e.to_owned(), String::new()),
        };
        self.replies.push(Reply { id, error, value })
    }
    fn publish(&mut self, s: &mut Session, cache: &mut frame::Cache, frame: &mut Frame) {
        let start = Instant::now();
        frame.generation = self.generation;
        frame.actual = self.steps;
        frame.credits = self.credits;
        frame.replies.append(&mut self.replies);
        if self.changed {
            frame.fill(s, cache, self.reset, self.recheck);
        } else {
            frame.summary.clear();
            frame.update_map = false;
            frame.update_fog = false;
            frame.events.clear();
        }
        frame.cost = self.cost + start.elapsed().as_micros() as u64;
        self.cost = 0;
        self.steps = 0;
        self.credits = 0;
        self.changed = false;
        self.reset = false;
        self.recheck = false
    }
}
pub(super) fn run(mut s: Session, rx: Receiver<Input>, out: &Sender<Output>) {
    let mut cache = frame::Cache::new(&s.game.terrain);
    let mut pool = [Box::<Frame>::default(), Box::default()].into_iter().collect::<Vec<_>>();
    let mut delta = Delta::default();
    // The renderer owns the third packet. If all three are in transit, retain dirty state, never block a sender.
    while let Ok(request) = rx.recv() {
        let begin = Instant::now();
        match request {
            Input::Shutdown => return,
            Input::Recycle(mut f) => {
                f.summary.clear();
                pool.push(f)
            }
            Input::Order(id, task) => delta.execute(&mut s, id, task),
            Input::Advance(n) => {
                let before = s.game.s.step;
                for _ in 0..n {
                    s.game.step(&s.rules)
                }
                delta.steps += s.game.s.step - before;
                delta.credits += n;
                delta.changed = true;
                delta.cost += begin.elapsed().as_micros() as u64
            }
            Input::Adopt(rules) => s.rules = rules,
            Input::Style(style) => {
                s.view.style = style;
                // Show it at once, also while the battle is paused.
                delta.changed |= !s.game.s.sites.is_empty();
                delta.recheck = true
            }
            Input::Profile(on) => {
                s.profile(on);
                if !on && out.send(Output::Costs(s.costs())).is_err() {
                    return;
                }
            }
            #[cfg(test)]
            Input::Processed(tx) => tx.send(()).unwrap(),
            #[cfg(test)]
            Input::Fault => panic!("simulated failure"),
        }
        if (delta.changed || !delta.replies.is_empty())
            && let Some(mut packet) = pool.pop()
        {
            delta.publish(&mut s, &mut cache, &mut packet);
            if out.send(Output::Ready(packet)).is_err() {
                return;
            }
        }
    }
}
