import type {
  EmploymentType,
  ExperienceLevel,
  PayPeriod,
  WorkMode,
} from "./types";

export const COLLECTOR_USER_AGENT =
  "JobAI-India-Collector/0.2 (contact: zuwiabrar@gmail.com)";

interface CityEntry {
  aliases: string[];
  city: string;
  state: string;
}

const CITY_TO_STATE: CityEntry[] = [
  // Karnataka
  { aliases: ["bengaluru", "bangalore", "blr", "whitefield", "electronic city", "koramangala", "peenya"], city: "Bengaluru", state: "Karnataka" },
  { aliases: ["mysuru", "mysore"], city: "Mysuru", state: "Karnataka" },
  { aliases: ["mangaluru", "mangalore"], city: "Mangaluru", state: "Karnataka" },
  { aliases: ["hubballi", "hubli", "dharwad"], city: "Hubballi", state: "Karnataka" },
  { aliases: ["belagavi", "belgaum"], city: "Belagavi", state: "Karnataka" },
  { aliases: ["shivamogga", "shimoga"], city: "Shivamogga", state: "Karnataka" },
  { aliases: ["manipal"], city: "Manipal", state: "Karnataka" },
  { aliases: ["udupi"], city: "Udupi", state: "Karnataka" },
  { aliases: ["ballari", "bellary"], city: "Ballari", state: "Karnataka" },
  { aliases: ["kalaburagi", "gulbarga"], city: "Kalaburagi", state: "Karnataka" },
  { aliases: ["tumakuru", "tumkur"], city: "Tumakuru", state: "Karnataka" },
  { aliases: ["hoskote"], city: "Hoskote", state: "Karnataka" },
  { aliases: ["bidadi"], city: "Bidadi", state: "Karnataka" },

  // Maharashtra
  { aliases: ["navi mumbai", "airoli", "thane", "kalyan", "dombivli", "vasai", "mumbai", "bombay"], city: "Mumbai", state: "Maharashtra" },
  { aliases: ["pimpri-chinchwad", "pimpri", "chinchwad", "chakan", "ranjangaon", "talegaon", "nanekarwadi", "hinjewadi", "magarpatta", "pune"], city: "Pune", state: "Maharashtra" },
  { aliases: ["nagpur"], city: "Nagpur", state: "Maharashtra" },
  { aliases: ["nashik"], city: "Nashik", state: "Maharashtra" },
  { aliases: ["chhatrapati sambhajinagar", "aurangabad"], city: "Aurangabad", state: "Maharashtra" },
  { aliases: ["kolhapur"], city: "Kolhapur", state: "Maharashtra" },
  { aliases: ["solapur"], city: "Solapur", state: "Maharashtra" },
  { aliases: ["satara"], city: "Satara", state: "Maharashtra" },
  { aliases: ["kurli"], city: "Kurli", state: "Maharashtra" },

  // Telangana & Andhra Pradesh
  { aliases: ["hyderabad", "secunderabad", "nanakramguda", "gachibowli", "hitec city", "hyd"], city: "Hyderabad", state: "Telangana" },
  { aliases: ["warangal"], city: "Warangal", state: "Telangana" },
  { aliases: ["visakhapatnam", "vizag"], city: "Visakhapatnam", state: "Andhra Pradesh" },
  { aliases: ["vijayawada"], city: "Vijayawada", state: "Andhra Pradesh" },
  { aliases: ["guntur"], city: "Guntur", state: "Andhra Pradesh" },
  { aliases: ["rajamahendravaram", "rajahmundry"], city: "Rajahmundry", state: "Andhra Pradesh" },
  { aliases: ["tirupati"], city: "Tirupati", state: "Andhra Pradesh" },
  { aliases: ["nellore"], city: "Nellore", state: "Andhra Pradesh" },
  { aliases: ["kakinada"], city: "Kakinada", state: "Andhra Pradesh" },
  { aliases: ["kurnool"], city: "Kurnool", state: "Andhra Pradesh" },
  { aliases: ["sri city"], city: "Sri City", state: "Andhra Pradesh" },

  // Tamil Nadu & Puducherry
  { aliases: ["chennai", "madras", "sriperumbudur", "oragadam", "kancheepuram", "kanchipuram"], city: "Chennai", state: "Tamil Nadu" },
  { aliases: ["coimbatore"], city: "Coimbatore", state: "Tamil Nadu" },
  { aliases: ["hosur"], city: "Hosur", state: "Tamil Nadu" },
  { aliases: ["madurai"], city: "Madurai", state: "Tamil Nadu" },
  { aliases: ["tiruchirappalli", "trichy"], city: "Tiruchirappalli", state: "Tamil Nadu" },
  { aliases: ["salem"], city: "Salem", state: "Tamil Nadu" },
  { aliases: ["erode"], city: "Erode", state: "Tamil Nadu" },
  { aliases: ["vellore"], city: "Vellore", state: "Tamil Nadu" },
  { aliases: ["thanjavur"], city: "Thanjavur", state: "Tamil Nadu" },
  { aliases: ["tiruppur", "tirupur"], city: "Tiruppur", state: "Tamil Nadu" },
  { aliases: ["nagercoil"], city: "Nagercoil", state: "Tamil Nadu" },
  { aliases: ["ambur"], city: "Ambur", state: "Tamil Nadu" },
  { aliases: ["tirunelveli"], city: "Tirunelveli", state: "Tamil Nadu" },
  { aliases: ["thoothukudi", "tuticorin"], city: "Thoothukudi", state: "Tamil Nadu" },
  { aliases: ["puducherry", "pondicherry"], city: "Puducherry", state: "Puducherry" },

  // Delhi NCR, Haryana, UP
  { aliases: ["gurugram", "gurgaon", "manesar"], city: "Gurugram", state: "Haryana" },
  { aliases: ["faridabad"], city: "Faridabad", state: "Haryana" },
  { aliases: ["panchkula"], city: "Panchkula", state: "Haryana" },
  { aliases: ["kurukshetra"], city: "Kurukshetra", state: "Haryana" },
  { aliases: ["karnal"], city: "Karnal", state: "Haryana" },
  { aliases: ["panipat"], city: "Panipat", state: "Haryana" },
  { aliases: ["sonipat"], city: "Sonipat", state: "Haryana" },
  { aliases: ["ambala"], city: "Ambala", state: "Haryana" },
  { aliases: ["hisar"], city: "Hisar", state: "Haryana" },
  { aliases: ["rohtak"], city: "Rohtak", state: "Haryana" },
  { aliases: ["rewari"], city: "Rewari", state: "Haryana" },
  { aliases: ["greater noida", "noida"], city: "Noida", state: "Uttar Pradesh" },
  { aliases: ["ghaziabad"], city: "Ghaziabad", state: "Uttar Pradesh" },
  { aliases: ["lucknow"], city: "Lucknow", state: "Uttar Pradesh" },
  { aliases: ["kanpur"], city: "Kanpur", state: "Uttar Pradesh" },
  { aliases: ["agra"], city: "Agra", state: "Uttar Pradesh" },
  { aliases: ["meerut"], city: "Meerut", state: "Uttar Pradesh" },
  { aliases: ["varanasi"], city: "Varanasi", state: "Uttar Pradesh" },
  { aliases: ["prayagraj", "allahabad"], city: "Prayagraj", state: "Uttar Pradesh" },
  { aliases: ["firozabad"], city: "Firozabad", state: "Uttar Pradesh" },
  { aliases: ["gorakhpur"], city: "Gorakhpur", state: "Uttar Pradesh" },
  { aliases: ["bareilly"], city: "Bareilly", state: "Uttar Pradesh" },
  { aliases: ["aligarh"], city: "Aligarh", state: "Uttar Pradesh" },
  { aliases: ["moradabad"], city: "Moradabad", state: "Uttar Pradesh" },
  { aliases: ["jhansi"], city: "Jhansi", state: "Uttar Pradesh" },
  { aliases: ["mathura"], city: "Mathura", state: "Uttar Pradesh" },
  { aliases: ["new delhi", "delhi ncr", "delhi", "ncr"], city: "Delhi", state: "Delhi" },

  // Gujarat
  { aliases: ["ahmedabad", "sanand"], city: "Ahmedabad", state: "Gujarat" },
  { aliases: ["gandhinagar", "gift city"], city: "Gandhinagar", state: "Gujarat" },
  { aliases: ["vadodara", "baroda"], city: "Vadodara", state: "Gujarat" },
  { aliases: ["surat", "hazira"], city: "Surat", state: "Gujarat" },
  { aliases: ["rajkot"], city: "Rajkot", state: "Gujarat" },
  { aliases: ["jamnagar"], city: "Jamnagar", state: "Gujarat" },
  { aliases: ["bhavnagar"], city: "Bhavnagar", state: "Gujarat" },
  { aliases: ["bharuch", "ankleshwar"], city: "Bharuch", state: "Gujarat" },
  { aliases: ["anand"], city: "Anand", state: "Gujarat" },
  { aliases: ["vapi"], city: "Vapi", state: "Gujarat" },
  { aliases: ["dholera"], city: "Dholera", state: "Gujarat" },

  // West Bengal, Odisha, Bihar, Jharkhand, Chhattisgarh
  { aliases: ["kolkata", "calcutta", "salt lake", "rajarhat"], city: "Kolkata", state: "West Bengal" },
  { aliases: ["siliguri"], city: "Siliguri", state: "West Bengal" },
  { aliases: ["durgapur"], city: "Durgapur", state: "West Bengal" },
  { aliases: ["asansol"], city: "Asansol", state: "West Bengal" },
  { aliases: ["kharagpur"], city: "Kharagpur", state: "West Bengal" },
  { aliases: ["bhubaneswar"], city: "Bhubaneswar", state: "Odisha" },
  { aliases: ["cuttack"], city: "Cuttack", state: "Odisha" },
  { aliases: ["rourkela"], city: "Rourkela", state: "Odisha" },
  { aliases: ["sambalpur"], city: "Sambalpur", state: "Odisha" },
  { aliases: ["patna"], city: "Patna", state: "Bihar" },
  { aliases: ["ranchi"], city: "Ranchi", state: "Jharkhand" },
  { aliases: ["jamshedpur"], city: "Jamshedpur", state: "Jharkhand" },
  { aliases: ["dhanbad"], city: "Dhanbad", state: "Jharkhand" },
  { aliases: ["bokaro"], city: "Bokaro", state: "Jharkhand" },
  { aliases: ["deoghar", "deogarh"], city: "Deoghar", state: "Jharkhand" },
  { aliases: ["raipur"], city: "Raipur", state: "Chhattisgarh" },
  { aliases: ["bilaspur"], city: "Bilaspur", state: "Chhattisgarh" },
  { aliases: ["bhilai"], city: "Bhilai", state: "Chhattisgarh" },

  // Rajasthan & Madhya Pradesh
  { aliases: ["jaipur"], city: "Jaipur", state: "Rajasthan" },
  { aliases: ["udaipur"], city: "Udaipur", state: "Rajasthan" },
  { aliases: ["jodhpur"], city: "Jodhpur", state: "Rajasthan" },
  { aliases: ["kota"], city: "Kota", state: "Rajasthan" },
  { aliases: ["jaisalmer"], city: "Jaisalmer", state: "Rajasthan" },
  { aliases: ["ajmer"], city: "Ajmer", state: "Rajasthan" },
  { aliases: ["alwar", "bhiwadi", "neemrana"], city: "Alwar", state: "Rajasthan" },
  { aliases: ["bikaner"], city: "Bikaner", state: "Rajasthan" },
  { aliases: ["indore"], city: "Indore", state: "Madhya Pradesh" },
  { aliases: ["bhopal"], city: "Bhopal", state: "Madhya Pradesh" },
  { aliases: ["jabalpur"], city: "Jabalpur", state: "Madhya Pradesh" },
  { aliases: ["ujjain"], city: "Ujjain", state: "Madhya Pradesh" },
  { aliases: ["gwalior"], city: "Gwalior", state: "Madhya Pradesh" },

  // Kerala
  { aliases: ["kochi", "cochin", "ernakulam"], city: "Kochi", state: "Kerala" },
  { aliases: ["thiruvananthapuram", "trivandrum"], city: "Thiruvananthapuram", state: "Kerala" },
  { aliases: ["kozhikode", "calicut"], city: "Kozhikode", state: "Kerala" },
  { aliases: ["thrissur"], city: "Thrissur", state: "Kerala" },
  { aliases: ["palakkad"], city: "Palakkad", state: "Kerala" },
  { aliases: ["kottayam"], city: "Kottayam", state: "Kerala" },
  { aliases: ["kollam"], city: "Kollam", state: "Kerala" },
  { aliases: ["kannur"], city: "Kannur", state: "Kerala" },

  // Punjab, Chandigarh, Uttarakhand, HP, J&K, Goa, Northeast
  { aliases: ["chandigarh"], city: "Chandigarh", state: "Chandigarh" },
  { aliases: ["mohali"], city: "Mohali", state: "Punjab" },
  { aliases: ["ludhiana"], city: "Ludhiana", state: "Punjab" },
  { aliases: ["jalandhar"], city: "Jalandhar", state: "Punjab" },
  { aliases: ["amritsar"], city: "Amritsar", state: "Punjab" },
  { aliases: ["patiala"], city: "Patiala", state: "Punjab" },
  { aliases: ["dehradun"], city: "Dehradun", state: "Uttarakhand" },
  { aliases: ["roorkee"], city: "Roorkee", state: "Uttarakhand" },
  { aliases: ["haridwar"], city: "Haridwar", state: "Uttarakhand" },
  { aliases: ["rudrapur", "pantnagar"], city: "Rudrapur", state: "Uttarakhand" },
  { aliases: ["haldwani"], city: "Haldwani", state: "Uttarakhand" },
  { aliases: ["shimla"], city: "Shimla", state: "Himachal Pradesh" },
  { aliases: ["dharamshala"], city: "Dharamshala", state: "Himachal Pradesh" },
  { aliases: ["baddi", "solan"], city: "Baddi", state: "Himachal Pradesh" },
  { aliases: ["srinagar"], city: "Srinagar", state: "Jammu and Kashmir" },
  { aliases: ["jammu"], city: "Jammu", state: "Jammu and Kashmir" },
  { aliases: ["vasco da gama", "vasco"], city: "Vasco Da Gama", state: "Goa" },
  { aliases: ["panaji", "panjim"], city: "Panaji", state: "Goa" },
  { aliases: ["margao", "verna"], city: "Margao", state: "Goa" },
  { aliases: ["guwahati"], city: "Guwahati", state: "Assam" },
  { aliases: ["shillong"], city: "Shillong", state: "Meghalaya" },
  { aliases: ["imphal"], city: "Imphal", state: "Manipur" },
  { aliases: ["agartala"], city: "Agartala", state: "Tripura" },
  { aliases: ["aizawl"], city: "Aizawl", state: "Mizoram" },
  { aliases: ["kohima"], city: "Kohima", state: "Nagaland" },
  { aliases: ["itanagar"], city: "Itanagar", state: "Arunachal Pradesh" },
  { aliases: ["gangtok"], city: "Gangtok", state: "Sikkim" },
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
  "jammu and kashmir",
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

// Precompile city & state regexes once at module load for performance.
const COMPILED_CITIES = CITY_TO_STATE.map((entry) => ({
  city: entry.city,
  state: entry.state,
  patterns: entry.aliases.map(
    (alias) => new RegExp(`\\b${alias.replace(/\s+/g, "\\s+")}\\b`, "i")
  ),
}));

const COMPILED_STATES = INDIAN_STATES.map((state) => ({
  label: state
    .split(" ")
    .map((w) => (w === "and" ? "and" : w[0].toUpperCase() + w.slice(1)))
    .join(" "),
  pattern: new RegExp(`\\b${state.replace(/\s+/g, "\\s+")}\\b`, "i"),
}));

// Match non-India locations/countries that sometimes leak via global feeds or "APAC".
const EXPLICIT_NON_INDIA_LOC_RE =
  /\b(united states|usa|u\.s\.a\.?|canada|united kingdom|uk only|germany|france|poland|netherlands|ireland|switzerland|sweden|spain|italy|portugal|austria|belgium|denmark|norway|finland|czech|hungary|romania|ukraine|israel|uae|dubai|abu dhabi|saudi arabia|qatar|japan|tokyo|singapore|south korea|korea|seoul|china|beijing|shanghai|shenzhen|taiwan|taipei|hong kong|australia|sydney|melbourne|new zealand|thailand|bangkok|vietnam|malaysia|kuala lumpur|indonesia|jakarta|philippines|manila|brazil|mexico|argentina|colombia|indiana|indianapolis|california|san jose|san francisco|seattle|austin|boston|chicago|new york|michigan|ann arbor|plymouth|canton|maryland|delaware|north carolina|south carolina|arkansas|oregon|south dakota|oklahoma|texas|ohio|florida|georgia|virginia|massachusetts|pennsylvania|colorado|arizona|washington|illinois|minnesota|wisconsin|missouri|tennessee|new jersey|utc\s*[+-]|est only|pst only|cet only)\b/i;

const US_STATE_ABBR_RE = /,\s*(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\b/;

const NON_INDIA_TITLE_RE =
  /\b(japan|japanese[\s-]speaking|mandarin[\s-]speaking|cantonese|korean[\s-]speaking|singapore|taiwan|taipei|china|hong kong|australia|new zealand|thailand|vietnam|malaysia|indonesia|philippines|germany|france|poland|dubai|uae|uk only|usa only|us only|united states|canada|amer region|emea only|latam|north america)\b|\(usa\)|\bcdl[\s-]?a\b/i;

const EXPLICIT_INDIA_RE = /\bindia\b|\bpan[\s-]?india\b/i;

const WORLDWIDE_REMOTE_RE =
  /\bworldwide\b|\banywhere\b|\bglobal remote\b|\bremote[\s,-]*global\b|\ball countries\b/i;

function normalizeDiacritics(input: string): string {
  // Handle Workday spellings like "Karnātaka" -> "Karnataka".
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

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

  const onceDecoded = decodeHtmlEntities(input);
  const noScripts = onceDecoded
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  const noTags = noScripts.replace(/<[^>]+>/g, " ");
  const clean = decodeHtmlEntities(noTags).replace(/\s+/g, " ").trim();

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
  const normalized = normalizeDiacritics(locationText ?? "");
  if (!normalized.trim()) return { city: null, state: null };

  // Avoid matching Indian cities inside explicit US addresses like "Delhi, NY" or "Indiana".
  const sanitized = normalized.replace(/\bindiana\b/gi, " ");

  for (const entry of COMPILED_CITIES) {
    for (const re of entry.patterns) {
      if (re.test(sanitized)) {
        return { city: entry.city, state: entry.state };
      }
    }
  }

  for (const st of COMPILED_STATES) {
    if (st.pattern.test(sanitized)) {
      return { city: null, state: st.label };
    }
  }

  return { city: null, state: null };
}

export interface IndiaEligibilityOptions {
  title?: string;
  /** When true (e.g., Jooble aggregator), require an explicit India location — reject vague "Worldwide" or US entries. */
  strictIndiaOnly?: boolean;
}

export function isIndiaEligible(
  locationText: string | null | undefined,
  extraRegions: string[] = [],
  options: IndiaEligibilityOptions = {}
): boolean {
  const combinedRaw = [locationText ?? "", ...extraRegions].join(" ").trim();
  if (!combinedRaw) return false;

  const combined = normalizeDiacritics(combinedRaw);
  const sanitizedForIndia = combined.replace(/\bindiana\b/gi, " ");
  const titleNorm = normalizeDiacritics(options.title ?? "");

  const hasExplicitIndia =
    EXPLICIT_INDIA_RE.test(sanitizedForIndia) ||
    Boolean(parseIndianLocation(sanitizedForIndia).city) ||
    Boolean(parseIndianLocation(sanitizedForIndia).state);

  // If title explicitly targets another single country/language (e.g. "Japan", "Mandarin speaking", "USA")
  // and India isn't also named in the title, reject it.
  if (
    titleNorm &&
    NON_INDIA_TITLE_RE.test(titleNorm) &&
    !EXPLICIT_INDIA_RE.test(titleNorm)
  ) {
    return false;
  }

  // Reject US city/state strings unless India is clearly also listed as a separate location.
  if (
    !hasExplicitIndia &&
    (EXPLICIT_NON_INDIA_LOC_RE.test(combined) || US_STATE_ABBR_RE.test(combined))
  ) {
    return false;
  }

  if (options.strictIndiaOnly) {
    if (US_STATE_ABBR_RE.test(combined) && !/\bindia\b/i.test(sanitizedForIndia)) {
      return false;
    }
    return hasExplicitIndia;
  }

  if (hasExplicitIndia) return true;

  // Allow explicitly worldwide/global remote roles when no non-India restriction is present.
  if (
    WORLDWIDE_REMOTE_RE.test(combined) &&
    !EXPLICIT_NON_INDIA_LOC_RE.test(combined)
  ) {
    return true;
  }

  return false;
}

export function isLikelyTestPosting(title: string): boolean {
  const t = title.trim();
  return /^test(\s+(job|role|posting|opening|position|jerin|\d+))?$/i.test(t) ||
    /\[(test|dummy|do not apply)\]/i.test(t);
}

export function inferEmploymentType(
  title: string,
  rawType?: string | null,
  summary?: string | null
): EmploymentType {
  // Replace underscores so titles like "Interim Engineering Intern_2027_HW" match \b boundaries.
  const norm = (s: string) => s.replace(/[_]+/g, " ").toLowerCase();
  const titleLower = norm(title);
  const titleAndType = norm(`${title} ${rawType ?? ""}`);
  const text = norm(`${titleAndType} ${summary ?? ""}`);

  if (/\bapprentice(ship|s)?\b/.test(titleAndType)) return "apprenticeship";

  if (
    /\bgraduate\s+(engineer(ing)?\s+)?trainee\b|\byoung\s+graduate\s+trainee\b|\bengineer(ing)?\s+trainee\b|\bexecutive\s+trainee\b|\bmanagement\s+trainee\b|\bg\.e\.t\.?\b|\bpget\b|\bnew\s+(college\s+)?grad(uate)?\b|\buniversity\s+grad(uate)?\b/.test(
      titleAndType
    )
  ) {
    return "graduate_trainee";
  }

  // Avoid false positives like "Sr. Executive - Training Academy & Trainee Engagement".
  const isTrainingMgmtRole =
    /\b(manager|assistant manager|sr\.?\s*executive|lead|head|director|hr|coordinator|academy|engagement|recruiter)\b/.test(
      titleLower
    ) && !/\bintern(ship)?\b|\bco-?op\b/.test(titleLower);

  if (!isTrainingMgmtRole) {
    if (
      /\bintern(ship|ships|s)?\b|\bco[\s-]?op\b|\bworking\s+student\b|\bstudent\s+trainee\b|\btrainee\b/.test(
        titleAndType
      )
    ) {
      return "internship";
    }
  }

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
    /\bremote\b|\bwork from home\b|\bwfh\b|\banywhere\b|\bworldwide\b|\bhome based\b/.test(
      text
    )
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
  const norm = (s: string) => s.replace(/[_]+/g, " ").toLowerCase();
  const text = norm(`${title} ${summary ?? ""}`);
  const t = norm(title);

  if (/\bintern(ship|ships|s)?\b|\bco[\s-]?op\b|\bworking\s+student\b|\bstudent\b/.test(t)) {
    return "student";
  }
  if (
    /\bfresher\b|\bentry[\s-]?level\b|\b(young\s+)?graduate\s+(engineer(ing)?\s+)?trainee\b|\bengineer(ing)?\s+trainee\b|\bexecutive\s+trainee\b|\bnew\s+(college\s+)?grad(uate)?\b|\bearly\s+career\b|\bapprentice(ship|s)?\b|\b0[\s-]*[-–to]+[\s-]*[12]\s*(yrs?|years?)\b/.test(
      text
    )
  ) {
    return "fresher";
  }
  if (
    /\bsenior\b|\bsr\.?\s|\bstaff\b|\bprincipal\b|\bdistinguished\b|\blead\b|\bdirector\b|\bhead of\b|\bvp\b|\bvice president\b|\barchitect\b|\b[5-9]\+\s*years\b|\b1\d\+\s*years\b/.test(
      t
    )
  ) {
    return "senior";
  }
  if (/\bjunior\b|\bjr\.?\s|\bassociate\b|\bsde[\s-]?1\b|\bsde[\s-]?i\b|\bengineer\s*i\b/.test(t)) {
    return "junior";
  }
  if (/\b[3-5]\+\s*years\b/.test(text)) return "mid";
  if (/\b[1-3]\+\s*years\b/.test(text)) return "junior";
  return "any";
}

export function inferIsUnpaid(text: string): boolean {
  const lower = text.toLowerCase();
  if (/\b(not|no|never|unlike)\s+(an?\s+)?unpaid\b/.test(lower)) return false;
  return /\bunpaid\b|\bno stipend\b|\bwithout pay\b|\bvoluntary\b/.test(lower);
}

/**
 * Parses simple salary / stipend text (e.g., "₹15,000 - ₹25,000 per month",
 * "5 - 8 LPA", "$80k - $120k") into structured min/max/period/currency fields.
 */
export function parseSalaryText(
  raw: string | null | undefined,
  defaultCurrency = "INR"
): {
  pay_min: number | null;
  pay_max: number | null;
  pay_period: PayPeriod | null;
  currency: string;
} {
  if (!raw || !raw.trim()) {
    return {
      pay_min: null,
      pay_max: null,
      pay_period: null,
      currency: defaultCurrency,
    };
  }

  const text = raw.replace(/,/g, "").trim();
  const lower = text.toLowerCase();

  let currency = defaultCurrency;
  if (/₹|\binr\b|\brs\.?\b|\blpa\b|\blakhs?\b/i.test(text)) currency = "INR";
  else if (/\$|\busd\b/i.test(text)) currency = "USD";
  else if (/€|\beur\b/i.test(text)) currency = "EUR";
  else if (/£|\bgbp\b/i.test(text)) currency = "GBP";

  const isLpa = /\blpa\b|\blakhs?\s*(?:per\s*annum|p\.?a\.?)?/i.test(lower);
  let payPeriod: PayPeriod | null = null;
  if (isLpa || /\b(per\s+year|annually|annual|p\.?a\.?|\/yr|\/year)\b/.test(lower)) {
    payPeriod = "annual";
  } else if (/\b(per\s+month|monthly|\/mo|\/month|pm)\b/.test(lower)) {
    payPeriod = "monthly";
  } else if (/\b(per\s+hour|hourly|\/hr|\/hour)\b/.test(lower)) {
    payPeriod = "hourly";
  } else if (/\b(per\s+project|project)\b/.test(lower)) {
    payPeriod = "project";
  }

  const numMatches = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(k)?/gi)]
    .map((m) => {
      const base = Number.parseFloat(m[1]);
      if (!Number.isFinite(base) || base <= 0) return null;
      let val = m[2] ? base * 1000 : base;
      if (isLpa && val < 200) val = Math.round(val * 100000);
      return val;
    })
    .filter((n): n is number => n !== null);

  if (numMatches.length === 0) {
    return { pay_min: null, pay_max: null, pay_period: null, currency };
  }

  const first = numMatches[0];
  const second = numMatches[1];
  if (!payPeriod) {
    payPeriod = first >= 100000 ? "annual" : first >= 500 ? "monthly" : "hourly";
  }

  if (second !== undefined && second >= first) {
    return { pay_min: first, pay_max: second, pay_period: payPeriod, currency };
  }
  return { pay_min: first, pay_max: null, pay_period: payPeriod, currency };
}

/**
 * Classifies a role into a broad canonical domain when an ATS doesn't supply a department.
 */
export function inferFieldFromTitle(
  title: string,
  summary = "",
  existingField?: string | null
): string | null {
  if (existingField && existingField.trim() && existingField.trim().toLowerCase() !== "other") {
    return existingField.trim();
  }
  const text = `${title} ${summary}`.replace(/[_]+/g, " ").toLowerCase();

  if (
    /\b(vlsi|rtl|fpga|asic|soc|verilog|systemverilog|uvm|dft|physical design|floorplan|sta|synthesis|silicon|semiconductor|chip|cmos|serdes|ddr|pcie|eda|lithography|photomask|post-silicon)\b/.test(
      text
    )
  ) {
    return "Semiconductor & VLSI";
  }
  if (
    /\b(embedded|firmware|rtos|freertos|zephyr|microcontroller|mcu|stm32|bare metal|autosar|can bus|linux kernel|device driver|bsp|iot|robotics|drone|ros|mechatronics|bringup|ecu)\b/.test(
      text
    )
  ) {
    return "Embedded & Firmware";
  }
  if (
    /\b(electrical|electronics|power electronics|pcb|analog|rf |antenna|bms|emc|emi|switchgear|substation|high voltage|power systems|instrumentation|plc|scada|control systems)\b/.test(
      text
    )
  ) {
    return "Electrical & Electronics";
  }
  if (
    /\b(ai|ml|machine learning|deep learning|nlp|llm|computer vision|data scien|data engineer|data analyst|analytics|bi analyst)\b/.test(
      text
    )
  ) {
    return "AI, Data & Analytics";
  }
  if (
    /\b(cybersecurity|infosec|appsec|soc analyst|iam|zero trust|devsecops|security engineer|network engineer|telecom|5g|optical|wi-fi|bluetooth|wireless|modem)\b/.test(
      text
    )
  ) {
    return "Cybersecurity & Networking";
  }
  if (
    /\b(software|developer|sde|swe|backend|frontend|full[\s-]?stack|mobile|ios|android|devops|sre|cloud|platform|infrastructure|qa|sdet|compiler|systems engineer)\b/.test(
      text
    )
  ) {
    return "Software & CS";
  }
  if (
    /\b(hardware|mechanical|cad|cae|thermal|structural|manufacturing|industrial engineer|production|quality engineer|reliability|automotive|battery|aerospace|civil engineer)\b/.test(
      text
    )
  ) {
    return "Hardware & Mechanical";
  }
  if (/\b(product manager|ux|ui|designer|graphic|creative|brand|animation)\b/.test(text)) {
    return "Product & Design";
  }
  if (/\b(sales|account executive|business development|marketing|growth|seo|content writer|social media)\b/.test(text)) {
    return "Sales, Marketing & Growth";
  }
  if (/\b(finance|accountant|accounting|audit|tax|legal|compliance|operations|supply chain|logistics|procurement|warehouse|hr|recruiter|talent)\b/.test(text)) {
    return "Finance, Legal & Ops";
  }
  if (/\b(biotech|pharma|clinical|chemist|lab|biology|medical|healthcare|environmental)\b/.test(text)) {
    return "Science, Biotech & Healthcare";
  }
  if (/\b(teacher|tutor|educator|customer support|customer success|technical support)\b/.test(text)) {
    return "Education & Support";
  }

  return existingField?.trim() || null;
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
  const normTitle = title.replace(/[_]+/g, " ");
  const normFull = fullText.replace(/[_]+/g, " ");
  const combined = `${normTitle} ${normFull}`.slice(0, 6000);
  const years = new Set<number>();

  const addYear = (y: number) => {
    if (Number.isInteger(y) && y >= 2022 && y <= 2031) {
      years.add(y);
    }
  };

  const expandToken = (segment: string) => {
    const rangeRe = /\b(20[23]\d)\s*(?:-|–|—|to)\s*(20[23]\d|[23]\d)\b/gi;
    let rm: RegExpExecArray | null;
    while ((rm = rangeRe.exec(segment)) !== null) {
      const start = Number(rm[1]);
      const endRaw = Number(rm[2]);
      const end = endRaw < 100 ? 2000 + endRaw : endRaw;
      if (end >= start && end - start <= 5) {
        for (let y = start; y <= end; y++) addYear(y);
      }
    }

    const fourRe = /\b(20[23]\d)\b/g;
    let fm: RegExpExecArray | null;
    while ((fm = fourRe.exec(segment)) !== null) {
      addYear(Number(fm[1]));
    }
    const shortListRe = /\b20[23]\d(?:\s*[/,&]\s*(?:20)?[23]\d){1,4}/g;
    let sm: RegExpExecArray | null;
    while ((sm = shortListRe.exec(segment)) !== null) {
      const parts = sm[0].split(/[/,&]+/);
      for (const p of parts) {
        const num = Number(p.trim());
        if (Number.isFinite(num)) addYear(num < 100 ? 2000 + num : num);
      }
    }
  };

  const isSeniorTitle =
    /\b(senior|sr\.?\s|staff|principal|director|head of|vp\b|vice president|manager)\b/i.test(
      normTitle
    ) && !/\b(intern|internship|co[\s-]?op|apprentice|trainee|graduate|campus)\b/i.test(normTitle);

  const isStudentOrCampusTitle =
    /\b(intern|internship|co[\s-]?op|apprentice|trainee|campus|graduate|new\s+grad|university\s+grad|early\s+career|student|fresher|fellowship)\b/i.test(
      normTitle
    );

  // If the title itself is an internship / trainee / campus role containing a cohort year
  // (e.g., "Technical Internship 2027", "Summer 2027 Intern", "Interim Engineering Intern_2027_HW",
  // "2026 | Industrial Trainee"), capture that year directly.
  if (isStudentOrCampusTitle) {
    const titleYears = normTitle.match(/\b(202[2-9]|203[01])\b/g);
    if (titleYears) {
      for (const ty of titleYears) addYear(Number(ty));
    }
  }

  // Skip loose description-text year extraction on clearly senior/manager non-campus roles.
  if (isSeniorTitle) {
    return Array.from(years).sort((a, b) => a - b);
  }

  const patterns = [
    /\b(?:batch\s+of|class\s+of|pass[\s-]?outs?\s+(?:of|from|batch)?|passing\s+out\s+in|passed\s+out\s+(?:in|on\s+or\s+after)|graduat(?:ing|es?|ion)\s+(?:in|of|year|class)?|graduates?\s+from|final\s+year(?:\s+students?)?(?:\s+of)?)\s*[:,-]?\s*(20[23]\d(?:\s*(?:[-–—/,&]|to|or|and)\s*(?:20)?[23]\d){0,4})/gi,
    /(20[23]\d(?:\s*(?:[-–—/,&]|to|or|and)\s*(?:20)?[23]\d){0,4})\s*(?:batch|pass[\s-]?outs?|passing\s+out|graduat(?:es?|ing)|new\s+(?:college\s+)?grad|cohort|campus\s+hire|intern(?:ship)?)/gi,
    /\b(?:b\.?\s?tech|b\.?\s?e\.?|b\.?\s?sc|b\.?\s?com|b\.?\s?a\.?|bba|bca|mca|m\.?\s?tech|mba|m\.?\s?sc|phd)\b[^.\n]{0,30}(20[23]\d(?:\s*(?:[-–—/,&]|to|or|and)\s*(?:20)?[23]\d){0,3})/gi,
    /\b(?:summer|winter|spring|fall|autumn)\s+(20[23]\d)\s+(?:intern|internship|co[\s-]?op|cohort|fellowship)\b/gi,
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

export function parseRelativeWorkdayDate(postedOn?: string | null): string | null {
  if (!postedOn) return null;
  const lower = postedOn.toLowerCase();
  const now = Date.now();
  if (/\btoday\b|\bjust posted\b/.test(lower)) {
    return new Date(now).toISOString();
  }
  if (/\byesterday\b/.test(lower)) {
    return new Date(now - 24 * 60 * 60 * 1000).toISOString();
  }
  const m = lower.match(/(\d+)\+?\s+days?\s+ago/);
  if (m) {
    const days = Number.parseInt(m[1], 10);
    if (Number.isFinite(days) && days >= 0 && days <= 365) {
      return new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
    }
  }
  return null;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 15000,
  retries = 2
): Promise<T> {
  let lastErr: unknown = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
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

      if (
        (res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504) &&
        attempt < retries
      ) {
        const retryAfter = Number.parseInt(res.headers.get("retry-after") ?? "", 10);
        const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 5000)
          : 1200 * (attempt + 1);
        clearTimeout(timer);
        await sleep(waitMs);
        continue;
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }

      return (await res.json()) as T;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      // Do not retry non-transient 4xx HTTP errors.
      if (/^HTTP 4\d\d\b/.test(msg) && !/^HTTP 429\b/.test(msg)) {
        throw err;
      }
      if (attempt < retries) {
        await sleep(1000 * (attempt + 1));
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
