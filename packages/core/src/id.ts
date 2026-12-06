// Branded entity ids: an Id<'zombie'> is a number the compiler keeps apart from other ids and from row indices.

/** Entity id of kind `Tag`: cast once where ids are issued (`next++ as Id<'unit'>`); stores and compares as a number. */
export type Id<Tag extends string> = number & { readonly __id: Tag };
