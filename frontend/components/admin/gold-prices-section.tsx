"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/icon";
import { LmReiPricesCard } from "@/components/lm-rei-prices-card";
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  StatCard,
  Textarea,
  TicketBadge,
  cx,
} from "@/components/ui";
import {
  ActiveBadge,
  Checkbox,
  NoticeAlert,
  RefreshButton,
  TABLE_CELL,
  TABLE_HEAD,
  TICKET_STATUSES,
  businessDateInputValue,
  sameId,
  useAdminSession,
  useRemoteData,
  type Notice,
  type StaffRole,
} from "@/components/admin/admin-shell";
import { api } from "@/lib/api";
import { errorMessage, formatBranchDisplayName, formatDate, formatDateTime, formatTime } from "@/lib/format";
import type {
  AdminDashboard,
  AdminStaff,
  AdminTicketList,
  BranchIdentity,
  Counter,
  GoldPriceData,
  Id,
  Service,
  Setting,
  Ticket,
  TicketStatus,
  User,
} from "@/lib/types";

const GoldPrices = dynamic(
  () => import("@/components/gold-prices").then((mod) => mod.GoldPrices),
  { loading: () => <LoadingState label="Memuat harga emas..." /> },
);

export function GoldPricesSection() {
  const { session } = useAdminSession();
  const branchCode = session.branch?.code;
  const resource = useRemoteData<GoldPriceData>(() => api.prices(branchCode), [branchCode]);
  const prices = resource.data;

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Referensi pelanggan" title="Harga Emas" description="Harga jual, harga kami beli, dan harga LM Raja Emas Indonesia sesuai wilayah cabang Anda." actions={<RefreshButton loading={resource.refreshing} onClick={() => void resource.reload(true)} />} />
      {resource.error && !prices ? <Card className="p-6"><ErrorState error={resource.error} onRetry={() => void resource.reload()} /></Card> : resource.loading ? <Card><LoadingState label="Memuat harga emas..." /></Card> : prices ? (
        <Card className="p-5 sm:p-6">
          {resource.error ? <Alert tone="danger" className="mb-4">Data terakhir masih ditampilkan. {errorMessage(resource.error)}</Alert> : null}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5D7DC] bg-gradient-to-r from-[#ECEEF2] via-[#F5F6F8] to-[#E5E7EB] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-white shadow-sm">
                <Icon name="goldBar" className="h-6 w-6" />
              </span>
              <div>
                <p className="font-black text-[#272A30]">Harga Emas Wilayah Cabang</p>
                <p className="mt-0.5 text-xs font-semibold text-[#8A6914]">Sumber: {prices.sumber || "API Harga REI"}</p>
              </div>
            </div>
            <Badge tone="gold">Diperbarui otomatis</Badge>
          </div>
          <GoldPrices data={prices} />
        </Card>
      ) : <Card><EmptyState icon="chart" title="Harga belum tersedia" description="Data harga emas belum dapat dimuat dari API REI." /></Card>}
      <LmReiPricesCard />
    </div>
  );
}

