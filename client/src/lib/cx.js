/** Joins class names, skipping falsy values; nested arrays are flattened. */
export const cx = (...classes) => classes.flat(Infinity).filter(Boolean).join(' ');
