export type EmploymentType =
  | "internship"
  | "full_time"
  | "part_time"
  | "freelance"
  | "contract"
  | "apprenticeship"
  | "graduate_trainee"
  | "gov_psu"
  | "other";

export type WorkMode = "remote" | "hybrid" | "onsite" | "unknown";

export type ExperienceLevel =
  | "student"
  | "fresher"
  | "junior"
  | "mid"
  | "senior"
  | "any";

export type EducationLevel =
  | "10th_12th"
  | "diploma"
  | "ug"
  | "pg"
  | "phd"
  | "any";

export type PayPeriod = "monthly" | "annual" | "hourly" | "project";

export interface NormalizedListing {
  source_id: string;
  external_id: string;
  title: string;
  company_name: string;
  summary_plain: string;
  apply_url: string;
  attribution_name: string;
  attribution_url: string | null;
  employment_type: EmploymentType;
  work_mode: WorkMode;
  field: string | null;
  industry: string | null;
  experience_level: ExperienceLevel;
  education_level: EducationLevel;
  passout_years: number[];
  city: string | null;
  state: string | null;
  country_code: string;
  currency: string;
  pay_min: number | null;
  pay_max: number | null;
  pay_period: PayPeriod | null;
  is_unpaid: boolean;
  is_gov_psu: boolean;
  gov_meta: Record<string, unknown> | null;
  deadline: string | null;
  posted_at: string | null;
  scam_flag: boolean;
  scam_reason: string | null;
  dedup_key: string;
  listing_origin: "feed" | "curated" | "community_submission" | "employer_direct";
}

export interface RawJobRecord {
  source_id: string;
  external_id: string;
  payload: unknown;
}

export interface ConnectorResult {
  sourceId: string;
  fetchedCount: number;
  listings: NormalizedListing[];
  rawRecords: RawJobRecord[];
  warnings: string[];
}

export interface SourceConnector {
  id: string;
  run(): Promise<ConnectorResult>;
}
