//! Same inputs, actual simulation thread, independent polling cadence.
use super::*;
use crate::{
    tests::setup,
    traces::{CASES, Scene},
};
use std::{
    thread,
    time::{Duration, Instant},
};
fn wait(s: &mut Stream, until: impl Fn(&Stream) -> bool) {
    let start = Instant::now();
    while !until(s) {
        assert!(start.elapsed() < Duration::from_secs(12), "stream timeout");
        thread::yield_now();
        s.poll();
    }
}
fn reply(s: &mut Stream, id: u64) -> Reply {
    assert_ne!(id, 0);
    wait(s, |c| c.failed || c.replies.iter().any(|v| v.id == id));
    assert!(!s.failed);
    let j = s.replies.iter().position(|v| v.id == id).unwrap();
    s.replies.remove(j)
}
fn session(scene: Scene) -> Session {
    let (r, _) = setup();
    Session { game: scene.start(&r), rules: Arc::new(r), view: Default::default() }
}
fn begin(scene: Scene) -> Stream {
    let mut stream = Stream::start(session(scene)).unwrap();
    let id = stream.launch(Launch::Resume);
    assert!(reply(&mut stream, id).error.is_empty());
    stream
}
fn tick(s: &mut Stream, to: u32) {
    while s.frame.tick < to {
        assert_ne!(s.request(to - s.frame.tick), 0);
        wait(s, |c| c.failed || c.pending == 0);
        assert!(!s.failed && s.steps > 0);
    }
    assert_eq!(s.frame.tick, to)
}
fn hash(s: &mut Stream) -> u64 {
    let id = s.order(Task::Digest);
    u64::from_str_radix(&reply(s, id).value, 16).unwrap()
}
#[test]
fn thread_matches_all_twenty_boundaries() {
    for scene in CASES {
        let mut s = begin(scene);
        let mut orders = scene.orders().iter().peekable();
        for (target, expected) in scene.checkpoints().into_iter().zip(scene.expected()) {
            while let Some(&&(at, line)) = orders.peek() {
                if at > target {
                    break;
                }
                tick(&mut s, at);
                let id = s.command(line.to_owned());
                assert!(reply(&mut s, id).error.is_empty());
                orders.next();
            }
            tick(&mut s, target);
            assert_eq!(hash(&mut s), expected, "{scene:?} {target}")
        }
        s.stop();
        wait(&mut s, |v| v.stopped());
    }
}
#[test]
fn same_preview_same_rejection() {
    let scene = Scene::Campaign;
    let mut sync = session(scene);
    sync.advance(0);
    let mut s = begin(scene);
    let u = sync.game.s.units[0];
    let eye = [u.pos.0, 24., u.pos.1];
    let ray = [0., -1., 0.];
    let pick = sync.hit_actor(eye, ray, 0., false);
    assert!(pick > 0);
    assert_eq!(s.frame.hit_actor(eye, ray, 0., false), pick);
    for k in 0..sync.rules.buildings.len() {
        for p in [(-58.5, -70.5), (-61., -70.), (5., 8.)] {
            for upright in [true, false] {
                assert_eq!(sync.check_site(k, p.0, p.1, upright), s.check_site(k, p.0, p.1, upright))
            }
        }
    }
    let build = scene.orders()[0].1;
    let id = s.command(build.into());
    let rejected = s.command(build.into());
    assert!(reply(&mut s, id).error.is_empty());
    assert!(!reply(&mut s, rejected).error.is_empty());
    assert_eq!(s.frame.tick, 0);
    assert_eq!(s.check_site(1, -58.5, -70.5, false), Err("地块已被占用"));
}
#[test]
fn pause_save_switch_load_and_recover() {
    let mut s = begin(Scene::Campaign);
    tick(&mut s, 13);
    let expected = hash(&mut s);
    let path = PathBuf::from(format!("../../shots/migration/worker-{}.tmp-save", std::process::id()));
    let header = r#"{"camera":[1.2,2.1,28],"orbit":[0,0],"speed":4,"level":1}"#;
    let saved = s.save(path.clone(), header.into());
    assert!(reply(&mut s, saved).error.is_empty());
    let denied = s.save(path.clone(), "{}".into());
    assert!(!reply(&mut s, denied).error.is_empty());
    for i in 0..10 {
        s.request(5);
        let id = s.launch(Launch::Battle { seed: i + 1, level: 1., mass: false });
        assert!(reply(&mut s, id).error.is_empty());
        assert_eq!(s.frame.tick, 0);
        assert_eq!(s.pending, 0)
    }
    let load = s.launch(Launch::Load { path: path.clone() });
    assert_eq!(reply(&mut s, load).value, header);
    assert_eq!(hash(&mut s), expected);
    assert_eq!(s.frame.tick, 13);
    std::fs::remove_file(path).unwrap();
    s.send(Input::Fault);
    wait(&mut s, |v| v.failed && v.stopped());
    assert_eq!(s.request(1), 0);
}
#[test]
fn acknowledgements_survive_skipped_frames() {
    let mut s = begin(Scene::Hero);
    let ids: Vec<_> = (0..200).map(|_| s.command("{}".into())).collect();
    wait(&mut s, |v| v.replies.len() >= ids.len());
    assert!(s.replies.iter().map(|r| r.id).eq(ids));
    assert!(s.replies.iter().all(|r| !r.error.is_empty()));
}
