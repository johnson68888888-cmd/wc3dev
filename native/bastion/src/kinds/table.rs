//! No generic indexing by integers. Each kind of row has exactly one corresponding handle type.
use super::{Building, UnitKind};
use std::{
    marker::PhantomData,
    ops::{Index, IndexMut},
};
#[derive(serde::Deserialize)]
#[serde(transparent)]
pub struct Table<K, V>(Vec<V>, PhantomData<K>);
impl<K, V> Table<K, V> {
    pub fn len(&self) -> usize {
        self.0.len()
    }
    pub fn iter(&self) -> std::slice::Iter<'_, V> {
        self.0.iter()
    }
}
macro_rules! access {
    ($k:ident) => {
        impl<V> Index<$k> for Table<$k, V> {
            type Output = V;
            #[inline]
            fn index(&self, k: $k) -> &V {
                &self.0[k.index()]
            }
        }
        impl<V> IndexMut<$k> for Table<$k, V> {
            #[inline]
            fn index_mut(&mut self, k: $k) -> &mut V {
                &mut self.0[k.index()]
            }
        }
    };
}
access!(Building);
access!(UnitKind);
