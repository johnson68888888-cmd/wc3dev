//! Read explicitly listed data directories outside the resource tree. Neither Godot nor the OS loader sees their paths.
use super::*;
use serde::{Deserialize, Deserializer, de};
use sha2::{Digest, Sha256};
use std::{
    fs,
    path::{Path, PathBuf},
};
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Manifest {
    key: String,
    version: String,
}
#[derive(Clone)]
pub(super) struct Row {
    pub file: String,
    pub data: Value,
}
pub(super) struct Layer {
    pub source: Source,
    pub rows: BTreeMap<(String, String), Row>,
    pub assets: BTreeMap<String, Arc<[u8]>>,
}
pub(super) fn id(s: &str) -> bool {
    !s.is_empty() && s.len() <= 64 && s.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'-' | b'_'))
}
fn safe(root: &Path, p: &Path) -> Result<PathBuf, String> {
    let info = fs::symlink_metadata(p).map_err(|e| format!("{}:1 {e}", p.display()))?;
    let link = info.file_type().is_symlink();
    #[cfg(windows)]
    let link = link || std::os::windows::fs::MetadataExt::file_attributes(&info) & 0x400 != 0;
    let path = p.canonicalize().map_err(|e| e.to_string())?;
    if link || !path.starts_with(root) {
        return Err(format!("{}:1 路径越界或包含链接", p.display()));
    }
    Ok(path)
}
fn read(root: &Path, p: &Path, limit: u64) -> Result<Vec<u8>, String> {
    let path = safe(root, p)?;
    let info = path.metadata().map_err(|e| e.to_string())?;
    if !info.is_file() || info.len() > limit {
        return Err(format!("{}:1 文件无效或过大", p.display()));
    }
    fs::read(path).map_err(|e| format!("{}:1 {e}", p.display()))
}
pub(super) fn active(dir: &Path) -> Result<Vec<String>, String> {
    if !dir.try_exists().map_err(|e| e.to_string())? {
        return Ok(vec![]);
    }
    let path = dir.join("active.json");
    if !path.try_exists().map_err(|e| e.to_string())? {
        return Ok(vec![]);
    }
    let root = dir.canonicalize().map_err(|e| e.to_string())?;
    let names: Vec<String> = serde_json::from_slice(&read(&root, &path, 16384)?)
        .map_err(|e| format!("{}:{} {e}", path.display(), e.line()))?;
    if names.len() > 64 {
        return Err(format!("{}:1 模组数量过多", path.display()));
    }
    Ok(names)
}
// Reject duplicate object members as well as duplicate row IDs. No last-one-wins parsing inside a source.
struct Unique(Value);
impl<'de> Deserialize<'de> for Unique {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        struct Check;
        impl<'de> de::Visitor<'de> for Check {
            type Value = Unique;
            fn expecting(&self, w: &mut std::fmt::Formatter) -> std::fmt::Result {
                w.write_str("JSON data")
            }
            fn visit_map<A: de::MapAccess<'de>>(self, mut m: A) -> Result<Self::Value, A::Error> {
                let mut value = serde_json::Map::new();
                while let Some((k, Unique(v))) = m.next_entry::<String, Unique>()? {
                    if value.contains_key(&k) {
                        return Err(de::Error::custom(format!("字段重复 {k}")));
                    }
                    value.insert(k, v);
                }
                Ok(Unique(Value::Object(value)))
            }
            fn visit_seq<A: de::SeqAccess<'de>>(self, mut m: A) -> Result<Self::Value, A::Error> {
                let mut a = vec![];
                while let Some(Unique(v)) = m.next_element::<Unique>()? {
                    a.push(v)
                }
                Ok(Unique(Value::Array(a)))
            }
            fn visit_str<E: de::Error>(self, v: &str) -> Result<Unique, E> {
                Ok(Unique(Value::String(v.into())))
            }
            fn visit_bool<E: de::Error>(self, v: bool) -> Result<Unique, E> {
                Ok(Unique(Value::Bool(v)))
            }
            fn visit_i64<E: de::Error>(self, v: i64) -> Result<Unique, E> {
                Ok(Unique(v.into()))
            }
            fn visit_u64<E: de::Error>(self, v: u64) -> Result<Unique, E> {
                Ok(Unique(v.into()))
            }
            fn visit_f64<E: de::Error>(self, v: f64) -> Result<Unique, E> {
                Ok(Unique(v.into()))
            }
            fn visit_unit<E: de::Error>(self) -> Result<Unique, E> {
                Ok(Unique(Value::Null))
            }
        }
        d.deserialize_any(Check)
    }
}
const TABLES: &[&str] = &["units", "buildings", "presets", "waves", "rules", "maps", "formation", "modes"];
fn rows(root: &Path, table: &str, path: &Path, out: &mut BTreeMap<(String, String), Row>) -> Result<(), String> {
    let bytes = read(root, path, 4 * 1024 * 1024)?;
    let text = std::str::from_utf8(&bytes).map_err(|e| format!("{}:1 {e}", path.display()))?;
    for (i, line) in text.lines().enumerate() {
        if line.trim().is_empty() {
            continue;
        }
        let file = format!("{}:{}", path.display(), i + 1);
        let Unique(data) = serde_json::from_str(line).map_err(|e| format!("{file} {e}"))?;
        let key = data["key"].as_str().ok_or_else(|| format!("{file} 缺少 key"))?;
        if !key.split_once(':').is_some_and(|(a, b)| id(a) && id(b)) {
            return Err(format!("{file} 无效的来源或名称 {key}"));
        }
        let index = (table.to_owned(), key.to_owned());
        if out.contains_key(&index) {
            return Err(format!("{file} 重复的 key {key}"));
        }
        out.insert(index, Row { file, data });
    }
    Ok(())
}
fn assets(root: &Path, path: &Path, name: &str) -> Result<BTreeMap<String, Arc<[u8]>>, String> {
    let folder = safe(root, path)?;
    let mut out = BTreeMap::new();
    let mut total = 0;
    for entry in fs::read_dir(&folder).map_err(|e| e.to_string())? {
        let file = entry.map_err(|e| e.to_string())?.path();
        let key = file.file_stem().and_then(|s| s.to_str()).unwrap_or_default();
        if !id(key) || file.extension().is_none_or(|v| v != "png") {
            return Err(format!("{}:1 素材仅接受 PNG", file.display()));
        }
        let bytes = read(&folder, &file, 8 * 1024 * 1024)?;
        let invalid = || format!("{}:1 PNG 无效或过大", file.display());
        let mut reader = png::Decoder::new(std::io::Cursor::new(&bytes)).read_info().map_err(|_| invalid())?;
        let info = reader.info();
        if info.width > 2048 || info.height > 2048 || info.animation_control.is_some() {
            return Err(invalid());
        }
        let size = reader.output_buffer_size().ok_or_else(invalid)?;
        total += size;
        if total > 64 * 1024 * 1024 {
            return Err(invalid());
        }
        reader.next_frame(&mut vec![0; size]).map_err(|_| invalid())?;
        out.insert(format!("{name}:{key}"), bytes.into());
    }
    Ok(out)
}
fn manifest(folder: &Path, name: &str) -> Result<Manifest, String> {
    let m = folder.join("manifest.json");
    let manifest: Manifest =
        serde_json::from_slice(&read(folder, &m, 4096)?).map_err(|e| format!("{}:{} {e}", m.display(), e.line()))?;
    if manifest.key != name || manifest.version.len() > 48 || manifest.version.is_empty() {
        return Err(format!("{}:1 名称或版本无效", m.display()));
    }
    Ok(manifest)
}
pub(super) fn load(parent: &Path, name: &str) -> Result<Layer, String> {
    if !id(name) {
        return Err(format!("{}:1 无效模组路径 {name}", parent.join("active.json").display()));
    }
    let root = parent.canonicalize().map_err(|e| format!("{}:1 {e}", parent.display()))?;
    let folder = safe(&root, &parent.join(name))?;
    let manifest = manifest(&folder, name)?;
    let mut tables = BTreeMap::new();
    let mut images = BTreeMap::new();
    let mut paths = fs::read_dir(&folder)
        .map_err(|e| e.to_string())?
        .map(|e| e.map(|f| f.path()))
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    paths.sort();
    for path in paths {
        let filename = path.file_name().and_then(|k| k.to_str()).unwrap_or_default();
        if filename == "manifest.json" {
            continue;
        }
        if filename == "assets" {
            images = assets(&folder, &path, name)?;
            continue;
        }
        let table = filename.strip_suffix(".jsonl").unwrap_or_default();
        if !TABLES.contains(&table) || name != "core" && matches!(table, "maps" | "formation") {
            return Err(format!("{}:1 不允许该文件，仅可加载数据和图片", path.display()));
        }
        rows(&folder, table, &path, &mut tables)?
    }
    let mut hash = Sha256::new();
    for ((table, _), row) in &tables {
        hash.update(table);
        hash.update(serde_json::to_vec(&row.data).unwrap());
    }
    for (key, image) in &images {
        hash.update(key);
        hash.update(image.as_ref())
    }
    use std::fmt::Write;
    let mut signature = String::with_capacity(64);
    for b in hash.finalize() {
        write!(signature, "{b:02x}").unwrap()
    }
    Ok(Layer {
        source: Source { key: name.into(), version: manifest.version, hash: signature },
        rows: tables,
        assets: images,
    })
}
