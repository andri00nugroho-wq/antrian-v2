import type {
  AdminDashboard,
  AdminJob,
  AdminJobList,
  AdminStaff,
  AdminTicketList,
  ActivityLogListResponse,
  Branch,
  BranchIdentity,
  BranchInput,
  BranchListResponse,
  BranchOnboardingInput,
  BranchOnboardingResult,
  BranchStaffSyncResult,
  BranchTrafficDetail,
  BusyHoursReport,
  Counter,
  CounterDashboard,
  CrmCustomerListResponse,
  CrmTicketStatus,
  CustomerApiConfig,
  CustomerApiConfigUpdate,
  CustomerListResponse,
  DialIdWebhookEventListResponse,
  SuperadminWaOverview,
  SuperadminTvVideo,
  SuperadminTvVideoUpdate,
  SuperadminQueueAutomation,
  SuperadminQueueAutomationUpdate,
  SuperadminWaTemplates,
  SuperadminWaTemplatesUpdate,
  DailyReport,
  DisplayData,
  GlobalTicketDetail,
  GlobalTicketListResponse,
  GoldPriceData,
  Id,
  JobStatus,
  KioskQr,
  KioskTicketReceipt,
  LoginResponse,
  ManagedUserInput,
  MediaUploadRead,
  ReiBranchListResponse,
  Service,
  Setting,
  StaffDirectoryListResponse,
  StaffDirectorySyncResult,
  SuperadminActivityFilters,
  SuperadminTicketFilters,
  Ticket,
  TicketActionResult,
  TicketDetail,
  TicketRatingInfo,
  TicketStatus,
  SuperadminDashboard,
  User,
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
const TOKEN_KEY = "antrian_access_token";
const USER_KEY = "antrian_user";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

let branchesCache: { at: number; data: BranchListResponse } | null = null;
let branchesInFlight: Promise<BranchListResponse> | null = null;
const BRANCHES_CACHE_TTL_MS = 30_000;

const readCache = new Map<string, { at: number; data: unknown }>();
const readInFlight = new Map<string, Promise<unknown>>();

function cachedGet<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = readCache.get(key);
  if (hit && now - hit.at < ttlMs) {
    return Promise.resolve(hit.data as T);
  }
  const pending = readInFlight.get(key);
  if (pending) {
    return pending as Promise<T>;
  }
  const req = loader()
    .then((data) => {
      readCache.set(key, { at: Date.now(), data });
      return data;
    })
    .finally(() => {
      readInFlight.delete(key);
    });
  readInFlight.set(key, req);
  return req;
}

export function invalidateReadCache(prefix?: string): void {
  if (!prefix) {
    readCache.clear();
    readInFlight.clear();
    return;
  }
  for (const k of Array.from(readCache.keys())) {
    if (k.startsWith(prefix)) readCache.delete(k);
  }
}

export function invalidateSuperadminBranchesCache(): void {
  branchesCache = null;
  branchesInFlight = null;
}

export function clearAccessToken(): void {
  invalidateSuperadminBranchesCache();
  invalidateReadCache();
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(USER_KEY);
    return value ? (JSON.parse(value) as User) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: User): void {
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

type QueryValue = string | number | boolean | null | undefined;

function queryString(query?: Record<string, QueryValue>): string {
  if (!query) return "";
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  });
  const result = params.toString();
  return result ? `?${result}` : "";
}

async function request<T>(path: string, init: RequestInit = {}, timeoutMs = 20000): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const abort = () => controller.abort();
  if (init.signal) {
    if (init.signal.aborted) controller.abort();
    else init.signal.addEventListener("abort", abort, { once: true });
  }
  const fetchInit: RequestInit = {
    cache: "no-store",
    ...init,
    headers,
    signal: controller.signal,
  };

  try {
    const response = await fetch(`${API_BASE}${path}`, fetchInit);
    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }

    if (!response.ok) {
      if (response.status === 401 && token && path !== "/api/auth/login" && path !== "/api/auth/staff-login") {
        clearAccessToken();
        window.dispatchEvent(new Event("antrian:auth-expired"));
      }
      const detail = payload as { detail?: unknown; message?: unknown } | null;
      const message =
        (typeof detail?.detail === "string" && detail.detail) ||
        (typeof detail?.message === "string" && detail.message) ||
        (typeof payload === "string" && payload) ||
        `Permintaan gagal (${response.status})`;
      throw new ApiError(message, response.status, payload);
    }

    return (response.status === 204 ? undefined : payload) as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("Koneksi ke server terlalu lama. Periksa jaringan lalu coba lagi.", 408);
    }
    if (error instanceof TypeError) {
      throw new ApiError("Tidak dapat terhubung ke server. Periksa koneksi atau coba lagi.", 0);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    init.signal?.removeEventListener("abort", abort);
  }
}

function post<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
}

function patch<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "PATCH", body: body === undefined ? undefined : JSON.stringify(body) });
}

function put<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "PUT", body: body === undefined ? undefined : JSON.stringify(body) });
}

function remove<T>(path: string): Promise<T> {
  return request<T>(path, { method: "DELETE" });
}

export function mediaUrl(value: string): string {
  if (!value.startsWith("/api/media/")) return value;
  return `${API_BASE}${value}`;
}

export const api = {
  health: () => request<{ status: string }>("/api/health"),
  publicBranches: () => request<BranchIdentity[]>("/api/public/branches"),
  kioskCustomerLookup: (phone: string, branch?: string) =>
    request<{ found: boolean; customer_name: string | null }>(`/api/kiosk/customer-lookup${queryString({ phone, branch })}`),
  createKioskTicket: (
    serviceId: Id,
    branch?: string,
    customerName?: string,
    phone?: string,
    idempotencyKey?: string,
  ) =>
    request<KioskTicketReceipt>(
      `/api/kiosk/tickets${queryString({ branch })}`,
      {
        method: "POST",
        body: JSON.stringify({ service_id: serviceId, customer_name: customerName, phone: phone }),
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
      },
      25000,
    ),
  backupTicket: (serviceId: Id, customerName?: string, phone?: string) =>
    post<Ticket>("/api/tickets/backup", {
      service_id: serviceId,
      customer_name: customerName || undefined,
      phone: phone || undefined,
    }),
  ticket: (token: string) => request<TicketDetail>(`/api/tickets/${encodeURIComponent(token)}`),
  ticketRatingInfo: (token: string) => request<TicketRatingInfo>(`/api/tickets/${encodeURIComponent(token)}/rating`),
  cancelTicket: (token: string) => post<TicketActionResult>(`/api/tickets/${encodeURIComponent(token)}/cancel`),
  surveyTicket: (token: string, rating: number, comment?: string) =>
    post<Ticket>(`/api/tickets/${encodeURIComponent(token)}/survey`, { rating, comment: comment || undefined }),
  display: (branch?: string) => request<DisplayData>(`/api/display${queryString({ branch })}`),
  displayTtsUrl: (text: string) => `${API_BASE}/api/display/tts${queryString({ text })}`,
  lmReiPrices: (refresh = false) =>
    request<import("./types").LmReiPriceList>(`/api/prices/lm-rei${queryString({ refresh: refresh ? "true" : undefined })}`),
  prices: (branch?: string, allRegions?: boolean) => {
    const url = `/api/prices${queryString({ branch, all_regions: allRegions ? "true" : undefined })}`;
    return cachedGet<GoldPriceData>(`prices:${url}`, 30_000, () => request<GoldPriceData>(url));
  },
  login: (email: string, password: string) => post<LoginResponse>("/api/auth/login", { email, password }),
  staffLogin: (username: string, pin: string, branch?: string) =>
    post<LoginResponse>("/api/auth/staff-login", { username, pin, ...(branch ? { branch } : {}) }),
  me: () => request<User>("/api/auth/me"),
  changePassword: (current_password: string, new_password: string) =>
    post<User>("/api/auth/change-password", { current_password, new_password }),
  realtimeTicket: (channel: string) =>
    post<{ ticket: string; expires_in: number }>("/api/realtime/ticket", { channel }),
  counterMine: (counterId?: Id, serviceId?: Id, allServices?: boolean) =>
    request<CounterDashboard>(`/api/counters/mine${queryString({ counter_id: counterId, service_id: serviceId, all_services: allServices })}`),
  callNext: (counterId: Id, serviceId?: Id, allServices?: boolean) => post<TicketActionResult>(`/api/counters/${encodeURIComponent(String(counterId))}/call-next${queryString({ service_id: serviceId, all_services: allServices })}`),
  pauseCounter: (counterId: Id, paused: boolean) =>
    post<{ counter_id: Id; paused: boolean; message: string }>(`/api/counters/${encodeURIComponent(String(counterId))}/pause`, { paused }),
  ticketAction: (ticketId: Id, action: "recall" | "skip" | "start" | "finish" | "cancel-service", body?: Record<string, unknown>) =>
    post<TicketActionResult>(`/api/tickets/${encodeURIComponent(String(ticketId))}/${action}`, body),
  counterTicketCrmStatus: (ticketId: Id, sync = false) =>
    request<CrmTicketStatus>(`/api/counters/tickets/${encodeURIComponent(String(ticketId))}/crm-status${queryString({ sync: sync ? "true" : undefined })}`),
  dailyReport: (date: string) => request<DailyReport>(`/api/reports/daily${queryString({ date })}`),
  busyHours: (date: string) => request<BusyHoursReport>(`/api/reports/busy-hours${queryString({ date })}`),
  uploadMedia: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<MediaUploadRead>("/api/admin/media", { method: "POST", body }, 300000);
  },
  adminDashboard: (date: string) => request<AdminDashboard>(`/api/admin/dashboard${queryString({ date })}`),
  adminServices: (branchId?: Id) => {
    const query = branchId ? `?branch_id=${encodeURIComponent(String(branchId))}` : "";
    return cachedGet<Service[]>(`admin:services:${branchId ?? "self"}`, 15_000, () =>
      request<Service[]>(`/api/admin/services${query}`),
    );
  },
  createService: (body: Omit<Service, "id" | "branch_id">) => {
    invalidateReadCache("admin:services");
    return post<Service>("/api/admin/services", body);
  },
  updateService: (id: Id, body: Partial<Omit<Service, "id" | "branch_id">>) => {
    invalidateReadCache("admin:services");
    return patch<Service>(`/api/admin/services/${encodeURIComponent(String(id))}`, body);
  },
  deleteService: (id: Id) => {
    invalidateReadCache("admin:services");
    return remove<unknown>(`/api/admin/services/${encodeURIComponent(String(id))}`);
  },
  adminCounters: (branchId?: Id) => {
    const query = branchId ? `?branch_id=${encodeURIComponent(String(branchId))}` : "";
    return cachedGet<Counter[]>(`admin:counters:${branchId ?? "self"}`, 15_000, () =>
      request<Counter[]>(`/api/admin/counters${query}`),
    );
  },
  adminCounterSource: (branchId?: Id) => {
    const query = branchId ? `?branch_id=${encodeURIComponent(String(branchId))}` : "";
    return request<{ source: "local" | "monitor_cs" }>(`/api/admin/counters/source${query}`);
  },
  createCounter: (body: Omit<Counter, "id" | "branch_id" | "service">, branchId?: Id) => {
    const query = branchId ? `?branch_id=${encodeURIComponent(String(branchId))}` : "";
    invalidateReadCache("admin:counters");
    return post<Counter>(`/api/admin/counters${query}`, body);
  },
  updateCounter: (id: Id, body: Partial<Omit<Counter, "id" | "branch_id" | "service">>, branchId?: Id) => {
    const query = branchId ? `?branch_id=${encodeURIComponent(String(branchId))}` : "";
    invalidateReadCache("admin:counters");
    return patch<Counter>(`/api/admin/counters/${encodeURIComponent(String(id))}${query}`, body);
  },
  deleteCounter: (id: Id, branchId?: Id) => {
    const query = branchId ? `?branch_id=${encodeURIComponent(String(branchId))}` : "";
    invalidateReadCache("admin:counters");
    return remove<unknown>(`/api/admin/counters/${encodeURIComponent(String(id))}${query}`);
  },
  adminStaff: () => request<AdminStaff[]>("/api/admin/staff"),
  createStaff: (body: { name: string; email: string; password: string; role: string; counter_id: Id | null; active: boolean }) =>
    post<AdminStaff>("/api/admin/staff", body),
  updateStaff: (id: Id, body: Partial<{ name: string; password: string; role: string; counter_id: Id | null; active: boolean }>) =>
    patch<AdminStaff>(`/api/admin/staff/${encodeURIComponent(String(id))}`, body),
  deleteStaff: (id: Id) => remove<unknown>(`/api/admin/staff/${encodeURIComponent(String(id))}`),
  adminSettings: () => cachedGet<Setting[]>("admin:settings", 15_000, () => request<Setting[]>("/api/admin/settings")),
  adminStaffDirectory: (params: { search?: string; refresh?: boolean } = {}) =>
    request<StaffDirectoryListResponse>(`/api/admin/staff-directory${queryString(params)}`),
  updateSettings: (settings: Record<string, unknown>) => {
    invalidateReadCache("admin:settings");
    return put<Setting[]>("/api/admin/settings", { settings });
  },
  adminTickets: (filters: { date?: string; status?: TicketStatus; service_id?: Id; search?: string; limit?: number }) =>
    request<AdminTicketList>(`/api/admin/tickets${queryString({ ...filters, limit: filters.limit ?? 100 })}`),
  updateXrf: (id: Id, xrfReference: string, xrfResult: string) =>
    patch<Ticket>(`/api/admin/tickets/${encodeURIComponent(String(id))}/xrf`, {
      xrf_reference: xrfReference,
      xrf_result: xrfResult,
    }),
  adminJobs: (status?: JobStatus, limit = 200) =>
    request<AdminJobList>(`/api/admin/jobs${queryString({ status, limit })}`),
  retryJob: (id: Id) => post<AdminJob>(`/api/admin/jobs/${encodeURIComponent(String(id))}/retry`),
  superadminDashboard: () => cachedGet<SuperadminDashboard>("superadmin:dashboard", 5_000, () => request<SuperadminDashboard>("/api/superadmin/dashboard")),
  superadminBranchTraffic: (branchId: Id) => request<BranchTrafficDetail>(`/api/superadmin/branches/${branchId}/traffic`),
  superadminBranches: (force = false) => {
    const now = Date.now();
    if (!force && branchesCache && now - branchesCache.at < BRANCHES_CACHE_TTL_MS) {
      return Promise.resolve(branchesCache.data);
    }
    if (!force && branchesInFlight) {
      return branchesInFlight;
    }
    branchesInFlight = request<BranchListResponse>("/api/superadmin/branches")
      .then((data) => {
        branchesCache = { at: Date.now(), data };
        return data;
      })
      .finally(() => {
        branchesInFlight = null;
      });
    return branchesInFlight;
  },
  superadminTickets: (filters: SuperadminTicketFilters = {}) =>
    request<GlobalTicketListResponse>(`/api/superadmin/tickets${queryString({ ...filters, limit: filters.limit ?? 50, offset: filters.offset ?? 0 })}`),
  superadminTicket: (ticketId: Id) =>
    request<GlobalTicketDetail>(`/api/superadmin/tickets/${encodeURIComponent(String(ticketId))}`),
  superadminDeleteTicket: (ticketId: Id) =>
    remove<{ deleted_count: number }>(`/api/superadmin/tickets/${encodeURIComponent(String(ticketId))}`),
  superadminBulkDeleteTickets: (body: {
    ticket_ids?: Id[];
    delete_all?: boolean;
    branch_id?: Id;
    ticket_date?: string;
    status?: string;
    service_id?: Id;
    service_code?: string;
    search?: string;
  }) => post<{ deleted_count: number }>("/api/superadmin/tickets/bulk-delete", body),
  superadminActivity: (filters: SuperadminActivityFilters = {}) =>
    request<ActivityLogListResponse>(`/api/superadmin/activity${queryString({ ...filters, limit: filters.limit ?? 50, offset: filters.offset ?? 0 })}`),
  superadminDialIdWebhooks: (filters: { limit?: number; offset?: number } = {}) =>
    request<DialIdWebhookEventListResponse>(`/api/superadmin/webhooks/dial-id${queryString({ limit: filters.limit ?? 50, offset: filters.offset ?? 0 })}`),
  superadminReiBranches: () => request<ReiBranchListResponse>("/api/superadmin/rei-branches"),
  createBranch: (body: BranchInput) => {
    invalidateSuperadminBranchesCache();
    return post<Branch>("/api/superadmin/branches", body);
  },
  onboardBranchAdmin: (body: BranchOnboardingInput) => {
    invalidateSuperadminBranchesCache();
    return post<BranchOnboardingResult>("/api/superadmin/branch-onboarding", body);
  },
  updateBranch: (id: Id, body: Partial<Omit<BranchInput, "code">>) => {
    invalidateSuperadminBranchesCache();
    return patch<Branch>(`/api/superadmin/branches/${encodeURIComponent(String(id))}`, body);
  },
  superadminUsers: (filters: { branch_id?: Id; role?: User["role"] } = {}) =>
    request<User[]>(`/api/superadmin/users${queryString(filters)}`),
  createManagedUser: (body: ManagedUserInput) => post<User>("/api/superadmin/users", body),
  updateManagedUser: (id: Id, body: Partial<ManagedUserInput>) =>
    patch<User>(`/api/superadmin/users/${encodeURIComponent(String(id))}`, body),
  unblockManagedUserLogin: (id: Id) =>
    post<User>(`/api/superadmin/users/${encodeURIComponent(String(id))}/unblock-login`),
  superadminBranchServices: (branchId: Id) =>
    request<Service[]>(`/api/superadmin/branches/${encodeURIComponent(String(branchId))}/services`),
  createSuperadminService: (branchId: Id, body: { code: string; name: string; avg_duration_minutes: number; active: boolean; sort_order: number }) =>
    post<Service>(`/api/superadmin/branches/${encodeURIComponent(String(branchId))}/services`, body),
  createSuperadminServiceBatch: (body: {
    code: string;
    name: string;
    avg_duration_minutes: number;
    active: boolean;
    sort_order: number;
    apply_all: boolean;
    branch_ids: Id[];
  }) => post<{ created: Service[]; skipped_branches: string[] }>("/api/superadmin/services/batch", body),
  updateSuperadminService: (id: Id, body: Partial<{ code: string; name: string; avg_duration_minutes: number; active: boolean; sort_order: number }>) =>
    patch<Service>(`/api/superadmin/services/${encodeURIComponent(String(id))}`, body),
  deleteSuperadminService: (id: Id) =>
    remove<unknown>(`/api/superadmin/services/${encodeURIComponent(String(id))}`),
  deleteManagedUser: (id: Id) => remove<void>(`/api/superadmin/users/${encodeURIComponent(String(id))}`),
  superadminCustomerApiConfig: () => request<CustomerApiConfig>("/api/superadmin/customer-api-config"),
  superadminUpdateCustomerApiConfig: (body: CustomerApiConfigUpdate) =>
    put<CustomerApiConfig>("/api/superadmin/customer-api-config", body),
  superadminCustomers: (filters: { branch_id?: Id; search?: string; date_from?: string; date_to?: string; transaction_outcome?: string; limit?: number; offset?: number } = {}) =>
    request<CustomerListResponse>(`/api/superadmin/customers${queryString(filters)}`),
  superadminCrmCustomers: (filters: { search?: string; reviewed?: boolean; limit?: number; offset?: number } = {}) =>
    request<CrmCustomerListResponse>(`/api/superadmin/crm-customers${queryString(filters)}`),
  superadminBulkDeleteCustomers: (body: {
    customers?: Array<{ branch_id: Id; phone?: string | null; customer_name?: string | null }>;
    delete_all?: boolean;
    branch_id?: Id;
    search?: string;
    transaction_outcome?: string;
  }) => post<{ deleted_count: number }>("/api/superadmin/customers/bulk-delete", body),
  superadminStaffDirectory: (filters: { branch?: string; search?: string; limit?: number; offset?: number } = {}) =>
    request<StaffDirectoryListResponse>(`/api/superadmin/staff-directory${queryString(filters)}`),
  superadminSyncStaffDirectory: () =>
    post<StaffDirectorySyncResult>("/api/superadmin/staff-directory/sync"),
  superadminWaOverview: () => request<SuperadminWaOverview>("/api/superadmin/whatsapp-overview"),
  superadminWaTemplates: (branchId?: Id | null) =>
    request<SuperadminWaTemplates>(
      `/api/superadmin/wa-templates${branchId ? queryString({ branch_id: branchId }) : ""}`
    ),
  updateSuperadminWaTemplates: (body: SuperadminWaTemplatesUpdate) =>
    put<SuperadminWaTemplates>("/api/superadmin/wa-templates", body),
  superadminTvVideo: (branchId?: Id | null) =>
    request<SuperadminTvVideo>(
      `/api/superadmin/tv-video${branchId ? queryString({ branch_id: branchId }) : ""}`
    ),
  updateSuperadminTvVideo: (body: SuperadminTvVideoUpdate) =>
    put<SuperadminTvVideo>("/api/superadmin/tv-video", body),
  superadminQueueAutomation: (branchId?: Id | null) =>
    request<SuperadminQueueAutomation>(
      `/api/superadmin/queue-automation${branchId ? queryString({ branch_id: branchId }) : ""}`
    ),
  updateSuperadminQueueAutomation: (body: SuperadminQueueAutomationUpdate) =>
    put<SuperadminQueueAutomation>("/api/superadmin/queue-automation", body),
  uploadSuperadminMedia: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<MediaUploadRead>("/api/superadmin/media", { method: "POST", body }, 300000);
  },
  superadminSyncBranchStaff: (branchId: Id) =>
    post<BranchStaffSyncResult>(`/api/superadmin/branches/${encodeURIComponent(String(branchId))}/sync-staff`),
};
