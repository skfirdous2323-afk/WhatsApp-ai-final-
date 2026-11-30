"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  Receipt,
  MessageCircle,
  KeyRound,
  Activity,
  Settings,
  Menu,
  X,
  ShieldCheck,
  ChevronRight,
  LogOut,
} from "lucide-react";

const navigation = [
  {
    title: "MAIN MENU",
    items: [
      { label: "Overview", href: "/admin", icon: LayoutDashboard, active: true },
      { label: "Clinics", href: "/admin/clinics", icon: Building2 },
      { label: "Customers", href: "/admin/customers", icon: Users },
    ],
  },
  {
    title: "BUSINESS",
    items: [
      { label: "Subscriptions", href: "/admin/subscriptions", icon: CreditCard },
      { label: "Payments", href: "/admin/payments", icon: Receipt },
      { label: "WhatsApp", href: "/admin/whatsapp", icon: MessageCircle },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      { label: "Credentials", href: "/admin/credentials", icon: KeyRound },
      { label: "Activity Logs", href: "/admin/audit-logs", icon: Activity },
      { label: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebar = (
    <aside className="flex h-full w-[260px] flex-col bg-[#101b33] text-white">
      <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-6">
        <Link href="/admin" className="flex items-center gap-3">
          <div className="flex flex-col items-start gap-1">
            <Image
              src="/branding/zivexo-logo.png"
              alt="ZIVEXO"
              width={145}
              height={44}
              priority
              className="h-9 w-auto max-w-[145px] object-contain"
            />
            <span className="pl-1 text-[9px] font-semibold uppercase tracking-[2px] text-blue-300">
              Company Console
            </span>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-2 text-slate-400 hover:bg-white/10 lg:hidden"
          aria-label="Close menu"
        >
          <X size={20} />
        </button>
      </div>

      <div className="border-b border-white/10 px-5 py-5">
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.06] p-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/20 text-blue-300">
            <ShieldCheck size={19} />
          </div>
          <div>
            <p className="text-sm font-semibold">Company Admin</p>
            <p className="mt-0.5 text-xs text-slate-400">Authorized access</p>
          </div>
          <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400" />
        </div>
      </div>

      <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-6">
        {navigation.map((group) => (
          <div key={group.title}>
            <p className="mb-3 px-3 text-[10px] font-bold tracking-[1.7px] text-slate-500">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium transition ${
                      active
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-950/30"
                        : "text-slate-400 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <item.icon size={18} />
                    <span>{item.label}</span>
                    {active && <ChevronRight size={15} className="ml-auto" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl bg-white/[0.05] p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            System workspace
          </div>
          <p className="mt-2 text-[11px] leading-5 text-slate-500">
            ZIVEXO internal management portal
          </p>
        </div>
        <Link
          href="/dashboard"
          className="mt-3 flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-400 transition hover:bg-white/[0.07] hover:text-white"
        >
          <LayoutDashboard size={16} />
          Switch to Clinic Dashboard
        </Link>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-800">
      <div className="fixed inset-y-0 left-0 z-40 hidden lg:block">
        {sidebar}
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            className="absolute inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />
          <div className="relative h-full w-[280px] shadow-2xl">{sidebar}</div>
        </div>
      )}

      <div className="min-h-screen lg:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-5 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div>
              <p className="text-sm font-bold text-slate-800">Company Administration</p>
              <p className="hidden text-xs text-slate-400 sm:block">
                Manage your ZIVEXO business platform
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-700">ZIVEXO Admin</p>
              <p className="text-[11px] text-slate-400">Internal workspace</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <ShieldCheck size={20} />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] p-5 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
