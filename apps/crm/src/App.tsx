import { useState } from "react";
import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { Briefcase, Building2, CheckSquare, Inbox, LogOut, Mail, Users } from "lucide-react";
import { ErrorState, LoadingSkeleton, PrimaryButton, TextInput, Toast } from "../../../packages/ui/src";
import { apiClient, ApiError } from "./lib/api";
import { CompaniesView, ContactsView, DealsAndPipelineView, LeadsView, TasksView } from "./pages/CrmViews";
import EmailMarketingView from "./pages/EmailMarketingView";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } });

const LINKS = [
  { to: "/", label: "Leads", icon: Inbox },
  { to: "/contacts", label: "Contacts & Consent", icon: Users },
  { to: "/companies", label: "Companies", icon: Building2 },
  { to: "/deals", label: "Deals & Pipeline", icon: Briefcase },
  { to: "/tasks", label: "Tasks & Activities", icon: CheckSquare },
  { to: "/email-campaigns", label: "Email Campaigns", icon: Mail },
];

function CrmShell() {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const { data: user, isLoading } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      try { return await apiClient.getMe(); } catch { return null; }
    },
  });

  if (isLoading) return <div className="mx-auto max-w-4xl p-12"><LoadingSkeleton rows={4} /></div>;

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F14] p-4">
        <div className="w-full max-w-md border border-[#26313B] bg-[#141A20] p-8 space-y-5">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">RATVIC CRM</p>
          <h1 className="text-2xl font-semibold text-[#E8EDF2]">Sign in to crm.ratvic.in</h1>
          {errMsg && <Toast variant="error" title="Sign in failed" description={errMsg} />}
          <TextInput id="crm-email" label="Work Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextInput id="crm-pass" label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              setErrMsg(null);
              try {
                await apiClient.login({ email, password });
                await qc.invalidateQueries({ queryKey: ["auth", "me"] });
              } catch (err) {
                setErrMsg(err instanceof ApiError ? err.message : "Invalid credentials");
              }
            }}
          >
            Sign In
          </PrimaryButton>
        </div>
      </div>
    );
  }

  if (user.role !== "ADMIN" && user.role !== "CRM_MANAGER") {
    return (
      <div className="mx-auto max-w-lg p-12">
        <ErrorState
          title="Permission Denied (CRM_MANAGER or ADMIN Required)"
          description={`Signed in as ${user.email} (${user.role}). CRM access requires CRM_MANAGER or ADMIN role.`}
          onRetry={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#0B0F14] text-[#E8EDF2]">
      <aside className="w-60 shrink-0 border-r border-[#26313B] bg-[#141A20] flex flex-col justify-between">
        <div>
          <div className="flex h-16 items-center border-b border-[#26313B] px-4 font-mono text-xs font-semibold tracking-[0.16em]">
            RATVIC <span className="ml-1.5 text-[#3DDC97]">CRM</span>
          </div>
          <nav className="space-y-1 p-3">
            {LINKS.map((l) => {
              const Icon = l.icon;
              return (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.to === "/"}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 text-xs ${
                      isActive ? "border border-[#007A74] bg-[#007A74]/20 text-[#E8EDF2]" : "text-[#94A3B8] hover:bg-[#1B232B]"
                    }`
                  }
                >
                  <Icon className="h-4 w-4 text-[#3DDC97]" /> {l.label}
                </NavLink>
              );
            })}
          </nav>
        </div>
        <div className="border-t border-[#26313B] p-4">
          <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
          <button
            type="button"
            onClick={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
            className="mt-2 flex w-full items-center justify-center gap-1.5 border border-[#26313B] py-1.5 text-xs text-[#EF4444]"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-6 lg:p-8">
        <Routes>
          <Route path="/" element={<LeadsView />} />
          <Route path="/contacts" element={<ContactsView />} />
          <Route path="/companies" element={<CompaniesView />} />
          <Route path="/deals" element={<DealsAndPipelineView />} />
          <Route path="/tasks" element={<TasksView />} />
          <Route path="/email-campaigns" element={<EmailMarketingView />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <CrmShell />
        </BrowserRouter>
      </QueryClientProvider>
    </MotionConfig>
  );
}
