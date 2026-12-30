//! What changed on the panel since the packet before, so that the screen reads a few numbers and not the whole text.
//! `[value]` replaces a value and an object goes on inside one: `{"gold":[90],"sites":{"3":{"hp":[412.5]}}}`.
use super::Stream;
use serde_json::Value;
use std::fmt::Write;

fn inside<'a>(rows: impl Iterator<Item = (String, &'a Value, &'a Value)>, out: &mut String) {
    out.push('{');
    for (i, (key, old, new)) in rows.enumerate() {
        write!(out, "{}{key}:", if i > 0 { "," } else { "" }).unwrap();
        write_news(old, new, out)
    }
    out.push('}')
}
/// Rows of a list are named by their place. Lists of another length and objects with other names are sent whole.
pub(super) fn write_news(old: &Value, new: &Value, out: &mut String) {
    match (old, new) {
        (Value::Object(a), Value::Object(b)) if a.len() == b.len() && a.keys().eq(b.keys()) => {
            let rows = a.iter().zip(b.values()).filter(|((_, old), new)| old != new);
            inside(rows.map(|((key, old), new)| (Value::from(key.as_str()).to_string(), old, new)), out)
        }
        (Value::Array(a), Value::Array(b)) if a.len() == b.len() => {
            let rows = a.iter().zip(b).enumerate().filter(|(_, (old, new))| old != new);
            inside(rows.map(|(i, (old, new))| (format!("\"{i}\""), old, new)), out)
        }
        _ => write!(out, "[{new}]").unwrap(),
    }
}
impl Stream {
    /// Every packet that arrived counts here, also one whose picture was skipped. False for one without a picture.
    pub(super) fn collect(&mut self, news: &str) -> bool {
        if !news.is_empty() {
            self.news.push(if self.news.is_empty() { '[' } else { ',' });
            self.news.push_str(news)
        }
        !news.is_empty()
    }
    /// The changes nobody has read yet, oldest first. The first of a battle holds the whole panel.
    pub fn news(&mut self) -> String {
        let mut list = std::mem::take(&mut self.news);
        list.push_str(if list.is_empty() { "[]" } else { "]" });
        list
    }
    pub fn summary(&self) -> String {
        self.frame.panel.to_string()
    }
    pub fn events(&mut self) -> &str {
        self.stage.take()
    }
}
