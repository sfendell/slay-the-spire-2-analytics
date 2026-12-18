import { cardStatsForId } from "./cardStats";

export type RenderCardDescriptionOptions = {
  upgraded?: boolean;
  /** When false (default), strips InCombat-only preview lines. */
  inCombat?: boolean;
};

function splitTopLevelOptions(rest: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < rest.length; i++) {
    const c = rest[i]!;
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === "|" && depth === 0) {
      out.push(rest.slice(start, i));
      start = i + 1;
    }
  }
  out.push(rest.slice(start));
  return out;
}

function formatInt(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(n);
}

function energyIcons(count: number): string {
  const n = Math.max(0, Math.min(9, Math.round(count)));
  return n === 0 ? "0" : "⚡".repeat(n);
}

function starIcons(count: number): string {
  const n = Math.max(0, Math.min(9, Math.round(count)));
  return n === 0 ? "0" : "★".repeat(n);
}

function varValue(
  name: string,
  upgraded: boolean,
  stats: ReturnType<typeof cardStatsForId>,
): number | undefined {
  if (name === "IfUpgraded") return upgraded ? 1 : 0;
  if (name === "InCombat") return undefined;
  if (!stats) return undefined;

  const table = upgraded ? stats.varsUpgraded : stats.vars;
  if (name in table) return table[name]!;

  // energyPrefix / literal helpers — not numeric vars
  return undefined;
}

function resolveToken(
  inner: string,
  stats: ReturnType<typeof cardStatsForId>,
  opts: Required<RenderCardDescriptionOptions>,
  implicitVar?: string,
): string {
  const colon = inner.indexOf(":");
  const name = (colon >= 0 ? inner.slice(0, colon) : inner).trim();
  const format = colon >= 0 ? inner.slice(colon + 1) : "";
  const varName = name || implicitVar || "";

  if (name === "InCombat" || name === "IsTargeting") {
    const [inPart = "", outPart = ""] = splitTopLevelOptions(format);
    const branch = opts.inCombat ? inPart : outPart;
    return renderDynamicTokens(branch, stats, opts, implicitVar);
  }

  if (name === "HasRider" || name === "Violence") {
    return "";
  }

  if (name === "singleStarIcon") {
    return "★";
  }

  if (format.startsWith("show:")) {
    const [upgradedOpt, baseOpt = ""] = splitTopLevelOptions(format.slice(5));
    const branch = opts.upgraded ? upgradedOpt : baseOpt;
    return renderDynamicTokens(branch, stats, opts, varName);
  }

  if (format.startsWith("plural:")) {
    const [singular, plural] = splitTopLevelOptions(format.slice(7));
    const n = varName ? varValue(varName, opts.upgraded, stats) ?? 0 : 0;
    const branch = n === 1 ? singular : (plural ?? singular);
    return renderDynamicTokens(branch ?? "", stats, opts, varName);
  }

  const chooseMatch = /^choose\(([^)]*)\):([\s\S]*)$/.exec(format);
  if (chooseMatch) {
    const threshold = chooseMatch[1]!.split("|").map((s) => s.trim());
    const [optA, optB = ""] = splitTopLevelOptions(chooseMatch[2]!);
    const n = varName ? varValue(varName, opts.upgraded, stats) : undefined;
    let branch = optB;
    if (threshold.length === 1 && threshold[0] !== undefined && !Number.isNaN(Number(threshold[0]))) {
      const t = Number(threshold[0]);
      if (n === t) branch = optA ?? optB;
    } else if (threshold.length >= 1) {
      const idx = threshold.findIndex((t) => t === String(n));
      const options = splitTopLevelOptions(chooseMatch[2]!);
      branch = idx >= 0 ? (options[idx] ?? optB) : optB;
    }
    return renderDynamicTokens(branch ?? "", stats, opts, varName);
  }

  if (format.startsWith("diff()") || format === "diff()") {
    const n = varName ? varValue(varName, opts.upgraded, stats) : undefined;
    return n !== undefined ? formatInt(n) : inner;
  }

  if (format.startsWith("inverseDiff()")) {
    const n = varName ? varValue(varName, opts.upgraded, stats) : undefined;
    return n !== undefined ? formatInt(n) : inner;
  }

  if (format.startsWith("energyIcons")) {
    const argMatch = /\((\d+)\)/.exec(format);
    let count: number | undefined;
    if (argMatch) {
      count = Number(argMatch[1]);
    } else if (varName) {
      count = varValue(varName, opts.upgraded, stats);
    }
    return count !== undefined ? energyIcons(count) : inner;
  }

  if (format.startsWith("starIcons")) {
    const n = varName ? varValue(varName, opts.upgraded, stats) : undefined;
    return n !== undefined ? starIcons(n) : inner;
  }

  if (format.startsWith("percentLess")) {
    const n = varName ? varValue(varName, opts.upgraded, stats) : undefined;
    if (n === undefined) return inner;
    return formatInt(Math.round((1 - n) * 100));
  }

  if (format.startsWith("percentMore")) {
    const n = varName ? varValue(varName, opts.upgraded, stats) : undefined;
    if (n === undefined) return inner;
    return formatInt(Math.round((1 + n) * 100));
  }

  if (format.startsWith("cond:")) {
    const body = format.slice(5);
    const q = body.indexOf("?");
    const n = varName ? varValue(varName, opts.upgraded, stats) ?? 0 : 0;
    let pass = false;
    let trueBranch = body;
    let falseBranch = "";
    if (q >= 0) {
      const op = body.slice(0, q).trim();
      [trueBranch, falseBranch = ""] = splitTopLevelOptions(body.slice(q + 1));
      const gt = /^>(\d+)$/.exec(op);
      const gte = /^>=(\d+)$/.exec(op);
      const lt = /^<(\d+)$/.exec(op);
      if (gt) pass = n > Number(gt[1]);
      else if (gte) pass = n >= Number(gte[1]);
      else if (lt) pass = n < Number(lt[1]);
      else pass = n !== 0;
    } else {
      [trueBranch, falseBranch = ""] = splitTopLevelOptions(body);
      pass = n !== 0;
    }
    const branch = pass ? trueBranch : falseBranch;
    return renderDynamicTokens(branch, stats, opts, varName);
  }

  if (!format && varName) {
    const n = varValue(varName, opts.upgraded, stats);
    if (n !== undefined) return formatInt(n);
  }

  return `{${inner}}`;
}

function renderDynamicTokens(
  text: string,
  stats: ReturnType<typeof cardStatsForId>,
  opts: Required<RenderCardDescriptionOptions>,
  implicitVar?: string,
): string {
  let out = "";
  for (let i = 0; i < text.length; ) {
    const open = text.indexOf("{", i);
    if (open < 0) {
      out += text.slice(i);
      break;
    }
    out += text.slice(i, open);
    let depth = 0;
    let close = -1;
    for (let j = open; j < text.length; j++) {
      if (text[j] === "{") depth++;
      else if (text[j] === "}") {
        depth--;
        if (depth === 0) {
          close = j;
          break;
        }
      }
    }
    if (close < 0) {
      out += text.slice(open);
      break;
    }
    const inner = text.slice(open + 1, close);
    out += resolveToken(inner, stats, opts, implicitVar);
    i = close + 1;
  }
  return out;
}

/** Replace MegaCrit `{Var:diff()}`-style placeholders with numeric card stats. */
export function renderCardDescription(
  cardId: string,
  rawDescription: string,
  options: RenderCardDescriptionOptions = {},
): string {
  const opts: Required<RenderCardDescriptionOptions> = {
    upgraded: options.upgraded ?? false,
    inCombat: options.inCombat ?? false,
  };
  const stats = cardStatsForId(cardId);
  return renderDynamicTokens(rawDescription, stats, opts);
}