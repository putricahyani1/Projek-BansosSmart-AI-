export type RoleName = "Admin" | "Petugas";

export interface User {
  id: string;
  name: string;
  email: string;
  role: RoleName;
  is_active: boolean;
  created_at: string;
  verification_count?: number;
}

export interface Explanation {
  id: string;
  feature_name: string;
  feature_value: string;
  contribution_value: number;
  explanation_text: string;
}

export interface Analysis {
  id: string;
  beneficiary_id: string;
  model_version: string;
  priority_score: number;
  priority_category: "Tinggi" | "Sedang" | "Rendah";
  analysis_status: string;
  created_at: string;
  explanations: Explanation[];
}

export interface Verification {
  id: string;
  beneficiary_id: string;
  officer_id: string;
  officer_name: string;
  verification_status:
    | "Belum Diverifikasi"
    | "Sedang Diverifikasi"
    | "Selesai Diverifikasi";
  verification_notes: string;
  decision_reason: string;
  verified_at: string;
}

export interface Beneficiary {
  id: string;
  household_code: string;
  head_name: string;
  address: string;
  rt: string;
  rw: string;
  monthly_income: number;
  family_size: number;
  dependents: number;
  employment_status: string;
  house_condition: string;
  house_ownership: string;
  income_source: string;
  notes: string;
  needs_reanalysis: boolean;
  is_complete: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  latest_analysis: Analysis | null;
  latest_verification: Verification | null;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  user_name: string;
  user_role: string;
  activity: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface DashboardSummary {
  total_beneficiaries: number;
  priority_counts: Record<string, number>;
  verification_counts: Record<string, number>;
  needs_reanalysis_count: number;
  incomplete_count: number;
  latest_analysis: {
    model_version: string;
    last_run_at: string | null;
    analyzed_total: number;
  };
  officers_summary: {
    total: number;
    active: number;
    inactive: number;
  };
  recent_logs: AuditLog[];
}

export interface ChatMessage {
  id: string;
  question: string;
  answer: string;
  guardrail_triggered: boolean;
  created_at: string;
}

export interface ModelInfo {
  model_version: string;
  dataset_note: string;
  primary_metrics: {
    algorithm: string;
    precision: number;
    recall: number;
    f1_score: number;
    confusion_matrix: number[][];
  };
  comparison_metrics: {
    algorithm: string;
    precision: number;
    recall: number;
    f1_score: number;
  };
}

