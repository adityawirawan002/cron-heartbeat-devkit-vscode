"use strict";

const HEARTBEAT_BASE_URL = "https://monitor.monis.dpdns.org";
const HEARTBEAT_PRO_URL = "https://monitor.monis.dpdns.org/#pro";

const COMPANION_LINKS = Object.freeze({
  moniWatchCloud: `${HEARTBEAT_BASE_URL}/`,
  moniWatchPro: HEARTBEAT_PRO_URL,
  moniWatchDemo: `${HEARTBEAT_BASE_URL}/status/moni-demo`,
  cronEvaluatorOnline: "https://tools.monis.dpdns.org/cron-regex",
  moniTools: "https://tools.monis.dpdns.org/",
  moniHub: "https://monis.dpdns.org/",
  sharpTerminal: "https://sharp.monis.dpdns.org/",
  sharpPerps: "https://sharp.monis.dpdns.org/perps",
  sharpCopyWhales: "https://sharp.monis.dpdns.org/copy-whales",
  moniSwap: "https://swap.monis.dpdns.org/",
  agentRoute: "https://route.monis.dpdns.org/",
  defiAgentTools: "https://adityawirawan002.github.io/defi-agent-tools/",
  huggingface: "https://huggingface.co/Moni73"
});
const PRO_CHECKOUT_CHAINS = new Set(["base", "arbitrum", "solana"]);
const PRO_CHECKOUT_PLANS = new Set(["7d", "30d", "90d"]);

const SUPPORTED_TIMEZONES = Object.freeze([
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Singapore"
]);

const CRON_MACROS = Object.freeze({
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *"
});

const MONTH_SHORT = Object.freeze([
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"
]);

const MONTH_FULL = Object.freeze([
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
]);

const DOW_SHORT = Object.freeze([
  "SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"
]);

const DOW_FULL = Object.freeze([
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"
]);

const MONTH_NAME_MAP = Object.freeze(
  Object.fromEntries(MONTH_SHORT.map((name, idx) => [name, idx + 1]))
);

const DOW_NAME_MAP = Object.freeze(
  Object.fromEntries(DOW_SHORT.map((name, idx) => [name, idx]))
);

const MONTH_MAX_DAYS = Object.freeze({
  1: 31, 2: 29, 3: 31, 4: 30, 5: 31, 6: 30,
  7: 31, 8: 31, 9: 30, 10: 31, 11: 30, 12: 31
});

const PRESET_SCHEDULES = Object.freeze([
  { label: "Every 15m", expr: "*/15 * * * *" },
  { label: "Weekdays 02:30", expr: "30 2 * * 1-5" },
  { label: "Monthly 1st", expr: "0 0 1 * *" },
  { label: "DOM + DOW OR", expr: "0 9 15 * 1" },
  { label: "Leap Day", expr: "0 0 29 2 *" },
  { label: "Every 30s (6-field)", expr: "*/30 * * * * *" }
]);

function pad2(n) {
  return String(n).padStart(2, "0");
}

function sanitizeSlug(input, fallback = "scheduled-job") {
  const cleaned = String(input || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 52);
  return cleaned || fallback;
}

function extractCronFromSelection(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return "";
  const firstLine = text.split(/\r?\n/)[0].trim();

  // Match YAML/TOML/JSON key prefixes like: - cron: "*/15 * * * *" or schedule = '0 2 * * *'
  const kvMatch = /^(?:-\s*)?(?:cron|schedule|crons)\s*[:=]\s*\[?\s*["'`]?([^"'`\]]+)["'`]?/i.exec(firstLine);
  if (kvMatch) {
    return kvMatch[1].trim();
  }

  // Strip wrapping quotes/backticks
  const unquoted = firstLine.replace(/^["'`]+|["'`,;]+$/g, "").trim();
  return unquoted;
}

function parseAtom(token, spec) {
  const raw = String(token || "").trim();
  if (!raw) {
    throw new Error(`Empty value in ${spec.label} field.`);
  }
  const upper = raw.toUpperCase();
  if (spec.namesMap && Object.prototype.hasOwnProperty.call(spec.namesMap, upper)) {
    return { value: spec.namesMap[upper], fromName: true, wasSeven: false };
  }
  if (!/^\d+$/.test(raw)) {
    throw new Error(`Invalid token "${raw}" in ${spec.label} field.`);
  }
  const num = Number.parseInt(raw, 10);
  const maxAllowed = spec.allowSeven ? 7 : spec.max;
  if (num < spec.min || num > maxAllowed) {
    throw new Error(
      `Value ${num} out of range (${spec.min}-${maxAllowed}) in ${spec.label} field.`
    );
  }
  return { value: num, fromName: false, wasSeven: Boolean(spec.allowSeven && num === 7) };
}

function parseCronField(rawToken, spec) {
  const raw = String(rawToken || "").trim();
  if (!raw) {
    throw new Error(`Missing ${spec.label} field.`);
  }

  const parts = raw.split(",");
  const valueSet = new Set();
  let hasSeven = false;

  for (const part of parts) {
    if (!part) {
      throw new Error(`Empty list entry in ${spec.label} field ("${raw}").`);
    }
    const slashParts = part.split("/");
    if (slashParts.length > 2) {
      throw new Error(`Invalid step syntax "${part}" in ${spec.label} field.`);
    }

    const base = slashParts[0];
    const stepStr = slashParts.length === 2 ? slashParts[1] : null;
    let step = 1;

    if (stepStr !== null) {
      if (!/^[1-9]\d*$/.test(stepStr)) {
        throw new Error(`Invalid step "${stepStr}" in ${spec.label} field (must be a positive integer).`);
      }
      step = Number.parseInt(stepStr, 10);
    }

    if (base === "*") {
      for (let v = spec.min; v <= spec.max; v += step) {
        valueSet.add(v);
      }
      continue;
    }

    if (base.includes("-")) {
      const rangeParts = base.split("-");
      if (rangeParts.length !== 2 || !rangeParts[0] || !rangeParts[1]) {
        throw new Error(`Invalid range "${base}" in ${spec.label} field.`);
      }
      const startParsed = parseAtom(rangeParts[0], spec);
      const endParsed = parseAtom(rangeParts[1], spec);
      let start = startParsed.value;
      let end = endParsed.value;
      if (startParsed.wasSeven || endParsed.wasSeven) {
        hasSeven = true;
      }
      // Allow named FRI-SUN (5-0 -> 5-7) naturally in day-of-week field
      if (spec.allowSeven && endParsed.fromName && end === 0 && start > 0) {
        end = 7;
      }
      if (start > end) {
        throw new Error(`Range start ${rangeParts[0]} is greater than end ${rangeParts[1]} in ${spec.label} field.`);
      }
      for (let v = start; v <= end; v += step) {
        valueSet.add(spec.allowSeven && v === 7 ? 0 : v);
      }
      continue;
    }

    const atom = parseAtom(base, spec);
    if (atom.wasSeven) {
      hasSeven = true;
    }
    if (stepStr !== null) {
      // Standard cron v/step expands from v through field max by step
      const normalizedStart = spec.allowSeven && atom.value === 7 ? 0 : atom.value;
      for (let v = normalizedStart; v <= spec.max; v += step) {
        valueSet.add(v);
      }
    } else {
      valueSet.add(spec.allowSeven && atom.value === 7 ? 0 : atom.value);
    }
  }

  const values = Array.from(valueSet).sort((a, b) => a - b);
  if (values.length === 0) {
    throw new Error(`No valid values resolved for ${spec.label} field ("${raw}").`);
  }

  return {
    name: spec.name,
    label: spec.label,
    raw,
    values,
    min: spec.min,
    max: spec.max,
    isWildcard: raw === "*",
    hasSeven
  };
}

/**
 * Parse a 5-field, 6-field (seconds), or @macro cron expression.
 */
function parseCron(expr) {
  if (typeof expr !== "string") {
    throw new Error("Cron expression must be a string.");
  }
  const normalized = expr.trim().replace(/\s+/g, " ");
  if (!normalized) {
    throw new Error("Cron expression cannot be empty.");
  }

  let macro = null;
  let canonical = normalized;
  if (normalized.startsWith("@")) {
    const key = normalized.toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(CRON_MACROS, key)) {
      throw new Error(
        `Unknown cron macro "${normalized}". Supported macros: ${Object.keys(CRON_MACROS).join(", ")}.`
      );
    }
    macro = key;
    canonical = CRON_MACROS[key];
  }

  const tokens = canonical.split(" ");
  if (tokens.length !== 5 && tokens.length !== 6) {
    throw new Error(
      `Expected 5 fields (min hour dom month dow) or 6 fields (sec min hour dom month dow), got ${tokens.length}.`
    );
  }

  const hasSeconds = tokens.length === 6;
  const [secRaw, minRaw, hourRaw, domRaw, monthRaw, dowRaw] = hasSeconds
    ? tokens
    : ["0", tokens[0], tokens[1], tokens[2], tokens[3], tokens[4]];

  const second = hasSeconds
    ? parseCronField(secRaw, { name: "second", label: "second", min: 0, max: 59 })
    : {
        name: "second",
        label: "second",
        raw: "0",
        values: [0],
        min: 0,
        max: 59,
        isWildcard: false,
        hasSeven: false
      };

  const minute = parseCronField(minRaw, { name: "minute", label: "minute", min: 0, max: 59 });
  const hour = parseCronField(hourRaw, { name: "hour", label: "hour", min: 0, max: 23 });
  const dom = parseCronField(domRaw, { name: "dom", label: "day-of-month", min: 1, max: 31 });
  const month = parseCronField(monthRaw, {
    name: "month",
    label: "month",
    min: 1,
    max: 12,
    namesMap: MONTH_NAME_MAP
  });
  const dow = parseCronField(dowRaw, {
    name: "dow",
    label: "day-of-week",
    min: 0,
    max: 6,
    namesMap: DOW_NAME_MAP,
    allowSeven: true
  });

  const domRestricted = !dom.isWildcard;
  const dowRestricted = !dow.isWildcard;
  const usesOrSemantics = domRestricted && dowRestricted;
  const fiveField = `${minRaw} ${hourRaw} ${domRaw} ${monthRaw} ${dowRaw}`;

  return {
    expression: normalized,
    canonical,
    fiveField,
    macro,
    hasSeconds,
    fields: { second, minute, hour, dom, month, dow },
    domRestricted,
    dowRestricted,
    usesOrSemantics,
    hasDowSeven: dow.hasSeven
  };
}

function joinEnglishList(items) {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function isContiguousRange(values) {
  if (values.length < 3) return false;
  for (let i = 1; i < values.length; i++) {
    if (values[i] !== values[i - 1] + 1) return false;
  }
  return true;
}

function parseSimpleStep(raw) {
  const m = /^\*\/([1-9]\d*)$/.exec(raw);
  return m ? Number.parseInt(m[1], 10) : null;
}

function describeDowValues(dowField) {
  const vals = dowField.values;
  if (vals.length === 7) return "every day";
  if (vals.length === 5 && vals.join(",") === "1,2,3,4,5") {
    return "every Monday through Friday";
  }
  if (vals.length === 2 && vals.join(",") === "0,6") {
    return "every Saturday and Sunday";
  }
  if (vals.length === 1) {
    return `every ${DOW_FULL[vals[0]]}`;
  }
  if (isContiguousRange(vals)) {
    return `every ${DOW_FULL[vals[0]]} through ${DOW_FULL[vals[vals.length - 1]]}`;
  }
  return `every ${joinEnglishList(vals.map((d) => DOW_FULL[d]))}`;
}

function describeDomValues(domField) {
  const step = parseSimpleStep(domField.raw);
  if (step && step > 1) {
    return `every ${step} days`;
  }
  const vals = domField.values;
  if (vals.length === 1) {
    return `day ${vals[0]}`;
  }
  if (isContiguousRange(vals)) {
    return `days ${vals[0]} through ${vals[vals.length - 1]}`;
  }
  return `days ${joinEnglishList(vals.map(String))}`;
}

function describeMonthValues(monthField) {
  if (monthField.isWildcard) return "";
  const step = parseSimpleStep(monthField.raw);
  if (step && step > 1) {
    return `every ${step} months`;
  }
  const vals = monthField.values;
  if (vals.length === 1) {
    return MONTH_FULL[vals[0] - 1];
  }
  if (isContiguousRange(vals)) {
    return `${MONTH_FULL[vals[0] - 1]} through ${MONTH_FULL[vals[vals.length - 1] - 1]}`;
  }
  return joinEnglishList(vals.map((m) => MONTH_FULL[m - 1]));
}

function describeNumericField(field, unitSingular, unitPlural, pad = false) {
  const fmt = (v) => (pad ? pad2(v) : String(v));
  if (field.isWildcard) return `every ${unitSingular}`;
  const step = parseSimpleStep(field.raw);
  if (step) {
    return step === 1 ? `every ${unitSingular}` : `every ${step} ${unitPlural}`;
  }
  const vals = field.values;
  if (vals.length === 1) {
    return `${unitSingular} ${fmt(vals[0])}`;
  }
  if (isContiguousRange(vals)) {
    return `${unitPlural} ${fmt(vals[0])} through ${fmt(vals[vals.length - 1])}`;
  }
  return `${unitPlural} ${joinEnglishList(vals.map(fmt))}`;
}

/**
 * Translate any valid 5-field, 6-field, or @macro cron expression into crisp plain English.
 */
function explainCron(expr) {
  const parsed = parseCron(expr);
  const { second, minute, hour, dom, month, dow } = parsed.fields;
  const allDatesWildcard = !parsed.domRestricted && !parsed.dowRestricted && month.isWildcard;

  let timePart = "";
  const secStep = parsed.hasSeconds ? parseSimpleStep(second.raw) : null;
  const minStep = parseSimpleStep(minute.raw);
  const hourStep = parseSimpleStep(hour.raw);

  if (parsed.hasSeconds && second.isWildcard && minute.isWildcard && hour.isWildcard) {
    timePart = "Every second";
  } else if (parsed.hasSeconds && secStep && minute.isWildcard && hour.isWildcard) {
    timePart = secStep === 1 ? "Every second" : `Every ${secStep} seconds`;
  } else if ((!parsed.hasSeconds || (second.values.length === 1 && second.values[0] === 0)) && minute.isWildcard && hour.isWildcard) {
    timePart = "Every minute";
  } else if ((!parsed.hasSeconds || (second.values.length === 1 && second.values[0] === 0)) && minStep && hour.isWildcard) {
    timePart = minStep === 1 ? "Every minute" : `Every ${minStep} minutes`;
  } else if (
    (!parsed.hasSeconds || (second.values.length === 1 && second.values[0] === 0)) &&
    minute.values.length === 1 &&
    hour.isWildcard
  ) {
    timePart = minute.values[0] === 0
      ? "Every hour at :00"
      : `Every hour at :${pad2(minute.values[0])}`;
  } else if (
    (!parsed.hasSeconds || (second.values.length === 1 && second.values[0] === 0)) &&
    minute.values.length === 1 &&
    hourStep &&
    hourStep > 1
  ) {
    timePart = `Every ${hourStep} hours at :${pad2(minute.values[0])}`;
  } else if (minute.values.length === 1 && hour.values.length === 1) {
    if (parsed.hasSeconds && !(second.values.length === 1 && second.values[0] === 0)) {
      if (second.values.length === 1) {
        timePart = `At ${pad2(hour.values[0])}:${pad2(minute.values[0])}:${pad2(second.values[0])} UTC`;
      } else {
        timePart = `At ${describeNumericField(second, "second", "seconds", true)} of ${pad2(hour.values[0])}:${pad2(minute.values[0])} UTC`;
      }
    } else {
      timePart = `At ${pad2(hour.values[0])}:${pad2(minute.values[0])} UTC`;
    }
  } else {
    const pieces = [];
    if (parsed.hasSeconds && !(second.values.length === 1 && second.values[0] === 0)) {
      pieces.push(describeNumericField(second, "second", "seconds", true));
    }
    pieces.push(describeNumericField(minute, "minute", "minutes", true));
    if (!hour.isWildcard) {
      pieces.push(`past ${describeNumericField(hour, "hour", "hours", true)} UTC`);
    } else {
      pieces.push("of every hour");
    }
    const combined = pieces.join(", ");
    timePart = combined.charAt(0).toUpperCase() + combined.slice(1);
    if (!timePart.startsWith("Every ") && !timePart.startsWith("At ")) {
      timePart = `At ${timePart.charAt(0).toLowerCase()}${timePart.slice(1)}`;
    }
  }

  if (allDatesWildcard) {
    if (timePart.startsWith("At ") && timePart.includes(":") && !timePart.includes("every hour")) {
      return `${timePart} every day`;
    }
    return timePart;
  }

  const monthDesc = describeMonthValues(month);
  let datePart = "";

  if (parsed.usesOrSemantics) {
    const domPhrase = `on ${describeDomValues(dom)} of ${month.isWildcard ? "every month" : monthDesc}`;
    const dowPhrase = describeDowValues(dow);
    datePart = `${domPhrase} or ${dowPhrase}`;
    if (!month.isWildcard) {
      datePart = `${domPhrase} or ${dowPhrase} in ${monthDesc}`;
    }
  } else if (parsed.domRestricted) {
    const domDesc = describeDomValues(dom);
    if (domDesc.startsWith("every ")) {
      datePart = month.isWildcard ? domDesc : `${domDesc} in ${monthDesc}`;
    } else {
      datePart = `on ${domDesc} of ${month.isWildcard ? "every month" : monthDesc}`;
    }
  } else if (parsed.dowRestricted) {
    const dowDesc = describeDowValues(dow);
    datePart = month.isWildcard ? dowDesc : `${dowDesc} in ${monthDesc}`;
  } else if (!month.isWildcard) {
    datePart = monthDesc.startsWith("every ") ? monthDesc : `in ${monthDesc}`;
  }

  return datePart ? `${timePart} ${datePart}` : timePart;
}

function formatRelativeDuration(diffMs) {
  const totalSec = Math.max(0, Math.round(diffMs / 1000));
  if (totalSec < 60) return `in ${totalSec}s`;
  const totalMin = Math.floor(totalSec / 60);
  const remSec = totalSec % 60;
  if (totalMin < 60) {
    return remSec > 0 && totalMin < 5 ? `in ${totalMin}m ${remSec}s` : `in ${totalMin}m`;
  }
  const totalHours = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  if (totalHours < 24) {
    return remMin > 0 ? `in ${totalHours}h ${remMin}m` : `in ${totalHours}h`;
  }
  const totalDays = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (totalDays < 365) {
    return remHours > 0 ? `in ${totalDays}d ${remHours}h` : `in ${totalDays}d`;
  }
  const years = Math.floor(totalDays / 365);
  const remDays = totalDays % 365;
  return remDays > 0 ? `in ${years}y ${remDays}d` : `in ${years}y`;
}

function buildTimeZoneFormatter(timeZone) {
  const tz = String(timeZone || "UTC").trim() || "UTC";
  try {
    return {
      timeZone: tz,
      formatter: new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        weekday: "short",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
        timeZoneName: "short"
      })
    };
  } catch {
    throw new Error(`Unsupported IANA timeZone: "${tz}".`);
  }
}

function formatDateInTimeZone(date, formatter) {
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value])
  );
  const tzLabel = parts.timeZoneName ? ` ${parts.timeZoneName}` : "";
  return `${parts.weekday}, ${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}${tzLabel}`;
}

function findFirstAtOrAfter(sortedArr, target) {
  for (let i = 0; i < sortedArr.length; i++) {
    if (sortedArr[i] >= target) return sortedArr[i];
  }
  return null;
}

function daysInUtcMonth(year, month1To12) {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

/**
 * Compute the next N execution times for a cron expression (UTC evaluation, formatted in UTC + IANA TZ).
 */
function getNextRuns(expr, options = {}) {
  const parsed = parseCron(expr);
  const rawCount = options.count === undefined ? 10 : Number(options.count);
  if (!Number.isInteger(rawCount) || rawCount < 1 || rawCount > 100) {
    throw new Error("count must be an integer between 1 and 100.");
  }

  const fromDate = options.fromDate !== undefined ? new Date(options.fromDate) : new Date();
  if (Number.isNaN(fromDate.getTime())) {
    throw new Error("Invalid fromDate provided.");
  }

  const { timeZone, formatter } = buildTimeZoneFormatter(options.timeZone || "UTC");
  const { second, minute, hour, dom, month, dow } = parsed.fields;
  const domSet = new Set(dom.values);
  const dowSet = new Set(dow.values);

  // Strictly after fromDate: next whole second (6-field) or next whole minute (5-field)
  const stepBaseMs = parsed.hasSeconds ? 1000 : 60000;
  const startMs = Math.floor(fromDate.getTime() / stepBaseMs) * stepBaseMs + stepBaseMs;
  const start = new Date(startMs);

  let year = start.getUTCFullYear();
  let mo = start.getUTCMonth() + 1;
  let day = start.getUTCDate();
  let hr = start.getUTCHours();
  let min = start.getUTCMinutes();
  let sec = parsed.hasSeconds ? start.getUTCSeconds() : 0;

  const maxYear = year + 100;
  const runs = [];
  let guard = 0;
  const maxIterations = 500000;

  while (runs.length < rawCount && year <= maxYear && guard < maxIterations) {
    guard++;

    // 1. Month match
    const nextMo = findFirstAtOrAfter(month.values, mo);
    if (nextMo === null) {
      year++;
      mo = month.values[0];
      day = 1;
      hr = 0;
      min = 0;
      sec = 0;
      continue;
    }
    if (nextMo !== mo) {
      mo = nextMo;
      day = 1;
      hr = 0;
      min = 0;
      sec = 0;
    }

    // 2. Day match (honoring standard cron DOM OR DOW semantics when both are restricted)
    const maxDay = daysInUtcMonth(year, mo);
    if (day > maxDay) {
      mo++;
      day = 1;
      hr = 0;
      min = 0;
      sec = 0;
      if (mo > 12) {
        year++;
        mo = 1;
      }
      continue;
    }

    const dowVal = new Date(Date.UTC(year, mo - 1, day)).getUTCDay();
    const domMatch = domSet.has(day);
    const dowMatch = dowSet.has(dowVal);
    const dayOk = parsed.usesOrSemantics
      ? (domMatch || dowMatch)
      : parsed.domRestricted
        ? domMatch
        : parsed.dowRestricted
          ? dowMatch
          : true;

    if (!dayOk) {
      day++;
      hr = 0;
      min = 0;
      sec = 0;
      if (day > maxDay) {
        mo++;
        day = 1;
        if (mo > 12) {
          year++;
          mo = 1;
        }
      }
      continue;
    }

    // 3. Hour match
    const nextHr = findFirstAtOrAfter(hour.values, hr);
    if (nextHr === null) {
      day++;
      hr = 0;
      min = 0;
      sec = 0;
      if (day > maxDay) {
        mo++;
        day = 1;
        if (mo > 12) {
          year++;
          mo = 1;
        }
      }
      continue;
    }
    if (nextHr !== hr) {
      hr = nextHr;
      min = 0;
      sec = 0;
    }

    // 4. Minute match
    const nextMin = findFirstAtOrAfter(minute.values, min);
    if (nextMin === null) {
      hr++;
      min = 0;
      sec = 0;
      if (hr > 23) {
        day++;
        hr = 0;
        if (day > maxDay) {
          mo++;
          day = 1;
          if (mo > 12) {
            year++;
            mo = 1;
          }
        }
      }
      continue;
    }
    if (nextMin !== min) {
      min = nextMin;
      sec = 0;
    }

    // 5. Second match
    const nextSec = findFirstAtOrAfter(second.values, sec);
    if (nextSec === null) {
      min++;
      sec = 0;
      if (min > 59) {
        hr++;
        min = 0;
        if (hr > 23) {
          day++;
          hr = 0;
          if (day > maxDay) {
            mo++;
            day = 1;
            if (mo > 12) {
              year++;
              mo = 1;
            }
          }
        }
      }
      continue;
    }
    sec = nextSec;

    // Match found!
    const runDate = new Date(Date.UTC(year, mo - 1, day, hr, min, sec));
    runs.push({
      index: runs.length + 1,
      isoUtc: runDate.toISOString(),
      epochMs: runDate.getTime(),
      timeZone,
      formatted: formatDateInTimeZone(runDate, formatter),
      relative: formatRelativeDuration(runDate.getTime() - fromDate.getTime())
    });

    // Advance cursor by smallest unit (1s for 6-field, 1m for 5-field)
    const nextCursor = new Date(runDate.getTime() + stepBaseMs);
    year = nextCursor.getUTCFullYear();
    mo = nextCursor.getUTCMonth() + 1;
    day = nextCursor.getUTCDate();
    hr = nextCursor.getUTCHours();
    min = nextCursor.getUTCMinutes();
    sec = parsed.hasSeconds ? nextCursor.getUTCSeconds() : 0;
  }

  const impossible = runs.length === 0;
  const note = impossible
    ? "No matching calendar dates exist within the next 100 years (for example, February 30/31 or April 31)."
    : null;

  return {
    expression: parsed.expression,
    canonical: parsed.canonical,
    hasSeconds: parsed.hasSeconds,
    timeZone,
    fromIso: fromDate.toISOString(),
    countRequested: rawCount,
    runs,
    impossible,
    note
  };
}

function estimateIntervalSeconds(expr, fromDate = new Date("2026-01-01T00:00:00Z")) {
  const res = getNextRuns(expr, { count: 2, fromDate, timeZone: "UTC" });
  if (res.runs.length < 2) return null;
  return Math.max(1, Math.round((res.runs[1].epochMs - res.runs[0].epochMs) / 1000));
}

/**
 * Production footgun linter for cron schedules.
 */
function lintCron(expr) {
  const parsed = parseCron(expr);
  const { second, minute, hour, dom, month, dow } = parsed.fields;
  const warnings = [];

  // 1. Every-second or every-minute high-frequency schedule
  if (
    parsed.hasSeconds &&
    second.values.length === 60 &&
    minute.values.length === 60 &&
    hour.values.length === 24 &&
    !parsed.domRestricted &&
    !parsed.dowRestricted &&
    month.isWildcard
  ) {
    warnings.push({
      code: "EVERY_SECOND_HIGH_FREQ",
      severity: "warn",
      title: "Runs every second (~2,592,000x/month)",
      message: "Firing every second creates ~2.59M executions/month and high risk of overlapping jobs or rate-limit exhaustion.",
      suggestion: "Confirm overlap protection (locking/concurrencyPolicy: Forbid) or increase the interval."
    });
  } else if (
    minute.values.length === 60 &&
    hour.values.length === 24 &&
    !parsed.domRestricted &&
    !parsed.dowRestricted &&
    month.isWildcard
  ) {
    warnings.push({
      code: "EVERY_MINUTE_HIGH_FREQ",
      severity: "warn",
      title: "Runs every minute (~43,200x/month)",
      message: "Running every minute produces ~43,200 invocations/month. Slow jobs can pile up and overlap.",
      suggestion: "Use a concurrency lock (e.g. Kubernetes concurrencyPolicy: Forbid or flock) or widen to */5."
    });
  }

  // 2. Both DOM and DOW restricted -> standard cron OR semantics
  if (parsed.usesOrSemantics) {
    warnings.push({
      code: "DOM_DOW_OR_SEMANTICS",
      severity: "warn",
      title: "Both Day-of-Month and Day-of-Week restricted (OR, not AND)",
      message: "In standard Vixie/POSIX/K8s/GitHub Actions cron, specifying both day-of-month and day-of-week triggers when EITHER matches (logical OR), not both.",
      suggestion: "If you want AND (e.g. 'first Monday' or 'Friday the 13th'), restrict one field and guard the other inside your script."
    });
  }

  // 3. Calendar date validity (Feb 29 / Feb 30 / Feb 31 / 30-day months with 31)
  if (parsed.domRestricted) {
    const possibleInAnyMonth = month.values.some((m) =>
      dom.values.some((d) => d <= MONTH_MAX_DAYS[m])
    );
    if (!possibleInAnyMonth && !parsed.dowRestricted) {
      warnings.push({
        code: "IMPOSSIBLE_CALENDAR_DATE",
        severity: "error",
        title: "Impossible calendar date — schedule will never run",
        message: `Day-of-month "${dom.raw}" never occurs in selected month(s) "${month.raw}" (e.g. Feb 30/31 or Apr 31).`,
        suggestion: "Adjust the day-of-month to a valid date for the selected month(s)."
      });
    } else {
      // Feb 29 leap-year check
      const febIncluded = month.values.includes(2);
      const onlyFeb29 =
        month.values.length === 1 &&
        month.values[0] === 2 &&
        dom.values.length === 1 &&
        dom.values[0] === 29;

      if (onlyFeb29) {
        warnings.push({
          code: "LEAP_DAY_ONLY",
          severity: "warn",
          title: "Feb 29 only runs on leap years",
          message: "This schedule only executes once every 4 years (and skips non-leap century years such as 2100).",
          suggestion: "Use day 28 or an end-of-month guard script if you intend an annual February run."
        });
      } else if (febIncluded && (dom.values.includes(30) || dom.values.includes(31)) && month.values.length === 1) {
        warnings.push({
          code: "FEB_INVALID_DAY",
          severity: "error",
          title: "February never has day 30 or 31",
          message: `Selected day(s) in "${dom.raw}" include days that do not exist in February.`,
          suggestion: "Limit February day-of-month to 1-28 (or 29 for leap years)."
        });
      }

      // Day 31 skips 5 months/year
      if (dom.values.includes(31)) {
        const skippedMonths = month.values.filter((m) => MONTH_MAX_DAYS[m] < 31);
        if (skippedMonths.length > 0) {
          const names = skippedMonths.map((m) => MONTH_SHORT[m - 1]).join(", ");
          warnings.push({
            code: "DAY_31_SKIPS_MONTHS",
            severity: "warn",
            title: `Day 31 skips ${skippedMonths.length} month${skippedMonths.length === 1 ? "" : "s"}/year`,
            message: `Day 31 does not exist in ${names}. Jobs expecting a monthly end-of-month run will be silently skipped in those months.`,
            suggestion: "Run on day 1 at 00:00 or run daily on days 28-31 with a tomorrow-is-day-1 check."
          });
        }
      } else if (febIncluded && (dom.values.includes(29) || dom.values.includes(30)) && !onlyFeb29) {
        warnings.push({
          code: "DAY_29_30_SKIPS_FEB",
          severity: "info",
          title: "Day 29/30 skips February in non-leap (or all) years",
          message: "February only has 28 days (29 in leap years), so schedules pinned to day 29 or 30 will skip February.",
          suggestion: "Use day 28 or day 1 for guaranteed 12 runs/year."
        });
      }
    }
  }

  // 4. Day-of-week 7 portability
  if (parsed.hasDowSeven) {
    warnings.push({
      code: "DOW_SEVEN_PORTABILITY",
      severity: "warn",
      title: "Day-of-week '7' for Sunday has cross-platform portability quirks",
      message: "While Linux Vixie cron, Kubernetes, and GitHub Actions accept both 0 and 7 for Sunday, other schedulers (AWS EventBridge, Quartz, BusyBox) reject 7 or number Sunday as 1.",
      suggestion: "Prefer '0' or 'SUN' for maximum portability across schedulers."
    });
  }

  // 5. 6-field portability
  if (parsed.hasSeconds) {
    warnings.push({
      code: "SIX_FIELD_PORTABILITY",
      severity: "info",
      title: "6-field (seconds) syntax is non-standard in 5-field runners",
      message: "GitHub Actions, Kubernetes CronJob, Cloudflare Workers, and standard Linux crontab only support 5-field cron (minute granularity).",
      suggestion: "Use systemd timers, Quartz/Spring, or drop the seconds field for 5-field platforms."
    });
  }

  // 6. GitHub Actions minimum 5-minute interval hint
  const estSec = estimateIntervalSeconds(parsed.canonical);
  if (estSec !== null && estSec < 300 && !warnings.some((w) => w.code === "EVERY_SECOND_HIGH_FREQ")) {
    warnings.push({
      code: "GITHUB_ACTIONS_MIN_INTERVAL",
      severity: "info",
      title: "Interval is under 5 minutes (GitHub Actions minimum)",
      message: `Estimated interval is ${estSec}s. GitHub Actions enforces a 5-minute minimum schedule cadence and may drop or delay sub-5m triggers.`,
      suggestion: "Use Kubernetes CronJob, Cloudflare Workers Cron Triggers, or systemd timers for sub-5-minute cadences."
    });
  }

  return {
    valid: true,
    expression: parsed.expression,
    canonical: parsed.canonical,
    warningCount: warnings.length,
    warnings
  };
}

function cronFieldToSystemd(raw, isMonthOrDom = false) {
  if (raw === "*") return "*";
  return raw
    .split(",")
    .map((part) => {
      const [base, step] = part.split("/");
      let convertedBase = base;
      if (base.includes("-")) {
        convertedBase = base.replace("-", "..");
      }
      if (isMonthOrDom && /^\d+$/.test(convertedBase)) {
        convertedBase = pad2(Number.parseInt(convertedBase, 10));
      }
      return step ? `${convertedBase}/${step}` : convertedBase;
    })
    .join(",");
}

function cronToSystemdOnCalendar(parsed) {
  const { second, minute, hour, dom, month, dow } = parsed.fields;
  const secPart = parsed.hasSeconds ? cronFieldToSystemd(second.raw) : "00";
  const minPart = cronFieldToSystemd(minute.raw);
  const hourPart = cronFieldToSystemd(hour.raw);
  const domPart = cronFieldToSystemd(dom.raw, true);
  const monthPart = cronFieldToSystemd(month.raw, true);

  const timeExpr = `${hourPart}:${minPart}:${secPart}`;
  const dateExpr = `*-${monthPart}-${domPart}`;

  if (parsed.dowRestricted) {
    const dowNames = dow.values.map((d) => {
      const short = DOW_SHORT[d];
      return short.charAt(0) + short.slice(1).toLowerCase();
    });
    const dowPrefix = dowNames.join(",");
    if (parsed.usesOrSemantics) {
      // systemd ANDs weekday + date in a single OnCalendar line; emit two lines to preserve cron OR!
      return [
        `OnCalendar=${dateExpr} ${timeExpr}`,
        `OnCalendar=${dowPrefix} *-${monthPart}-* ${timeExpr}`
      ];
    }
    return [`OnCalendar=${dowPrefix} ${dateExpr} ${timeExpr}`];
  }

  return [`OnCalendar=${dateExpr} ${timeExpr}`];
}

/**
 * Export copy-ready config snippets for 6 platforms:
 * GitHub Actions, Kubernetes CronJob, Cloudflare Workers, Linux crontab, systemd .timer, Dead Man's Switch curl wrapper.
 */
function exportPlatformSnippets(expr, jobName = "scheduled-job", options = {}) {
  const parsed = parseCron(expr);
  const cleanJobName = String(jobName || "scheduled-job").trim() || "scheduled-job";
  const slug = sanitizeSlug(cleanJobName, "scheduled-job");
  const heartbeatSlug = sanitizeSlug(options.heartbeatSlug || slug, slug);
  const explanation = explainCron(parsed.expression);
  const fiveField = parsed.fiveField;
  const secondsNote = parsed.hasSeconds
    ? "# Note: 6-field seconds expression trimmed to 5-field for this platform's cron parser.\n"
    : "";

  const githubActions = [
    `# ${explanation}`,
    secondsNote ? secondsNote.trimEnd() : null,
    `name: ${cleanJobName}`,
    "",
    "on:",
    "  schedule:",
    `    - cron: '${fiveField}'`,
    "  workflow_dispatch:",
    "",
    "jobs:",
    `  ${slug.replace(/-/g, "_")}:`,
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 15",
    "    steps:",
    "      - uses: actions/checkout@v4",
    "      - name: Run scheduled task",
    `        run: ./scripts/${slug}.sh`
  ].filter((line) => line !== null).join("\n");

  const kubernetes = [
    `# ${explanation}`,
    secondsNote ? secondsNote.trimEnd() : null,
    "apiVersion: batch/v1",
    "kind: CronJob",
    "metadata:",
    `  name: ${slug}`,
    "spec:",
    `  schedule: "${fiveField}"`,
    '  timeZone: "Etc/UTC"',
    "  concurrencyPolicy: Forbid",
    "  successfulJobsHistoryLimit: 3",
    "  failedJobsHistoryLimit: 3",
    "  jobTemplate:",
    "    spec:",
    "      backoffLimit: 1",
    "      template:",
    "        spec:",
    "          restartPolicy: OnFailure",
    "          containers:",
    `            - name: ${slug}`,
    `              image: ghcr.io/your-org/${slug}:latest`,
    `              command: ["/bin/sh", "-c", "./run-${slug}.sh"]`
  ].filter((line) => line !== null).join("\n");

  const cloudflareWorkers = [
    `# ${explanation}`,
    secondsNote ? secondsNote.trimEnd() : null,
    `name = "${slug}"`,
    'main = "src/index.js"',
    'compatibility_date = "2026-01-01"',
    "",
    "[triggers]",
    `crons = ["${fiveField}"]`,
    "",
    "# Handler in src/index.js:",
    "# export default { async scheduled(event, env, ctx) { /* ... */ } };"
  ].filter((line) => line !== null).join("\n");

  const crontab = [
    `# ${cleanJobName} — ${explanation}`,
    secondsNote ? secondsNote.trimEnd() : null,
    "SHELL=/bin/bash",
    "PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
    `${fiveField} /usr/local/bin/${slug}.sh >> /var/log/${slug}.log 2>&1`
  ].filter((line) => line !== null).join("\n");

  const onCalendarLines = cronToSystemdOnCalendar(parsed);
  const systemd = [
    `# /etc/systemd/system/${slug}.timer`,
    `# ${explanation}`,
    "[Unit]",
    `Description=${cleanJobName} timer`,
    "",
    "[Timer]",
    ...onCalendarLines,
    "Persistent=true",
    "AccuracySec=1s",
    `Unit=${slug}.service`,
    "",
    "[Install]",
    "WantedBy=timers.target"
  ].join("\n");

  const pingUrl = `${HEARTBEAT_BASE_URL}/ping/${heartbeatSlug}`;
  const deadManSwitch = [
    "#!/usr/bin/env bash",
    `# Dead Man's Switch heartbeat wrapper for: ${cleanJobName} (${parsed.expression})`,
    `# Alerts via ${HEARTBEAT_BASE_URL} if the scheduled run is missed or exits non-zero.`,
    "set -euo pipefail",
    "",
    `PING_URL="\${HEARTBEAT_PING_URL:-${pingUrl}}"`,
    "",
    `if /usr/local/bin/${slug}.sh; then`,
    '  curl -fsS -m 10 --retry 3 "$PING_URL" >/dev/null',
    "else",
    "  EXIT_CODE=$?",
    '  curl -fsS -m 10 --retry 2 "${PING_URL}/fail" >/dev/null || true',
    '  exit "$EXIT_CODE"',
    "fi",
    "",
    "# One-liner for crontab:",
    `# ${fiveField} /usr/local/bin/${slug}.sh && curl -fsS -m 10 --retry 3 ${pingUrl} >/dev/null`
  ].join("\n");

  const platforms = [
    {
      id: "githubActions",
      title: "GitHub Actions YAML",
      filename: `.github/workflows/${slug}.yml`,
      language: "yaml",
      snippet: githubActions
    },
    {
      id: "kubernetes",
      title: "Kubernetes CronJob YAML",
      filename: `k8s/${slug}-cronjob.yaml`,
      language: "yaml",
      snippet: kubernetes
    },
    {
      id: "cloudflareWorkers",
      title: "Cloudflare Workers wrangler.toml",
      filename: "wrangler.toml",
      language: "toml",
      snippet: cloudflareWorkers
    },
    {
      id: "crontab",
      title: "Linux crontab",
      filename: "crontab",
      language: "shell",
      snippet: crontab
    },
    {
      id: "systemd",
      title: "systemd .timer",
      filename: `${slug}.timer`,
      language: "ini",
      snippet: systemd
    },
    {
      id: "deadManSwitch",
      title: "Dead Man's Switch curl Wrapper",
      filename: `${slug}-heartbeat.sh`,
      language: "shell",
      snippet: deadManSwitch
    }
  ];

  const byId = Object.fromEntries(platforms.map((p) => [p.id, p]));

  return {
    expression: parsed.expression,
    canonical: parsed.canonical,
    fiveField,
    hasSeconds: parsed.hasSeconds,
    jobName: cleanJobName,
    slug,
    heartbeatSlug,
    explanation,
    platforms,
    byId
  };
}

function validateProApiKey(apiKey) {
  const clean = String(apiKey || "").trim();
  if (!/^mcpw_[A-Za-z0-9_-]{12,128}$/.test(clean)) {
    throw new Error("Pro API key must start with 'mcpw_' (get one at monitor.monis.dpdns.org/#pro).");
  }
  return clean;
}

function isSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function sanitizeExternalUrl(rawUrl) {
  if (!isSafeExternalUrl(rawUrl)) {
    throw new Error("Only valid https:// URLs are permitted.");
  }
  return new URL(rawUrl.trim()).toString();
}

function validateHttpsUrl(url, label = "URL") {
  const raw = String(url || "").trim();
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid ${label}: "${raw}".`);
  }
  if (parsed.protocol !== "https:" || !parsed.hostname) {
    throw new Error(`${label} must use https://.`);
  }
  return parsed.toString();
}

function buildHeartbeatCheckoutUrl(options = {}) {
  const chain = PRO_CHECKOUT_CHAINS.has(String(options.chain || "").trim().toLowerCase())
    ? String(options.chain).trim().toLowerCase()
    : "base";
  const plan = PRO_CHECKOUT_PLANS.has(String(options.plan || "").trim().toLowerCase())
    ? String(options.plan).trim().toLowerCase()
    : "30d";
  const params = new URLSearchParams({
    payChain: chain,
    payPlan: plan,
    payIntent: String(options.intentId || "ide_handoff").trim() || "ide_handoff"
  });
  if (options.microAmount !== undefined && options.microAmount !== null && String(options.microAmount).trim()) {
    params.set("payMicros", String(options.microAmount).trim());
  }
  if (options.receiver && String(options.receiver).trim()) {
    params.set("payTo", String(options.receiver).trim());
  }
  if (options.amountUsdc && String(options.amountUsdc).trim()) {
    params.set("payAmount", String(options.amountUsdc).trim());
  }
  return sanitizeExternalUrl(`${HEARTBEAT_BASE_URL}/?${params.toString()}`);
}

function buildConversionLinks() {
  return Object.freeze([
    Object.freeze({
      id: "moni-watch-cloud",
      label: "Moni Watch Cloud Cron & MCP Monitor",
      url: sanitizeExternalUrl(COMPANION_LINKS.moniWatchCloud)
    }),
    Object.freeze({
      id: "moni-watch-pro",
      label: "Moni Watch Pro (mcpw_)",
      url: sanitizeExternalUrl(COMPANION_LINKS.moniWatchPro)
    }),
    Object.freeze({
      id: "cron-evaluator-online",
      label: "Online Cron Expression Evaluator",
      url: sanitizeExternalUrl(COMPANION_LINKS.cronEvaluatorOnline)
    }),
    Object.freeze({
      id: "moni-devtools",
      label: "Moni DevTools",
      url: sanitizeExternalUrl(COMPANION_LINKS.moniTools)
    }),
    Object.freeze({
      id: "moni-ecosystem-hub",
      label: "Moni Agent Ecosystem Hub",
      url: sanitizeExternalUrl(COMPANION_LINKS.moniHub)
    })
  ]);
}

function validateHeartbeatSlug(slug) {
  const clean = String(slug || "").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{1,80}$/.test(clean)) {
    throw new Error("Heartbeat slug must be 2-81 chars (letters, digits, '-', '_').");
  }
  return clean;
}

async function heartbeatApiRequest(endpointPath, options = {}) {
  const baseUrl = String(options.baseUrl || HEARTBEAT_BASE_URL).replace(/\/+$/, "");
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    throw new Error("Fetch API is unavailable in this runtime.");
  }
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 12000;
  const headers = {
    Accept: "application/json"
  };
  if (options.apiKey !== undefined && options.apiKey !== null && options.apiKey !== "") {
    const cleanKey = validateProApiKey(options.apiKey);
    headers.Authorization = `Bearer ${cleanKey}`;
  }
  let body;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const res = await fetchImpl(`${baseUrl}${endpointPath}`, {
      method: options.method || "GET",
      headers,
      body,
      signal: controller.signal
    });
    const latencyMs = Date.now() - started;
    const rawText = await res.text();
    let parsed = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = rawText ? { text: rawText } : null;
    }
    if (!res.ok) {
      const errMsg =
        (parsed && parsed.error && parsed.error.message) ||
        (parsed && typeof parsed.error === "string" && parsed.error) ||
        (parsed && typeof parsed.message === "string" && parsed.message) ||
        `HTTP ${res.status}: ${rawText.slice(0, 180)}`;
      throw new Error(errMsg);
    }
    return { status: res.status, latencyMs, data: parsed };
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new Error(`Heartbeat Monitor request timed out after ${timeoutMs}ms.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function listHeartbeats(apiKey, options = {}) {
  const cleanKey = validateProApiKey(apiKey);
  const res = await heartbeatApiRequest("/api/heartbeats", {
    method: "GET",
    apiKey: cleanKey,
    baseUrl: options.baseUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs
  });
  return res.data;
}

async function createHeartbeat(apiKey, config, options = {}) {
  const cleanKey = validateProApiKey(apiKey);
  const cfg = config && typeof config === "object" ? config : {};
  const name = String(cfg.name || "").trim();
  if (!name) {
    throw new Error("Heartbeat monitor name is required.");
  }

  let cronExpression = String(cfg.cronExpression || "").trim();
  let derivedInterval = null;
  if (cronExpression) {
    const parsed = parseCron(cronExpression);
    cronExpression = parsed.expression;
    derivedInterval = estimateIntervalSeconds(parsed.canonical);
  }

  const expectedIntervalSec = Number(cfg.expectedIntervalSec) > 0
    ? Math.round(Number(cfg.expectedIntervalSec))
    : (derivedInterval || 3600);

  const gracePeriodSec = Number(cfg.gracePeriodSec) >= 0 && cfg.gracePeriodSec !== "" && cfg.gracePeriodSec !== undefined
    ? Math.round(Number(cfg.gracePeriodSec))
    : 300;

  const webhookUrl = String(cfg.webhookUrl || "").trim();
  const cleanWebhook = webhookUrl ? validateHttpsUrl(webhookUrl, "Webhook URL") : "";
  const timeZone = String(cfg.timeZone || "UTC").trim() || "UTC";
  buildTimeZoneFormatter(timeZone);

  const payload = {
    name,
    cronExpression: cronExpression || undefined,
    expectedIntervalSec,
    gracePeriodSec,
    webhookUrl: cleanWebhook,
    timeZone
  };

  const res = await heartbeatApiRequest("/api/heartbeats", {
    method: "POST",
    apiKey: cleanKey,
    body: payload,
    baseUrl: options.baseUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs
  });
  return res.data;
}

async function deleteHeartbeat(apiKey, heartbeatId, options = {}) {
  const cleanKey = validateProApiKey(apiKey);
  const id = String(heartbeatId || "").trim();
  if (!id) {
    throw new Error("Heartbeat monitor ID is required.");
  }
  const res = await heartbeatApiRequest(`/api/heartbeats/${encodeURIComponent(id)}`, {
    method: "DELETE",
    apiKey: cleanKey,
    baseUrl: options.baseUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs
  });
  return res.data;
}

async function sendTestPing(slug, options = {}) {
  const cleanSlug = validateHeartbeatSlug(slug);
  const baseUrl = String(options.baseUrl || HEARTBEAT_BASE_URL).replace(/\/+$/, "");
  const suffix = options.fail ? "/fail" : "";
  const endpointPath = `/ping/${encodeURIComponent(cleanSlug)}${suffix}`;
  const method = options.method === "GET" ? "GET" : "POST";
  const body = method === "POST"
    ? {
        source: "cron-heartbeat-devkit",
        status: options.fail ? "fail" : "ok",
        message: options.message ? String(options.message) : "Manual test ping from Cron, Schedule & Heartbeat DevKit"
      }
    : undefined;

  const res = await heartbeatApiRequest(endpointPath, {
    method,
    apiKey: options.apiKey,
    body,
    baseUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs
  });

  return {
    ok: true,
    slug: cleanSlug,
    pingUrl: `${baseUrl}${endpointPath}`,
    status: res.status,
    latencyMs: res.latencyMs,
    data: res.data
  };
}

async function createProCheckout({ baseUrl, chain, plan = "30d", payerAddress, fetchImpl, timeoutMs } = {}) {
  const cleanChain = String(chain || "").trim().toLowerCase();
  if (!PRO_CHECKOUT_CHAINS.has(cleanChain)) {
    throw new Error('Chain must be "base", "arbitrum", or "solana".');
  }
  const cleanPlan = String(plan || "30d").trim().toLowerCase();
  if (!PRO_CHECKOUT_PLANS.has(cleanPlan)) {
    throw new Error('Plan must be "7d", "30d", or "90d".');
  }
  const body = { chain: cleanChain, plan: cleanPlan };
  const cleanPayer = String(payerAddress || "").trim();
  if (cleanPayer) {
    if ((cleanChain === "base" || cleanChain === "arbitrum") && !/^0x[0-9a-fA-F]{40}$/.test(cleanPayer)) {
      throw new Error("Wallet address must be a 42-character 0x... EVM address.");
    }
    if (cleanChain === "solana" && !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(cleanPayer)) {
      throw new Error("Solana wallet address must be a valid Base58 public key.");
    }
    body.payerAddress = cleanPayer;
  }
  const res = await heartbeatApiRequest("/api/pro/checkout", {
    method: "POST",
    body,
    baseUrl,
    fetchImpl,
    timeoutMs
  });
  return res.data;
}

async function activateProCheckout({ baseUrl, intentId, claimSecret, txHash, fetchImpl, timeoutMs } = {}) {
  const cleanIntentId = String(intentId || "").trim();
  const cleanClaimSecret = String(claimSecret || "").trim();
  const cleanTxHash = String(txHash || "").trim();
  if (!cleanIntentId || !cleanClaimSecret) {
    throw new Error("Generate an exact USDC quote (Step 1) before activating.");
  }
  if (!cleanTxHash) {
    throw new Error("Paste your on-chain txHash / transaction signature.");
  }
  const res = await heartbeatApiRequest("/api/pro/activate", {
    method: "POST",
    body: {
      intentId: cleanIntentId,
      claimSecret: cleanClaimSecret,
      txHash: cleanTxHash
    },
    baseUrl,
    fetchImpl,
    timeoutMs
  });
  return res.data;
}

async function getProStatus({ baseUrl, apiKey, fetchImpl, timeoutMs } = {}) {
  const cleanKey = validateProApiKey(apiKey);
  const res = await heartbeatApiRequest("/api/pro/status", {
    method: "GET",
    apiKey: cleanKey,
    baseUrl,
    fetchImpl,
    timeoutMs
  });
  return res.data;
}

module.exports = {
  HEARTBEAT_BASE_URL,
  HEARTBEAT_PRO_URL,
  SUPPORTED_TIMEZONES,
  CRON_MACROS,
  MONTH_SHORT,
  MONTH_FULL,
  DOW_SHORT,
  DOW_FULL,
  PRESET_SCHEDULES,
  sanitizeSlug,
  extractCronFromSelection,
  parseCron,
  explainCron,
  getNextRuns,
  estimateIntervalSeconds,
  lintCron,
  exportPlatformSnippets,
  validateProApiKey,
  isSafeExternalUrl,
  sanitizeExternalUrl,
  validateHttpsUrl,
  buildHeartbeatCheckoutUrl,
  buildConversionLinks,
  validateHeartbeatSlug,
  listHeartbeats,
  createHeartbeat,
  deleteHeartbeat,
  sendTestPing,
  createProCheckout,
  activateProCheckout,
  getProStatus,
  COMPANION_LINKS
};
