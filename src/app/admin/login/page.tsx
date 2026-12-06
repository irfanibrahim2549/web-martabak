"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { MobileShell } from "@/components/MobileShell";
import { BrandLogo } from "@/components/BrandLogo";
import { hasDemoAdminCookie } from "@/components/admin/AdminAuthGuard";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { DEMO_ADMIN_COOKIE, isSupabaseConfigured } from "@/lib/supabase/config";

export default function AdminLoginPage() {
  const router = useRouter();
  const isLiveSupabase = isSupabaseConfigured();

  const [email, setEmail] = useState(
    isLiveSupabase ? "" : "admin@martabakmantab.id"
  );
  const [password, setPassword] = useState(isLiveSupabase ? "" : "admin123");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isLiveSupabase) {
      if (hasDemoAdminCookie()) {
        router.replace("/admin");
      }
      return;
    }

    const supabase = getSupabaseBrowserClient();
    supabase?.auth
      .getSession()
      .then(({ data: { session } }: { data: { session: Session | null } }) => {
        if (session?.user) {
          router.replace("/admin");
        }
      });
  }, [isLiveSupabase, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg("Email dan password wajib diisi.");
      return;
    }

    setIsLoading(true);
    try {
      if (!isLiveSupabase) {
        document.cookie = `${DEMO_ADMIN_COOKIE}=1; path=/; max-age=86400; SameSite=Lax`;
        router.push("/admin");
        router.refresh();
        return;
      }

      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        throw new Error("Konfigurasi Supabase belum lengkap.");
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        throw new Error(
          error.message === "Invalid login credentials"
            ? "Email atau password salah."
            : error.message
        );
      }

      router.push("/admin");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal masuk ke admin.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <MobileShell className="justify-between">
      {/* Branded Green Top Bar */}
      <div className="bg-[#004e2f] px-[20px] py-[16px] flex items-center justify-between">
        <BrandLogo variant="on-dark" height={36} />
        <Link
          href="/"
          className="text-[12px] font-bold text-[#fbab17] hover:underline transition-colors"
        >
          Lihat Menu →
        </Link>
      </div>

      <div className="my-auto px-[20px] py-[28px] flex flex-col gap-[20px]">
        <div className="flex flex-col gap-[6px]">
          <span className="inline-flex w-fit bg-[#fef6e0] text-[#8c5a00] font-bold text-[11px] px-[10px] py-[4px] rounded-full">
            Admin Panel
          </span>
          <h1 className="font-extrabold text-[22px] leading-[30px] text-[#1a2420]">
            Masuk ke Kelola Menu
          </h1>
          <p className="text-[13px] leading-[18px] text-[#6b7b73]">
            Kelola kategori, varian reusable, foto menu, deskripsi, dan stok
            harian langsung dari HP.
          </p>
        </div>

        {!isLiveSupabase && (
          <div className="bg-[#e6f4ed] border border-[#b9dfc9] rounded-[14px] px-[14px] py-[10px] text-[12px] leading-[17px] text-[#004e2f]">
            <strong>Mode Demo Lokal:</strong> Variabel Supabase belum diisi di{" "}
            <code className="bg-white/80 px-[4px] rounded">.env.local</code>.
            Klik tombol masuk di bawah untuk mencoba dashboard admin secara
            lokal.
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-[14px]">
          <div className="flex flex-col gap-[6px]">
            <label
              htmlFor="admin-email"
              className="font-semibold text-[12px] leading-[16px] text-[#1a2420]"
            >
              Email Admin
            </label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@martabakmantab.id"
              autoComplete="email"
              className="bg-[#f9fbfa] border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[14px] py-[12px] rounded-[14px] text-[14px] text-[#1a2420] placeholder:text-[#94a39c]"
            />
          </div>

          <div className="flex flex-col gap-[6px]">
            <label
              htmlFor="admin-password"
              className="font-semibold text-[12px] leading-[16px] text-[#1a2420]"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              className="bg-[#f9fbfa] border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[14px] py-[12px] rounded-[14px] text-[14px] text-[#1a2420] placeholder:text-[#94a39c]"
            />
          </div>

          {errorMsg && (
            <div className="bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] rounded-[14px] px-[12px] py-[10px] text-[12px] font-medium">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="mt-[4px] w-full h-[48px] bg-[#004e2f] hover:bg-[#003b23] disabled:opacity-70 text-white font-bold text-[14px] rounded-[14px] flex items-center justify-center cursor-pointer transition-colors"
          >
            {isLoading ? "Memverifikasi..." : "Masuk ke Admin"}
          </button>
        </form>
      </div>

      <p className="text-center text-[11px] text-[#6b7b73] pb-[20px]">
        Martabak Madura MANTAB • Mobile-First Admin
      </p>
    </MobileShell>
  );
}
