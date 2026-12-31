/** Site-relative links that keep working if the site moves under a sub-path. */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const to = (path: string) => `${base}${path}`;
