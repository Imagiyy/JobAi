import type {
  EmploymentType,
  ExperienceLevel,
  WorkMode,
} from "./types";

export const COLLECTOR_USER_AGENT =
  "JobAI-India-Collector/0.1 (contact: zuwiabrar@gmail.com)";

const CITY_TO_STATE: Array<{ aliases: string[]; city: string; state: string }> = [
  { aliases: ["bengaluru", "bangalore", "blr"], city: "Bengaluru", state: "Karnataka" },
  { aliases: ["mysuru", "mysore"], city: "Mysuru", state: "Karnataka" },
  { aliases: ["mumbai", "bombay", "navi mumbai", "thane"], city: "Mumbai", state: "Maharashtra" },
  { aliases: ["pune"], city: "Pune", state: "Maharashtra" },
  { aliases: ["nagpur"], city: "Nagpur", state: "Maharashtra" },
  { aliases: ["hyderabad", "hyd", "secunderabad"], city: "Hyderabad", state: "Telangana" },
  { aliases: ["chennai", "madras"], city: "Chennai", state: "Tamil Nadu" },
  { aliases: ["coimbatore"], city: "Coimbatore", state: "Tamil Nadu" },
  { aliases: ["gurugram", "gurgaon"], city: "Gurugram", state: "Haryana" },
  { aliases: ["noida", "greater noida"], city: "Noida", state: "Uttar Pradesh" },
  { aliases: ["lucknow"], city: "Lucknow", state: "Uttar Pradesh" },
  { aliases: ["new delhi", "delhi", "delhi ncr", "ncr"], city: "Delhi", state: "Delhi" },
  { aliases: ["faridabad"], city: "Faridabad", state: "Haryana" },
  { aliases: ["kolkata", "calcutta"], city: "Kolkata", state: "West Bengal" },
  { aliases: ["ahmedabad"], city: "Ahmedabad", state: "Gujarat" },
  { aliases: ["surat"], city: "Surat", state: "Gujarat" },
  { aliases: ["jaipur"], city: "Jaipur", state: "Rajasthan" },
  { aliases: ["kochi", "cochin", "ernakulam"], city: "Kochi", state: "Kerala" },
  { aliases: ["thiruvananthapuram", "trivandrum"], city: "Thiruvananthapuram", state: "Kerala" },
  { aliases: ["chandigarh"], city: "Chandigarh", state: "Chandigarh" },
  { aliases: ["indore"], city: "Indore", state: "Madhya Pradesh" },
  { aliases: ["bhopal"], city: "Bhopal", state: "Madhya Pradesh" },
  { aliases: ["bhubaneswar"], city: "Bhubaneswar", state: "Odisha" },
  { aliases: ["patna"], city: "Patna", state: "Bihar" },
  { aliases: ["visakhapatnam", "vizag"], city: "Visakhapatnam", state: "Andhra Pradesh" },
  { aliases: ["guwahati"], city: "Guwahati", state: "Assam" },
];

const INDIAN_STATES = [
  "andhra pradesh",
  "arunachal pradesh",
  "assam",
  "bihar",
  "chhattisgarh",
  "goa",
  "gujarat",
  "haryana",
  "himachal pradesh",
  "jharkhand",
  "karnataka",
  "kerala",
  "madhya pradesh",
  "maharashtra",
  "manipur",
  "meghalaya",
  "mizoram",
  "nagaland",
  "odisha",
  "punjab",
  "rajasthan",
  "sikkim",
  "tamil nadu",
  "telangana",
  "tripura",
  "uttar pradesh",
  "uttarakhand",
  "west bengal",
  "delhi",
  "chandigarh",
  "puducherry",
];

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/&hellip;/gi, "…")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, "—")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 1114112
        ? String.fromCodePoint(code)
        : " ";
    })
    .replace(/&#(\d+);/g, (_, num: string) => {
      const code = Number.parseInt(num, 10);
      return Number.isFinite(code) && code > 0 && code < 1114112
        ? String.fromCodePoint(code)
        : " ";
    });
}

/**
 * Strips all HTML tags, scripts, styles, and collapses whitespace into a safe short plain-text summary.
 */
export function stripHtmlToPlainText(
  input: string | null | undefined,
  maxChars = 500
): string {
  if (!input) return "";

  // Decode first in case an API double-escapes tags like `&lt;div&gt;`.
  const onceDecoded = decodeHtmlEntities(input);
  const noScripts = onceDecoded
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  const noTags = noScripts.replace(/<[^>]+>/g, " ");
  const clean = decodeHtmlEntities(noTags)
    .replace(/\s+/g, " ")
    .trim();

  if (clean.length <= maxChars) return clean;
  const sliced = clean.slice(0, maxChars - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > maxChars * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.trim()}…`;
}

/**
 * Allows only valid http:// or https:// URLs (blocks javascript:, data:, etc.).
 */
export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function parseIndianLocation(
  locationText: string | null | undefined
): { city: string | null; state: string | null } {
  const text = (locationText ?? "").toLowerCase();
  if (!text) return { city: null, state: null };

  for (const entry of CITY_TO_STATE) {
    for (const alias of entry.aliases) {
      const re = new RegExp(`\\b${alias.replace(/\s+/g, "\\s+")}\\b`, "i");
      if (re.test(text)) {
        return { city: entry.city, state: entry.state };
      }
    }
  }

  for (const state of INDIAN_STATES) {
    const re = new RegExp(`\\b${state.replace(/\s+/g, "\\s+")}\\b`, "i");
    if (re.test(text)) {
      const titled = state.replace(/\b\w/g, (c) => c.toUpperCase());
      return { city: null, state: titled };
    }
  }

  return { city: null, state: null };
}

export function isIndiaEligible(
  locationText: string | null | undefined,
  extraRegions: string[] = []
): boolean {
  const combined = [locationText ?? "", ...extraRegions].join(" ").toLowerCase();
  if (!combined.trim()) return false;

  if (/\bindia\b|\bpan[\s-]?india\b/.test(combined)) return true;
  if (parseIndianLocation(combined).city || parseIndianLocation(combined).state) {
    return true;
  }

  // Global/worldwide remote roles accept India-based candidates.
  if (
    /\bworldwide\b|\banywhere\b|\bglobal remote\b|\bremote[\s,-]*global\b|\bapac\b/.test(
      combined
    )
  ) {
    return true;
  }

  return false;
}

export function inferEmploymentType(
  title: string,
  rawType?: string | null,
  summary?: string | null
): EmploymentType {
  const text = `${title} ${rawType ?? ""} ${summary ?? ""}`.toLowerCase();
  const titleAndType = `${title} ${rawType ?? ""}`.toLowerCase();

  if (/\bapprentice(ship)?\b/.test(titleAndType)) return "apprenticeship";
  if (/\bgraduate trainee\b|\bmanagement trainee\b|\bget\b/.test(titleAndType)) {
    return "graduate_trainee";
  }
  if (/\bintern(ship|ships)?\b|\btrainee\b/.test(titleAndType)) return "internship";
  if (/\bfreelanc(e|er|ing)\b/.test(titleAndType)) return "freelance";
  if (/\bpart[\s-]?time\b/.test(titleAndType)) return "part_time";
  if (/\bcontract(or|ual)?\b/.test(titleAndType)) return "contract";
  if (/\bfull[\s-]?time\b/.test(titleAndType)) return "full_time";
  if (/\binternship\b/.test(text) && /\bstipend\b/.test(text)) return "internship";

  return "full_time";
}

export function inferWorkMode(
  locationText: string | null | undefined,
  title: string,
  workplaceHint?: string | null
): WorkMode {
  const text = `${workplaceHint ?? ""} ${locationText ?? ""} ${title}`.toLowerCase();
  if (/\bhybrid\b/.test(text)) return "hybrid";
  if (
    /\bremote\b|\bwork from home\b|\bwfh\b|\banywhere\b|\bworldwide\b/.test(text)
  ) {
    return "remote";
  }
  if (/\bon[\s-]?site\b|\bin[\s-]?office\b|\boffice\b/.test(text)) return "onsite";
  if (parseIndianLocation(locationText).city) return "onsite";
  return "unknown";
}

export function inferExperienceLevel(
  title: string,
  summary?: string | null
): ExperienceLevel {
  const text = `${title} ${summary ?? ""}`.toLowerCase();
  const t = title.toLowerCase();

  if (/\bintern(ship)?\b|\bstudent\b/.test(t)) return "student";
  if (/\bfresher\b|\bentry[\s-]?level\b|\bgraduate trainee\b|\b0[\s-]?[-–to]+[\s-]?1\b/.test(text)) {
    return "fresher";
  }
  if (/\bsenior\b|\bstaff\b|\bprincipal\b|\blead\b|\bdirector\b|\bhead of\b|\bvp\b|\b[5-9]\+\s*years\b|\b1\d\+\s*years\b/.test(t)) {
    return "senior";
  }
  if (/\bjunior\b|\bassociate\b|\bsde[\s-]?1\b|\bsde[\s-]?i\b/.test(t)) {
    return "junior";
  }
  if (/\b[3-5]\+\s*years\b/.test(text)) return "mid";
  if (/\b[1-3]\+\s*years\b/.test(text)) return "junior";
  return "any";
}

export function inferIsUnpaid(text: string): boolean {
  return /\bunpaid\b|\bno stipend\b|\bwithout pay\b|\bvoluntary\b/.test(
    text.toLowerCase()
  );
}

/**
 * Extracts explicit graduation / batch / passout years (e.g., [2025, 2026]) from
 * job title and full plain-text description without matching unrelated years
 * like "founded in 2020" or "FY 2026".
 */
export function extractPassoutYears(
  title: string,
  fullText: string
): number[] {
  const combined = `${title} ${fullText}`.slice(0, 6000);
  const years = new Set<number>();

  const addYear = (y: number) => {
    if (Number.isInteger(y) && y >= 2018 && y <= 2031) {
      years.add(y);
    }
  };

  const expandToken = (segment: string) => {
    // Handle ranges like "2025-2027" or "2025–27" or "2025 to 2027".
    const rangeRe = /\b(20[123]\d)\s*(?:-|–|—|to)\s*(20[123]\d|[123]\d)\b/gi;
    let rm: RegExpExecArray | null;
    while ((rm = rangeRe.exec(segment)) !== null) {
      const start = Number(rm[1]);
      const endRaw = Number(rm[2]);
      const end = endRaw < 100 ? 2000 + endRaw : endRaw;
      if (end >= start && end - start <= 5) {
        for (let y = start; y <= end; y++) addYear(y);
      }
    }

    // Handle explicit 4-digit years and slash/comma lists like "2025/26/27".
    const fourRe = /\b(20[123]\d)\b/g;
    let fm: RegExpExecArray | null;
    while ((fm = fourRe.exec(segment)) !== null) {
      addYear(Number(fm[1]));
    }
    const shortListRe = /\b20[123]\d(?:\s*[/,&]\s*(?:20)?([123]\d)){1,4}/g;
    let sm: RegExpExecArray | null;
    while ((sm = shortListRe.exec(segment)) !== null) {
      const parts = sm[0].split(/[/,&]+/);
      for (const p of parts) {
        const num = Number(p.trim());
        if (Number.isFinite(num)) addYear(num < 100 ? 2000 + num : num);
      }
    }
  };

  // Match context windows tightly anchored to passout / batch / graduating phrases.
  const patterns = [
    /\b(?:batch\s+of|class\s+of|pass[\s-]?outs?\s+(?:of|from|batch)?|passing\s+out\s+in|graduat(?:ing|es?|ion)\s+(?:in|of|year|class)?|graduates?\s+from|final\s+year(?:\s+students?)?(?:\s+of)?)\s*[:,-]?\s*(20[123]\d(?:\s*(?:[-–—/,&]|to|or|and)\s*(?:20)?[123]\d){0,4})/gi,
    /(20[123]\d(?:\s*(?:[-–—/,&]|to|or|and)\s*(?:20)?[123]\d){0,4})\s*(?:batch|pass[\s-]?outs?|passing\s+out|graduat(?:es?|ing)|cohort|campus\s+hire)/gi,
    /\b(?:b\.?\s?tech|b\.?\s?e\.?|b\.?\s?sc|b\.?\s?com|b\.?\s?a\.?|bba|bca|mca|m\.?\s?tech|mba|m\.?\s?sc)\b[^.\n]{0,30}(20[123]\d(?:\s*(?:[-–—/,&]|to|or|and)\s*(?:20)?[123]\d){0,3})/gi,
  ];

  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(combined)) !== null) {
      expandToken(m[1] ?? m[0]);
    }
  }

  return Array.from(years).sort((a, b) => a - b);
}

export function checkScamFlags(
  title: string,
  summary: string,
  isGovPsu: boolean
): { scamFlag: boolean; scamReason: string | null } {
  if (isGovPsu) return { scamFlag: false, scamReason: null };

  const text = `${title} ${summary}`.toLowerCase();
  const rules: Array<{ pattern: RegExp; reason: string }> = [
    {
      pattern: /\b(registration|training|security|certificate|application)\s+fee\b/,
      reason: "Mentions upfront candidate fee on a private role",
    },
    {
      pattern: /\bpay\s+to\s+(apply|join|intern)\b/,
      reason: "Mentions paying to apply/join/intern",
    },
    {
      pattern: /\bwhatsapp\s+only\b|\btelegram\s+only\b/,
      reason: "Requests WhatsApp/Telegram-only application",
    },
    {
      pattern: /\bearn\s*(rs\.?|inr|₹)?\s*\d{4,6}\s*(per|\/)\s*day\b/,
      reason: "High daily-earning promise typical of task scams",
    },
  ];

  for (const rule of rules) {
    if (rule.pattern.test(text)) {
      return { scamFlag: true, scamReason: rule.reason };
    }
  }
  return { scamFlag: false, scamReason: null };
}

export function buildDedupKey(
  company: string,
  title: string,
  cityOrScope: string | null
): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  return [norm(company), norm(title), norm(cityOrScope ?? "india")].join("|");
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 15000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = new Headers(init.headers);
    if (!headers.has("User-Agent")) {
      headers.set("User-Agent", COLLECTOR_USER_AGENT);
    }
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }

    const res = await fetch(url, {
      ...init,
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }

    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
