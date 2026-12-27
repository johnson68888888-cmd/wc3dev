//! Child processes rebuild both the table registry and simulated world from disk independently.
use bastion_core::{Catalog, Session};
use std::{fs, path::Path, process::Command};
#[test]
fn two_fresh_processes_recompute_a_recording() {
    let data = Path::new("out/data");
    let folder = Path::new("target").join(format!("verify-{}", std::process::id()));
    fs::create_dir_all(&folder).unwrap();
    let mods = folder.join("no_mods");
    let content = Catalog::load(data, &mods).unwrap();
    let mut s = Session::from_bake(&content, data).unwrap();
    s.begin(3, 1., false);
    s.command(r#"{"op":"all"}"#).unwrap();
    s.command(r#"{"op":"move","p":[5,9]}"#).unwrap();
    s.advance(50);
    s.command(r#"{"op":"skip"}"#).unwrap();
    s.advance(1000);
    let file = folder.join("record.json");
    let one = folder.join("one.csv");
    let two = folder.join("two.csv");
    let report = s.recording().unwrap();
    fs::write(&file, &report).unwrap();
    let run = |path: &Path, reference: Option<&Path>| {
        let mut cmd = Command::new(env!("CARGO_BIN_EXE_bastion-replay"));
        cmd.arg(data).arg(&file).arg(path).arg("--mods").arg(&mods);
        if let Some(prev) = reference {
            cmd.arg("--compare").arg(prev);
        }
        let output = cmd.output().unwrap();
        let log = String::from_utf8(output.stdout).unwrap();
        print!("{log}");
        assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
        log
    };
    run(&one, None);
    run(&two, Some(&one));
    let hashes = fs::read_to_string(&one).unwrap();
    assert_eq!(hashes, fs::read_to_string(&two).unwrap());
    assert!(hashes.matches(",checkpoint,").count() >= 10);
    assert_eq!(hashes, s.audit(&report, None).unwrap().csv);
    assert!(!report.contains("camera") && !report.contains("picked"));
    for path in [file, one, two] {
        fs::remove_file(path).unwrap()
    }
    fs::remove_dir(folder).unwrap()
}
