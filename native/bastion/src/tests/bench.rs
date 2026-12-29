//! Keep the tests quick: they share one reading of the tables, and long lists of cases use every core.
use crate::{Catalog, Options, model::Rules};
use std::{
    collections::BTreeMap,
    ops::{Deref, DerefMut},
    path::Path,
    sync::{
        Arc, Mutex, PoisonError,
        atomic::{AtomicUsize, Ordering},
    },
};

/// The rules of a preset. All tests read the same copy, and one that changes a value gets its own first.
pub(crate) struct Book {
    key: &'static str,
    rules: Arc<Rules>,
}
fn read(key: &str) -> Arc<Rules> {
    Catalog::configure(Path::new("data"), Path::new("target/empty-mod-list"), key, Options::default())
        .expect("native core data")
        .rules
}
impl Book {
    pub fn open(key: &'static str) -> Self {
        static READ: Mutex<BTreeMap<&str, Arc<Rules>>> = Mutex::new(BTreeMap::new());
        let mut shelf = READ.lock().unwrap_or_else(PoisonError::into_inner);
        Self { key, rules: shelf.entry(key).or_insert_with(|| read(key)).clone() }
    }
}
impl From<Book> for Arc<Rules> {
    fn from(book: Book) -> Self {
        book.rules
    }
}
impl Deref for Book {
    type Target = Rules;
    fn deref(&self) -> &Rules {
        &self.rules
    }
}
impl DerefMut for Book {
    fn deref_mut(&mut self) -> &mut Rules {
        if Arc::get_mut(&mut self.rules).is_none() {
            self.rules = read(self.key)
        }
        Arc::get_mut(&mut self.rules).expect("a fresh reading has one owner")
    }
}

/// Runs independent cases side by side and returns their results in order. A failed case fails the test.
pub(crate) fn abreast<T: Sync, R: Send>(cases: &[T], play: impl Fn(&T) -> R + Sync) -> Vec<R> {
    let next = AtomicUsize::new(0);
    let hands = std::thread::available_parallelism().map_or(1, usize::from).min(cases.len());
    let mut done = std::thread::scope(|s| {
        let work = || {
            let mut own = vec![];
            while let i = next.fetch_add(1, Ordering::Relaxed)
                && let Some(case) = cases.get(i)
            {
                own.push((i, play(case)))
            }
            own
        };
        let crew: Vec<_> = (0..hands).map(|_| s.spawn(work)).collect();
        crew.into_iter()
            .flat_map(|hand| hand.join().unwrap_or_else(|why| std::panic::resume_unwind(why)))
            .collect::<Vec<_>>()
    });
    done.sort_by_key(|row| row.0);
    done.into_iter().map(|row| row.1).collect()
}

#[test]
fn a_changed_rule_stays_in_its_own_test() {
    let (mut mine, other) = (Book::open("core:standard"), Book::open("core:standard"));
    let income = other.income;
    mine.income += 1;
    mine.gap += 1;
    assert_eq!((mine.income, mine.gap), (income + 1, other.gap + 1));
    assert_eq!((other.income, Book::open("core:standard").income), (income, income));
}
#[test]
fn every_case_is_played_and_a_bad_one_is_noticed() {
    let cases: Vec<u32> = (0..100).collect();
    assert_eq!(abreast(&cases, |n| n * 2), cases.iter().map(|n| n * 2).collect::<Vec<_>>());
    let bad = std::panic::catch_unwind(|| abreast(&cases, |n| assert!(*n != 73)));
    assert!(bad.is_err());
}
