//! Byte buffers JS allocates in this module's memory and views as typed arrays.
use std::alloc::{Layout, alloc_zeroed, dealloc};

const ALIGN: usize = 8;

/// A zeroed, 8-byte aligned block of `bytes` bytes (null for 0).
#[unsafe(no_mangle)]
pub extern "C" fn mem_alloc(bytes: usize) -> *mut u8 {
    if bytes == 0 {
        return std::ptr::null_mut();
    }
    unsafe { alloc_zeroed(Layout::from_size_align_unchecked(bytes, ALIGN)) }
}

/// Frees a block from `mem_alloc` of the same size.
#[unsafe(no_mangle)]
pub extern "C" fn mem_free(ptr: *mut u8, bytes: usize) {
    if !ptr.is_null() && bytes != 0 {
        unsafe { dealloc(ptr, Layout::from_size_align_unchecked(bytes, ALIGN)) }
    }
}
