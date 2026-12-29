//! Consume session commands and publish updates when a frame buffer is free.
use super::*;
use crate::replay::viewer::Viewer;
use std::time::Instant;
fn open(s: &mut Session, start: Launch, view: &mut Option<Viewer>) -> Result<String, String> {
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
        Launch::Load { path } => return disk::open(s, &path).map_err(str::to_owned),
        Launch::Replay { path } => *view = Some(Viewer::read(s, &path)?),
        Launch::Resume => {
            if g.s.sites.is_empty() {
                return Err("未开始游戏".into());
            }
        }
    }
    Ok(String::new())
}
#[derive(Default)]
struct Delta {
    viewer: Option<Viewer>,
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
                let value = match open(s, start, &mut self.viewer) {
                    Ok(value) => value,
                    Err(error) => {
                        self.replies.push(Reply { id, error, value: String::new() });
                        return;
                    }
                };
                self.reset = true;
                self.changed = true;
                Ok(value)
            }
            Task::Watch(command) => {
                let result =
                    self.viewer.as_mut().ok_or("未载入回放").and_then(|v| v.control(&mut s.game, &s.rules, command));
                self.changed = true;
                self.reset |= matches!(result, Ok(true));
                result.map(|_| String::new())
            }
            Task::Command(Ok(Action::World(_) | Action::Group(_))) | Task::Record(_) | Task::Save(..)
                if self.viewer.is_some() =>
            {
                Err("回放只读")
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
            if let Some(v) = &self.viewer {
                frame.review = Some(v.panel(&s.game));
                v.project(s, |s| frame.fill(s, cache, self.reset, self.recheck));
            } else {
                frame.fill(s, cache, self.reset, self.recheck);
            }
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
    fn advance(&mut self, s: &mut Session, n: u32, begin: Instant) {
        let before = s.game.s.step;
        if let Some(v) = &mut self.viewer {
            v.advance(&mut s.game, &s.rules, n)
        } else {
            for _ in 0..n {
                s.game.step(&s.rules)
            }
        }
        self.steps += s.game.s.step - before;
        self.credits += n;
        self.changed = true;
        self.cost += begin.elapsed().as_micros() as u64
    }
}
fn request(rx: &Receiver<Input>, delta: &Delta) -> Result<Option<Input>, ()> {
    Ok(if delta.viewer.as_ref().is_some_and(Viewer::seeking) {
        match rx.try_recv() {
            Ok(req) => Some(req),
            Err(TryRecvError::Empty) => None,
            Err(TryRecvError::Disconnected) => return Err(()),
        }
    } else {
        let Ok(request) = rx.recv() else { return Err(()) };
        Some(request)
    })
}
pub(super) fn run(mut s: Session, rx: Receiver<Input>, out: &Sender<Output>) {
    let mut cache = frame::Cache::new(&s.game.terrain);
    let mut pool = [Box::<Frame>::default(), Box::default()].into_iter().collect::<Vec<_>>();
    let mut delta = Delta::default();
    // The renderer owns the third packet. If all three are in transit, retain dirty state, never block a sender.
    while let Ok(request) = request(&rx, &delta) {
        let begin = Instant::now();
        if let Some(request) = request {
            match request {
                Input::Shutdown => return,
                Input::Recycle(mut f) => {
                    f.summary.clear();
                    pool.push(f)
                }
                Input::Order(id, task) => delta.execute(&mut s, id, task),
                Input::Advance(n) => delta.advance(&mut s, n, begin),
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
        } else if let Some(viewer) = &mut delta.viewer {
            viewer.seek_slice(&mut s.game, &s.rules);
            delta.reset |= !viewer.seeking();
            delta.changed = true;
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
