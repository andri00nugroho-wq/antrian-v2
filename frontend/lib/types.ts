export type Id = string | number;
export type TicketStatus = "waiting" | "called" | "serving" | "completed" | "skipped" | "cancelled";
export type StandardServiceCode = "A" | "B" | "C" | "D";
export type UserRole = "superadmin" | "admin" | "staff" | string;
export type JobStatus = "pending" | "queued" | "processing" | "done" | "failed";

export interface BranchIdentity {
  id: Id;
  code: string;
  name: string;
  active: boolean;
  address?: string | null;
  city?: string | null;
  province?: string | null;
  hours?: string | null;
  map_link?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface Branch extends BranchIdentity {
  gold_karat_region: string;
  gold_buyback_region: string;
  created_at: string;
}

export interface BranchListResponse {
  items: Branch[];
}

export interface BranchInput {
  code: string;
  name: string;
  gold_karat_region: string;
  gold_buyback_region: string;
  active: boolean;
}

export interface ReiBranch {
  source_id: string;
  code: string;
  name: string;
  local_branch_id: Id | null;
  linked: boolean;
}

export interface ReiBranchListResponse {
  items: ReiBranch[];
}

export interface BranchAdminInput {
  name: string;
  email: string;
  password: string;
  active: boolean;
}

export interface BranchOnboardingInput {
  branch: BranchInput;
  admin: BranchAdminInput;
}

export interface BranchOnboardingResult {
  branch: Branch;
  user: User;
  branch_created: boolean;
}

export interface BranchTrafficSummary {
  branch_id: Id;
  branch_code: string;
  branch_name: string;
  active: boolean;
  waiting_count: number;
  called_count: number;
  serving_count: number;
  completed_count: number;
  skipped_count: number;
  cancelled_count: number;
  total_today: number;
  active_queue_count: number;
  avg_wait_minutes: number | null;
}

export interface BranchTrafficService {
  service_id: Id;
  service_code: string;
  service_name: string;
  waiting_count: number;
  called_count: number;
  serving_count: number;
  completed_count: number;
  total_today: number;
}

export interface BranchTrafficTicket {
  id: Id;
  ticket_code: string;
  customer_name?: string | null;
  phone?: string | null;
  status: TicketStatus;
  service_code: string;
  service_name: string;
  counter_name?: string | null;
  call_count: number;
  queued_at: string;
  called_at?: string | null;
  started_at?: string | null;
}

export interface BranchTrafficDetail {
  summary: BranchTrafficSummary;
  services: BranchTrafficService[];
  active_tickets: BranchTrafficTicket[];
}

export interface TicketRatingInfo {
  ticket_code: string;
  status: TicketStatus;
  branch_name: string;
  service_name: string;
  counter_name?: string | null;
  staff_name?: string | null;
  completed_at?: string | null;
  satisfaction_rating?: number | null;
  satisfaction_comment?: string | null;
}

export interface SuperadminDashboard {
  branches: number;
  active_branches: number;
  branch_admins: number;
  staff: number;
  tickets_today: number;
  pending_jobs: number;
  busiest_branches: BranchTrafficSummary[];
}

export interface ManagedUserInput {
  name: string;
  email: string;
  password?: string;
  role: "superadmin" | "admin" | "staff";
  branch_id: Id | null;
  counter_id: Id | null;
  active: boolean;
  password_change_count?: number;
}

export interface MediaUploadRead {
  url: string;
  filename: string;
  content_type: string;
  size_bytes: number;
}

export interface Service {
  id: Id;
  branch_id: Id;
  code: string;
  name: string;
  avg_duration_minutes: number;
  active: boolean;
  sort_order: number;
}

export interface Counter {
  id: Id;
  branch_id: Id;
  name: string;
  service_id: Id | null;
  active: boolean;
  service?: Service | null;
}

export interface Ticket {
  id: Id;
  branch_id: Id;
  ticket_date: string;
  service_id: Id;
  queue_number: number;
  ticket_code: string;
  customer_name: string | null;
  phone: string | null;
  token: string;
  status: TicketStatus;
  counter_id: Id | null;
  served_by: Id | null;
  call_count: number;
  queued_at: string;
  called_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  xrf_reference: string | null;
  xrf_result: string | null;
  transaction_outcome?: "transacted" | "no_transaction" | string | null;
  satisfaction_rating: number | null;
  satisfaction_comment: string | null;
  service: Service;
  counter: Counter | null;
  created_at?: string;
}

export interface TicketDetail extends Ticket {
  position: number;
  estimate_minutes: number;
  waiting_count: number;
  branch_name?: string | null;
  current_serving_code?: string | null;
}

export interface ActivityLog {
  id: Id;
  branch_id: Id | null;
  branch: BranchIdentity | null;
  actor_id: Id | null;
  actor_name: string;
  actor_email: string | null;
  actor_role: UserRole | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface GlobalTicket extends Ticket {
  branch: BranchIdentity;
}

export interface GlobalTicketDetail extends GlobalTicket {
  activities: ActivityLog[];
}

export interface GlobalTicketListResponse {
  items: GlobalTicket[];
  total: number;
}

export interface ActivityLogListResponse {
  items: ActivityLog[];
  total: number;
}

export interface DialIdWebhookEvent {
  id: string;
  event_type: string;
  provider_event_id: string;
  created_at: string;
  message_id: string | null;
  customer_phone: string | null;
  content: string | null;
}

export interface DialIdWebhookEventListResponse {
  items: DialIdWebhookEvent[];
  total: number;
  limit: number;
  offset: number;
}

export interface SuperadminTicketFilters {
  branch_id?: Id;
  date?: string;
  status?: TicketStatus;
  service_id?: Id;
  service_code?: StandardServiceCode;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface SuperadminActivityFilters {
  branch_id?: Id;
  actor_id?: Id;
  action?: string;
  entity_type?: string;
  entity_id?: string;
  date?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface CrmTicketStatus {
  enabled: boolean;
  can_finish: boolean;
  status: string;
  visit_status?: string | null;
  visit_outcome?: string | null;
  suggested_outcome?: "transacted" | "no_transaction" | null;
  message: string;
}

export interface TicketActionResult {
  ticket: Ticket;
  message?: string;
}

export interface User {
  id: Id;
  branch_id: Id | null;
  branch?: BranchIdentity | null;
  name: string;
  email: string;
  role: UserRole;
  counter_id: Id | null;
  active: boolean;
  password_change_count?: number;
  login_locked_until: string | null;
  login_blocked: boolean;
}

export interface AdminStaff extends User {
  created_at?: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface KioskQr {
  token: string;
  qr_payload: string;
  expires_at: string;
  kiosk_id: string;
  branch: BranchIdentity;
}

export interface KioskTicketReceipt {
  ticket_code: string;
  service_name: string;
  branch_name: string;
  queued_at: string;
  token: string;
  customer_name: string | null;
  phone: string | null;
}

export interface CalledTicket {
  id: Id;
  ticket_code: string;
  service_code: string;
  service_name: string;
  counter_name: string | null;
  called_at: string | null;
  call_count: number;
}

export interface NextTicket {
  ticket_code: string;
  service_code: string;
  service_name: string;
  queue_number: number;
}

export interface ServingTicket {
  id: Id;
  ticket_code: string;
  service_code: string;
  service_name: string;
  counter_name: string | null;
  started_at: string;
}

export interface TvVideoConfig {
  enabled: boolean;
  url: string;
  title: string;
}

export interface GoldPriceRow {
  produk: string;
  harga: number;
  harga_format?: string | null;
  kadar?: string | null;
  karat?: string | null;
}

export interface GoldPriceRegion {
  id: string;
  nama: string;
  harga: GoldPriceRow[];
}

export interface GoldPriceTable {
  judul: string;
  kolom: string[];
  wilayah: GoldPriceRegion[];
}

export interface GoldPriceData {
  diperbarui: string | null;
  sumber: string | null;
  mata_uang: string;
  satuan: string;
  tabel: Record<string, GoldPriceTable>;
}

export interface GoldPriceHistoryPoint {
  date: string;
  jual: number;
  beli: number;
}

export interface LmReiPriceItem {
  code: string;
  name: string;
  weight_grams: number;
  price: number;
  price_format: string;
}

export interface LmReiPriceList {
  source: string;
  updated_at: string;
  items: LmReiPriceItem[];
}

export interface DisplayData {
  branch: BranchIdentity;
  called: CalledTicket[];
  serving: ServingTicket[];
  next: NextTicket[];
  services: Service[];
  tv_video: TvVideoConfig;
  gold_prices: GoldPriceData | null;
  gold_price_history?: GoldPriceHistoryPoint[];
  lm_rei_prices?: LmReiPriceList | null;
  server_time: string;
}

export interface CounterDashboard {
  counter: Counter;
  active_ticket: Ticket | null;
  waiting: Ticket[];
  paused?: boolean;
  monitor_cs_staff_name?: string | null;
}

export interface DailyReportItem {
  service_id: Id;
  service_code: string;
  service_name: string;
  total: number;
  waiting: number;
  called: number;
  serving: number;
  completed: number;
  skipped: number;
  cancelled: number;
  average_duration_minutes: number;
}

export interface DailyReport {
  date: string;
  items: DailyReportItem[];
  totals: {
    total: number;
    completed: number;
    cancelled: number;
    average_duration_minutes: number;
  };
}

export interface BusyHoursReport {
  date: string;
  items: Array<{ hour: number; count: number }>;
}

export interface AdminDashboard {
  branch: BranchIdentity;
  daily: DailyReport;
  busy_hours: BusyHoursReport;
  active_waiting: number;
  active_serving: number;
  pending_jobs: number;
}

export interface AdminTicketList {
  items: Ticket[];
  total: number;
}

export interface Setting {
  key: string;
  value: unknown;
}

export interface AdminJob {
  id: Id;
  branch_id: Id;
  job_type: string;
  payload: Record<string, unknown>;
  status: JobStatus;
  attempts: number;
  max_attempts: number;
  available_at: string;
  unique_key: string | null;
  last_error: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface AdminJobList {
  items: AdminJob[];
  total: number;
}

export interface QueueMessage<T = unknown> {
  channel: string;
  event: string;
  data: T;
  sent_at: string;
}

export interface CustomerRecord {
  branch_id: Id;
  branch_code: string;
  branch_name: string;
  customer_name: string | null;
  phone: string | null;
  total_visits: number;
  completed_visits: number;
  transacted_count: number;
  no_transaction_count: number;
  last_visit_at: string;
  last_ticket_code: string | null;
  last_service_name: string | null;
  last_status: TicketStatus;
  last_transaction_outcome: string | null;
  last_xrf_result: string | null;
  last_rating: number | null;
  last_rating_comment?: string | null;
}

export interface CustomerListResponse {
  total: number;
  limit: number;
  offset: number;
  items: CustomerRecord[];
}

export interface CustomerApiConfig {
  enabled: boolean;
  has_api_key: boolean;
  api_key_masked: string | null;
  api_key_label: string;
  notes: string;
  endpoint_path: string;
  staff_endpoint_path?: string;
  staff_sheet_url?: string;
  rate_limit_per_minute: number;
  daily_quota: number;
  max_limit_per_request: number;
  max_response_kb: number;
  allowed_ips: string;
  daily_requests_used: number;
  daily_bytes_used: number;
  updated_at: string | null;
  last_used_at: string | null;
  plain_api_key?: string | null;
}

export interface CustomerApiConfigUpdate {
  enabled: boolean;
  api_key_label: string;
  notes: string;
  staff_sheet_url?: string | null;
  rate_limit_per_minute: number;
  daily_quota: number;
  max_limit_per_request: number;
  max_response_kb: number;
  allowed_ips: string;
  api_key?: string | null;
  generate_new_key?: boolean;
  clear_key?: boolean;
}

export interface StaffDirectoryEntry {
  nip: string;
  name: string;
  branch_label: string;
  company: string;
  sub_division: string;
  position: string;
  employment_status: string;
  phone: string;
  email: string;
}

export interface StaffDirectoryListResponse {
  total: number;
  limit: number;
  offset: number;
  source?: string;
  synced_at?: string | null;
  items: StaffDirectoryEntry[];
}

export interface StaffDirectorySyncResult {
  total: number;
  created: number;
  updated: number;
  deleted: number;
  synced_at: string;
}

export interface BranchStaffSyncResult {
  branch_id: Id;
  branch_code: string;
  branch_name: string;
  created_count: number;
  skipped_count: number;
  matched_branch_labels: string[];
  default_password: string;
}

export interface SuperadminWaKindCount {
  kind: string;
  total: number;
  sent: number;
  failed: number;
}

export interface SuperadminWaBranchUsage {
  branch_id: Id;
  branch_code: string;
  branch_name: string;
  active: boolean;
  direct_configured: boolean;
  effective_wa_number: string;
  effective_phone_number_id: string;
  using_central_fallback: boolean;
  wa_tickets: number;
  wa_sessions: number;
  outbound_total: number;
  outbound_sent: number;
  outbound_failed: number;
  inbound_total: number;
}

export interface SuperadminWaOverview {
  server_enabled: boolean;
  server_api_base_url: string;
  server_wa_number: string;
  server_phone_number_id: string;
  total_wa_tickets: number;
  total_wa_sessions: number;
  total_outbound: number;
  total_inbound: number;
  outbound_sent: number;
  outbound_pending: number;
  outbound_failed: number;
  by_kind: SuperadminWaKindCount[];
  branches: SuperadminWaBranchUsage[];
}

export interface SuperadminWaTemplates {
  branch_id: Id | null;
  is_branch_override: boolean;
  templates: Record<string, string>;
  defaults: Record<string, string>;
  meta_templates?: Record<string, string>;
}

export interface SuperadminWaTemplatesUpdate {
  branch_id?: Id | null;
  templates?: Record<string, string>;
  meta_templates?: Record<string, string>;
  reset_to_default?: boolean;
}

export interface SuperadminTvVideo {
  branch_id: Id | null;
  is_branch_override: boolean;
  enabled: boolean;
  url: string;
  title: string;
}

export interface SuperadminTvVideoUpdate {
  branch_id?: Id | null;
  enabled?: boolean;
  url?: string;
  title?: string;
  reset_to_default?: boolean;
}

export interface SuperadminQueueAutomation {
  branch_id: Id | null;
  is_branch_override: boolean;
  reminder_enabled: boolean;
  reminder_threshold: number;
  qr_ttl_seconds: number;
  session_ttl_seconds: number;
}

export interface SuperadminQueueAutomationUpdate {
  branch_id?: Id | null;
  reminder_enabled?: boolean;
  reminder_threshold?: number;
  qr_ttl_seconds?: number;
  session_ttl_seconds?: number;
  reset_to_default?: boolean;
}

export interface CrmCustomerRecord {
  id: Id;
  crm_id: number;
  name: string;
  phone?: string | null;
  email?: string | null;
  gender?: string | null;
  religion?: string | null;
  birth_date?: string | null;
  is_google_maps_reviewed: boolean;
  crm_created_at?: string | null;
  synced_at: string;
}

export interface CrmCustomerSyncStatus {
  enabled: boolean;
  configured: boolean;
  interval_seconds: number;
  backfill_done: boolean;
  last_synced_crm_id: number;
  last_synced_at?: string | null;
  total_remote?: number | null;
  last_error?: string | null;
}

export interface CrmCustomerListResponse {
  total: number;
  items: CrmCustomerRecord[];
  sync_status: CrmCustomerSyncStatus;
}
