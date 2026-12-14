"use client";

import { useEffect, useState } from "react";
import { CountersSection } from "@/components/admin/counters-section";
import { Card, ErrorState, Field, LoadingState, Select } from "@/components/ui";
import { useRemoteData } from "@/components/superadmin/superadmin-shell";
import { api } from "@/lib/api";
import { formatBranchDisplayName } from "@/lib/format";
import type { BranchListResponse, User } from "@/lib/types";

export function SuperadminCountersSection({ currentUser }: { currentUser: User }) {
  const branches = useRemoteData<BranchListResponse>(() => api.superadminBranches(), []);
  const [branchId, setBranchId] = useState("");

  useEffect(() => {
    const items = branches.data?.items ?? [];
    if (items.length && !branchId) {
      setBranchId(String(items[0].id));
    }
  }, [branches.data, branchId]);

  if (branches.loading) {
    return <Card className="p-6"><LoadingState label="Memuat daftar cabang..." /></Card>;
  }
  if (branches.error && !branches.data) {
    return <Card className="p-6"><ErrorState error={branches.error} onRetry={() => void branches.reload()} /></Card>;
  }

  const branchItems = branches.data?.items ?? [];

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="max-w-md">
          <Field label="Pilih cabang" htmlFor="superadmin-counter-branch">
            <Select
              id="superadmin-counter-branch"
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
            >
              {branchItems.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {formatBranchDisplayName(b.name)} ({b.code})
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>
      {branchId ? <CountersSection key={branchId} currentUser={currentUser} branchId={branchId} /> : null}
    </div>
  );
}
