export interface DisplayCalled {
  id: string;
  ticket_code: string;
  service_code: string;
  service_name: string;
  counter_name: string | null;
  called_at: string | null;
  call_count: number;
}

export interface DisplayNext {
  ticket_code: string;
  service_code: string;
  service_name: string;
  queue_number: number;
}

export interface DisplayService {
  id: string;
  code: string;
  name: string;
  avg_duration_minutes: number;
  active: boolean;
  sort_order: number;
}

export interface DisplayRead {
  called: DisplayCalled[];
  next: DisplayNext[];
  services: DisplayService[];
  server_time: string;
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

export async function fetchDisplay(signal?: AbortSignal): Promise<DisplayRead> {
  const response = await fetch(`${apiBaseUrl}/api/display`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Gagal memuat antrian (HTTP ${response.status})`);
  }
  const payload: unknown = await response.json();
  if (typeof payload !== "object" || payload === null) {
    throw new Error("Format data antrian tidak valid");
  }
  const candidate = payload as Record<string, unknown>;
  if (!Array.isArray(candidate.called) || !Array.isArray(candidate.next) || !Array.isArray(candidate.services)) {
    throw new Error("Format data antrian tidak lengkap");
  }
  return payload as DisplayRead;
}
