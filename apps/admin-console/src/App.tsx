import { useState } from "react";
import { BrowserRouter, Navigate, NavLink, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import {
  Bot,
  Building2,
  CreditCard,
  FileText,
  FolderKanban,
  LifeBuoy,
  LogOut,
  Menu,
  Package,
  Plug,
  ShieldCheck,
  Sliders,
  Users,
  X,
} from "lucide-react";
import { ErrorState, LoadingSkeleton, PrimaryButton, TextInput, ThemeToggle, Toast } from "../../../packages/ui/src";
import { apiClient, ApiError } from "./lib/api";
import {
  GlobalAgentsView,
  GlobalIntegrationsView,
  OrganizationsView,
  ProductsView,
  UsersView,
} from "./pages/AdminViews";
import {
  AuditSecurityView,
  BillingView,
  CmsView,
  ProjectsView,
  SystemConfigView,
  TicketsView,
} from "./pages/AdminPlatformViews";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } });

const LINKS = [
  { to: "/", label: "Organizations", icon: Building2 },
  { to: "/users", label: "User Management", icon: Users },
  { to: "/products", label: "Products", icon: Package },
  { to: "/agents", label: "Agent Management", icon: Bot },
  { to: "/integrations", label: "Integrations", icon: Plug },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/billing", label: "Billing", icon: CreditCard },
  { to: "/tickets", label: "Support", icon: LifeBuoy },
  { to: "/cms", label: "CMS", icon: FileText },
  { to: "/audit", label: "Audit & Security", icon: ShieldCheck },
  { to: "/system", label: "System Configuration", icon: Sliders },
];

function ConsoleShell() {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: user, isLoading } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      try {
        return await apiClient.getMe();
      } catch {
        return null;
      }
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl p-12">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F14] p-4">
        <div className="w-full max-w-md border border-[#26313B] bg-[#141A20] p-8 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img src="/ratvic-logo.png" alt="RATVIC" className="h-8 w-8 rounded-md object-contain" />
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">RATVIC ADMIN CONSOLE</p>
                <h1 className="mt-1 text-2xl font-semibold text-[#E8EDF2]">Sign in to console.ratvic.in</h1>
              </div>
            </div>
            <ThemeToggle />
          </div>
          {errMsg && <Toast variant="error" title="Sign in failed" description={errMsg} />}
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setErrMsg(null);
              try {
                await apiClient.login({ email, password });
                await qc.invalidateQueries({ queryKey: ["auth", "me"] });
              } catch (err) {
                setErrMsg(err instanceof ApiError ? err.message : "Invalid credentials");
              }
            }}
          >
            <TextInput id="ad-email" label="Admin Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextInput id="ad-pass" label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <PrimaryButton type="submit" className="w-full">
              Sign In
            </PrimaryButton>
          </form>
        </div>
      </div>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg p-12">
        <ErrorState
          title="Permission Denied (ADMIN Required)"
          description={`Signed in as ${user.email} (${user.role}). Only PLATFORM_ADMIN / ADMIN accounts may access console.ratvic.in.`}
          onRetry={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
        />
      </div>
    );
  }

  const navItems = (
    <nav className="space-y-1 p-3" aria-label="Admin Console Navigation">
      {LINKS.map((l) => {
        const Icon = l.icon;
        return (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === "/"}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 text-xs transition-colors ${
                isActive ? "border border-[#007A74] bg-[#007A74]/20 text-[#E8EDF2]" : "border border-transparent text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0 text-[#3DDC97]" /> {l.label}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#0B0F14] text-[#E8EDF2]">
      <aside className="hidden w-64 shrink-0 border-r border-[#26313B] bg-[#141A20] lg:flex lg:flex-col lg:justify-between">
        <div>
          <div className="flex h-16 items-center gap-2 border-b border-[#26313B] px-4 font-mono text-xs font-semibold tracking-[0.16em]">
            <img src="/ratvic-logo.png" alt="RATVIC" className="h-6 w-6 rounded object-contain" />
            <span>RATVIC <span className="text-[#3DDC97]">CONSOLE</span></span>
          </div>
          {navItems}
        </div>
        <div className="border-t border-[#26313B] p-4">
          <p className="truncate font-mono text-[11px] text-[#E8EDF2]">{user.fullName}</p>
          <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
          <button
            type="button"
            onClick={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
            className="mt-3 flex w-full items-center justify-center gap-1.5 border border-[#26313B] py-1.5 text-xs text-[#EF4444] hover:border-[#EF4444]/60"
          >
            <LogOut className="h-3.5 w-3.5" /> Log Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-[#26313B] bg-[#0B0F14] px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Toggle admin navigation"
              onClick={() => setMobileOpen((v) => !v)}
              className="border border-[#26313B] bg-[#141A20] p-1.5 lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <span className="font-mono text-xs text-[#94A3B8]">
              INTERNAL CONTROL PLANE // <span className="text-[#3DDC97]">ADMIN ENFORCED</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span className="hidden border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-xs text-[#E8EDF2] sm:inline-flex sm:items-center sm:gap-2">
              <span className="max-w-[120px] truncate font-medium">{user.fullName}</span>
              <span className="font-mono text-[11px] text-[#94A3B8] hidden xl:inline">{user.email}</span>
            </span>
            <span className="hidden border border-[#26313B] bg-[#141A20] px-2.5 py-1 font-mono text-[11px] text-[#3DDC97] md:inline-block">
              ROLE: {user.role}
            </span>
            <button
              type="button"
              onClick={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
              className="inline-flex items-center gap-1.5 border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-xs font-medium text-[#EF4444] hover:border-[#EF4444]/60"
            >
              <LogOut className="h-3.5 w-3.5" /> Log Out
            </button>
          </div>
        </header>

        {mobileOpen && (
          <div className="border-b border-[#26313B] bg-[#141A20] lg:hidden">
            {navItems}
            <div className="border-t border-[#26313B] px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
                className="shrink-0 inline-flex items-center gap-1.5 border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#EF4444]"
              >
                <LogOut className="h-3.5 w-3.5" /> Log Out
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-5 lg:p-8">
          <Routes>
            <Route path="/" element={<OrganizationsView />} />
            <Route path="/users" element={<UsersView />} />
            <Route path="/products" element={<ProductsView />} />
            <Route path="/agents" element={<GlobalAgentsView />} />
            <Route path="/integrations" element={<GlobalIntegrationsView />} />
            <Route path="/projects" element={<ProjectsView />} />
            <Route path="/billing" element={<BillingView />} />
            <Route path="/tickets" element={<TicketsView />} />
            <Route path="/cms" element={<CmsView />} />
            <Route path="/audit" element={<AuditSecurityView />} />
            <Route path="/system" element={<SystemConfigView />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ConsoleShell />
        </BrowserRouter>
      </QueryClientProvider>
    </MotionConfig>
  );
}
