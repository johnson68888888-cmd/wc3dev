//! A screen that lays the changes over its last panel shows what the simulation sees.
use super::*;
use serde_json::{Value, json};
/// The same walk as `merged` in client/tactics/news.gd.
fn merged(old: &mut Value, news: Value) {
    match news {
        Value::Array(mut whole) => *old = whole.pop().unwrap(),
        Value::Object(rows) => rows.into_iter().for_each(|(key, v)| {
            merged(if old.is_array() { &mut old[key.parse::<usize>().unwrap()] } else { &mut old[key] }, v)
        }),
        _ => unreachable!(),
    }
}
#[derive(Default)]
struct Screen {
    panel: Value,
    read: usize,
    most: usize,
}
impl Screen {
    fn follow(&mut self, s: &mut Stream) {
        let text = s.news();
        self.read += text.len();
        let Value::Array(list) = serde_json::from_str(&text).unwrap() else { unreachable!() };
        self.most = self.most.max(list.len());
        list.into_iter().for_each(|news| merged(&mut self.panel, news));
        // Through the text, as a screen reads the whole panel.
        assert_eq!(self.panel, serde_json::from_str::<Value>(&s.summary()).unwrap(), "step {}", s.frame.tick);
        assert_eq!(s.news(), "[]")
    }
    /// Ask for `n` steps one by one and look only once they have all arrived.
    fn skip(&mut self, s: &mut Stream, n: u32) {
        for _ in 0..n {
            s.request(1);
            let (tx, rx) = mpsc::channel();
            s.send(Input::Processed(tx));
            rx.recv_timeout(Duration::from_secs(10)).unwrap();
        }
        wait(s, |s| s.pending == 0);
        self.follow(s)
    }
    fn open(&mut self, s: &mut Stream, start: Value) -> String {
        let id = s.launch(serde_json::from_value(start).unwrap());
        let answer = reply(s, id);
        self.follow(s);
        answer.error
    }
}
fn city(rules: &Rules) -> Value {
    json!({"mode":"map","key":0,"p":rules.maps[0].home,"level":1.5,"sky":0,"fog":true,"waves":true,"split":true,
        "rivals":false,"towns":[{"human":true,"level":3,"team":1,"start":0,"color":[255,80,0]},
        {"human":false,"level":3,"team":2,"start":1,"color":[20,120,255]}]})
}
#[test]
fn changes_add_up_to_the_whole_panel_in_every_battle() {
    let mut s = begin(Scene::Campaign);
    let mut screen = Screen::default();
    screen.follow(&mut s);
    let start = city(&s.rules);
    assert_eq!(screen.open(&mut s, start.clone()), "");
    for module in ["economy", "city", "recruit", "hero", "army"] {
        s.command(json!({"op":"delegate","module":module,"enabled":true}).to_string());
    }
    let (mut full, mut looks) = (0, 0);
    while s.frame.tick < 2500 && s.frame.panel["status"] == 0 {
        screen.skip(&mut s, 1 + looks % 5);
        full += s.summary().len();
        looks += 1;
        // Every kind of selection fills other parts of the panel.
        let site = &screen.panel["sites"][looks as usize % 7]["id"];
        match looks % 40 {
            0 => s.command(r#"{"op":"all"}"#.into()),
            10 => s.command(r#"{"op":"hero"}"#.into()),
            20 if site.is_u64() => s.command(json!({"op":"select","id":site}).to_string()),
            30 => s.command(r#"{"op":"clear"}"#.into()),
            _ => 0,
        };
    }
    println!("{looks} looks: {full} bytes of panels, {} of changes, up to {} at once", screen.read, screen.most);
    assert!(screen.panel["sites"].as_array().unwrap().len() > 5 && screen.most > 1);
    assert!(screen.read * 5 < full);

    let path = std::env::temp_dir().join(format!("bastion-news-{}", std::process::id()));
    let saved = s.save(path.clone(), r#"{"camera":[0,0,20],"orbit":[0,1],"level":1}"#.into());
    assert_eq!(reply(&mut s, saved).error, "");
    let before = screen.panel.clone();
    // Steps of the old battle are still on their way when the next one opens.
    s.request(5);
    assert_eq!(screen.open(&mut s, json!({"mode":"battle","seed":3,"level":1.0,"mass":true})), "");
    screen.skip(&mut s, 5);
    s.request(5);
    assert_eq!(screen.open(&mut s, json!({"mode":"load","path":path})), "");
    assert_eq!((&screen.panel["sites"], &screen.panel["gold"]), (&before["sites"], &before["gold"]));
    s.request(5);
    // A battle that does not open leaves the old one running, and its last packets were thrown away.
    assert_ne!(screen.open(&mut s, json!({"mode":"load","path":"no/such/file"})), "");
    screen.skip(&mut s, 3);
    std::fs::write(&path, session(Scene::Campaign).recording().unwrap()).unwrap();
    assert_eq!(screen.open(&mut s, json!({"mode":"replay","path":path})), "");
    let eye = s.watch(r#"{"action":"eye","seat":null}"#);
    assert_eq!(reply(&mut s, eye).error, "");
    screen.follow(&mut s);
    std::fs::remove_file(path).unwrap();
}
