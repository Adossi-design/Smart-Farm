/** Only follow same-site relative redirects ("//host" and "/\host" would leave the site). */
export const safeNext = (value) => (value && /^\/(?![/\\])/.test(value) ? value : null);
