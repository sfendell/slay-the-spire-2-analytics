export type AppView = "matrix" | "insights" | "multiplayer";

const TAB_PARAM = "tab";

export function readAppViewFromUrl(): AppView {
  const raw = new URLSearchParams(window.location.search).get(TAB_PARAM);
  if (raw === "insights" || raw === "multiplayer") return raw;
  return "matrix";
}

export function writeAppViewToUrl(view: AppView): void {
  const url = new URL(window.location.href);
  if (view === "matrix") {
    url.searchParams.delete(TAB_PARAM);
  } else {
    url.searchParams.set(TAB_PARAM, view);
  }
  const qs = url.searchParams.toString();
  window.history.replaceState(
    null,
    "",
    url.pathname + (qs ? `?${qs}` : "") + url.hash,
  );
}