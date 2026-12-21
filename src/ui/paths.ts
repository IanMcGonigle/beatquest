export function appUrl(path: string) {
  return import.meta.env.BASE_URL + path.replace(/^\//, "");
}
export function routePath(pathname: string, base = import.meta.env.BASE_URL) {
  if (!pathname.startsWith(base)) return null;
  return "/" + pathname.slice(base.length).replace(/\/+$/, "");
}
