export type TrackerStatus =
  | "none"
  | "saved"
  | "applied"
  | "interviewing"
  | "offer"
  | "rejected"
  | "withdrawn";

export type ReportReason =
  | "scam_fee"
  | "broken_link"
  | "expired"
  | "duplicate"
  | "other";

export interface UserProfile {
  user_id: string;
  display_name: string | null;
  age_18_confirmed: boolean;
  consent_accepted_at: string | null;
  role: "user" | "admin";
  plan_tier: string;
}

export interface UserPreferences {
  include_keywords: string[];
  exclude_keywords: string[];
  preferred_fields: string[];
  preferred_branches?: string[];
  preferred_types: string[];
  preferred_work_modes: string[];
  preferred_states: string[];
  preferred_experience: string[];
  preferred_passout_years?: number[];
  paid_only: boolean;
  include_not_disclosed_pay: boolean;
  gov_psu_preference: "include" | "only" | "exclude";
}

export const EMPTY_PREFERENCES: UserPreferences = {
  include_keywords: [],
  exclude_keywords: [],
  preferred_fields: [],
  preferred_branches: [],
  preferred_types: [],
  preferred_work_modes: [],
  preferred_states: [],
  preferred_experience: [],
  preferred_passout_years: [],
  paid_only: false,
  include_not_disclosed_pay: true,
  gov_psu_preference: "include",
};

export interface UserListingAction {
  listing_id: string;
  is_bookmarked: boolean;
  is_hidden: boolean;
  tracker_status: TrackerStatus;
  applied_at: string | null;
  note: string;
}
