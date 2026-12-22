export interface GovMeta {
  vacancies?: string;
  official_fee?: string;
  age_limit_note?: string;
  ad_number?: string;
}

export interface PublicListing {
  id: string;
  source_id: string;
  title: string;
  company_name: string;
  summary_plain: string;
  apply_url: string;
  attribution_name: string;
  attribution_url: string | null;
  employment_type: string;
  work_mode: string;
  field: string | null;
  industry: string | null;
  canonical_domain?: string | null;
  branches?: string[];
  experience_level: string;
  education_level: string;
  passout_years?: number[];
  city: string | null;
  state: string | null;
  country_code: string;
  currency: string;
  pay_min: number | null;
  pay_max: number | null;
  pay_period: string | null;
  is_unpaid: boolean;
  is_gov_psu: boolean;
  gov_meta: GovMeta | null;
  deadline: string | null;
  posted_at: string | null;
}
