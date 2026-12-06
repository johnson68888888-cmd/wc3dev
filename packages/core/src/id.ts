// Branded entity ids: an Id<'zombie'> is a number the compiler keeps apart from other ids and from row indices.

/** Entity id of kind `Tag`: cast once where ids are issued (`next++ as Id<'unit'>`); stored and compared as numbers. */
export type Id<Tag extends string> = number & { readonly __id: Tag };
