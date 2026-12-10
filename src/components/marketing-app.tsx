"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  Crown,
  FileText,
  History,
  LayoutDashboard,
  Lightbulb,
  LoaderCircle,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  Play,
  Plus,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Kind = "ad" | "social" | "product" | "video";
type View = "dashboard" | "create" | "history" | "plans" | "account";
type Plan = "Free" | "Pro" | "Business";
type Account = { id: string; name: string; email: string; cloud: boolean };
type GeneratedContent = {
  id: string;
  kind: Kind;
  title: string;
  content: string;
  createdAt: string;
  mode?: "ai" | "demo";
};

const tools: { kind: Kind; title: string; description: string; icon: LucideIcon; color: string }[] = [
  { kind: "ad", title: "Publicité IA", description: "Des annonces qui donnent envie d'agir.", icon: Send, color: "lavender" },
  { kind: "social", title: "Réseaux sociaux", description: "Des posts prêts à publier.", icon: MessageSquareText, color: "peach" },
  { kind: "product", title: "Description produit", description: "Mettez en valeur vos produits.", icon: Package, color: "mint" },
  { kind: "video", title: "Script vidéo", description: "Des scripts avec scènes et dialogues.", icon: Play, color: "blue" },
];

const titles: Record<Kind, string> = {
  ad: "Publicité IA",
  social: "Publication réseaux sociaux",
  product: "Description produit",
  video: "Script vidéo",
};
const limits: Record<Plan, number> = { Free: 10, Pro: 200, Business: 1000 };
const historyKey = "promokit_history_v1";
const accountKey = "promokit_account_v1";
const planKey = "promokit_plan_v1";

function readLocal<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

function monthStart() {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1).getTime();
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export default function MarketingApp() {
  const [account, setAccount] = useState<Account | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [view, setView] = useState<View>("dashboard");
  const [activeKind, setActiveKind] = useState<Kind>("ad");
  const [history, setHistory] = useState<GeneratedContent[]>([]);
  const [plan, setPlan] = useState<Plan>("Free");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState("");

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }, []);

  const refreshHistory = useCallback(async (userId?: string) => {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from("generated_contents")
        .select("id, kind, title, content, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) {
        console.error("Could not load generated content", error);
        notify("Impossible de synchroniser l'historique. Vérifiez la configuration Supabase.");
        return;
      }
      const cloudItems = (data ?? []).map((item) => ({
        id: item.id,
        kind: item.kind as Kind,
        title: item.title,
        content: item.content,
        createdAt: item.created_at,
      }));
      setHistory(cloudItems);
      localStorage.setItem(historyKey, JSON.stringify(cloudItems));
      return;
    }
    setHistory(readLocal<GeneratedContent[]>(historyKey, []));
  }, [notify]);

  useEffect(() => {
    if (supabase) {
      void supabase.auth.getSession().then(({ data, error }) => {
        if (error) {
          console.error("Could not load authentication session", error);
          notify("Impossible de charger votre session.");
        }
        if (data.session?.user) {
          const user = data.session.user;
          setAccount({ id: user.id, email: user.email ?? "", name: user.user_metadata.full_name ?? user.email?.split("@")[0] ?? "Utilisateur", cloud: true });
          void refreshHistory(user.id);
        }
        setIsReady(true);
      });
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          const user = session.user;
          setAccount({ id: user.id, email: user.email ?? "", name: user.user_metadata.full_name ?? user.email?.split("@")[0] ?? "Utilisateur", cloud: true });
          void refreshHistory(user.id);
        } else {
          setAccount(null);
          setHistory([]);
        }
      });
      return () => data.subscription.unsubscribe();
    }

    const timer = window.setTimeout(() => {
      setAccount(readLocal<Account | null>(accountKey, null));
      setHistory(readLocal<GeneratedContent[]>(historyKey, []));
      setPlan(readLocal<Plan>(planKey, "Free"));
      setIsReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [notify, refreshHistory]);

  const monthlyCount = useMemo(
    () => history.filter((item) => new Date(item.createdAt).getTime() >= monthStart()).length,
    [history],
  );
  const remaining = Math.max(0, limits[plan] - monthlyCount);

  function navigate(nextView: View) {
    setView(nextView);
    setMobileNavOpen(false);
  }

  function openTool(kind: Kind) {
    setActiveKind(kind);
    navigate("create");
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const email = String(values.get("email") ?? "").trim();
    const name = String(values.get("name") ?? "").trim();
    const password = String(values.get("password") ?? "");

    if (supabase) {
      if (authMode === "register") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
        if (error) {
          notify(error.message);
          return;
        }
        if (!data.session) {
          notify("Vérifiez votre boîte mail pour confirmer votre inscription.");
          setAuthMode("login");
          return;
        }
        setAccount({ id: data.user!.id, email, name, cloud: true });
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          notify(error.message);
          return;
        }
        const user = data.user;
        setAccount({ id: user.id, email, name: user.user_metadata.full_name ?? user.email?.split("@")[0] ?? email, cloud: true });
      }
    } else {
      const localAccount = { id: `local-${Date.now()}`, email, name: authMode === "register" ? name : email.split("@")[0], cloud: false };
      setAccount(localAccount);
      localStorage.setItem(accountKey, JSON.stringify(localAccount));
      setHistory(readLocal<GeneratedContent[]>(historyKey, []));
      setPlan(readLocal<Plan>(planKey, "Free"));
    }
    setAuthOpen(false);
    navigate("dashboard");
    notify(`Bienvenue${name ? `, ${name}` : ""} !`);
  }

  async function enterDemo() {
    const demoAccount = { id: "local-demo", email: "demo@promokit.ai", name: "Alex", cloud: false };
    setAccount(demoAccount);
    localStorage.setItem(accountKey, JSON.stringify(demoAccount));
    setHistory(readLocal<GeneratedContent[]>(historyKey, []));
    setPlan(readLocal<Plan>(planKey, "Free"));
    setAuthOpen(false);
    navigate("dashboard");
    notify("Bienvenue dans votre espace de démonstration.");
  }

  async function signOut() {
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        notify("La déconnexion a échoué. Réessayez.");
        return;
      }
    } else {
      localStorage.removeItem(accountKey);
    }
    setAccount(null);
    setHistory([]);
    setView("dashboard");
    notify("Vous êtes déconnecté.");
  }

  async function saveContent(item: GeneratedContent): Promise<boolean> {
    const updated = [item, ...history];
    setHistory(updated);
    localStorage.setItem(historyKey, JSON.stringify(updated));
    if (supabase && account?.cloud) {
      const { error } = await supabase.from("generated_contents").insert({
        user_id: account.id,
        id: item.id,
        kind: item.kind,
        title: item.title,
        content: item.content,
      });
      if (error) {
        console.error("Could not save generated content", error);
        return false;
      }
    }
    return true;
  }

  async function deleteItem(id: string) {
    const item = history.find((entry) => entry.id === id);
    const updated = history.filter((entry) => entry.id !== id);
    setHistory(updated);
    localStorage.setItem(historyKey, JSON.stringify(updated));
    if (supabase && account?.cloud && item && !id.startsWith("local-")) {
      const { error } = await supabase.from("generated_contents").delete().eq("id", id).eq("user_id", account.id);
      if (error) {
        console.error("Could not delete generated content", error);
        notify("La suppression dans le cloud a échoué.");
      }
    }
    notify("Contenu supprimé de l'historique.");
  }

  async function clearHistory() {
    if (!history.length || !window.confirm("Supprimer tout votre historique ? Cette action est irréversible.")) return;
    if (supabase && account?.cloud) {
      const { error } = await supabase.from("generated_contents").delete().eq("user_id", account.id);
      if (error) {
        console.error("Could not clear generated content", error);
        notify("La suppression de l'historique cloud a échoué.");
        return;
      }
    }
    setHistory([]);
    localStorage.setItem(historyKey, "[]");
    notify("Historique supprimé.");
  }

  function choosePlan(nextPlan: Plan) {
    setPlan(nextPlan);
    localStorage.setItem(planKey, JSON.stringify(nextPlan));
    notify(nextPlan === "Free" ? "Offre Free activée." : `Offre ${nextPlan} simulée. Aucun paiement n'a été effectué.`);
  }

  if (!isReady) {
    return <main className="loading-screen"><span className="brand-mark"><Sparkles size={22} /></span><span>Préparation de votre espace…</span></main>;
  }

  if (!account) {
    return (
      <>
        <Landing
          onStart={() => { setAuthMode("register"); setAuthOpen(true); }}
          onLogin={() => { setAuthMode("login"); setAuthOpen(true); }}
          onDemo={() => void enterDemo()}
        />
        {authOpen && <AuthModal mode={authMode} setMode={setAuthMode} onClose={() => setAuthOpen(false)} onSubmit={handleAuth} onDemo={() => void enterDemo()} />}
        {toast && <Toast message={toast} />}
      </>
    );
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <button className="brand-button" onClick={() => navigate("dashboard")} aria-label="Aller au tableau de bord">
          <span className="brand-mark"><Sparkles size={20} fill="currentColor" /></span>
          <span className="brand-name">promo<span>kit</span><sup>AI</sup></span>
        </button>
        <div className="workspace-label">ESPACE DE TRAVAIL</div>
        <nav className="primary-nav" aria-label="Navigation principale">
          <NavButton icon={LayoutDashboard} label="Vue d'ensemble" active={view === "dashboard"} onClick={() => navigate("dashboard")} />
          <NavButton icon={WandSparkles} label="Créer du contenu" active={view === "create"} onClick={() => openTool(activeKind)} />
          <NavButton icon={History} label="Mon historique" active={view === "history"} count={history.length} onClick={() => navigate("history")} />
        </nav>
        <div className="workspace-label tools-label">OUTILS IA</div>
        <nav className="tool-nav" aria-label="Générateurs">
          {tools.map(({ kind, title, icon: Icon }) => (
            <button key={kind} className={`side-tool ${view === "create" && activeKind === kind ? "side-tool-active" : ""}`} onClick={() => openTool(kind)}>
              <Icon size={17} strokeWidth={1.8} /><span>{title}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="usage-card">
            <div className="usage-heading"><span>Votre offre</span><span className="plan-chip">{plan}</span></div>
            <p><strong>{remaining}</strong> générations restantes</p>
            <div className="usage-track"><span style={{ width: `${Math.min(100, (monthlyCount / limits[plan]) * 100)}%` }} /></div>
            <button onClick={() => navigate("plans")}>Voir les offres <ArrowRight size={14} /></button>
          </div>
          <button className="side-account" onClick={() => navigate("account")}>
            <span className="avatar">{account.name.slice(0, 1).toUpperCase()}</span>
            <span className="account-names"><strong>{account.name}</strong><small>{account.email}</small></span>
            <Settings size={16} className="account-settings" />
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileNavOpen(!mobileNavOpen)} aria-label={mobileNavOpen ? "Fermer le menu" : "Ouvrir le menu"}>
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{viewTitles[view]}</strong></div>
          <div className="topbar-right">
            <span className="today-label">{new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</span>
            <button className="topbar-avatar" onClick={() => navigate("account")} aria-label="Mon compte">{account.name.slice(0, 1).toUpperCase()}</button>
          </div>
        </header>
        {!account.cloud && <div className="demo-banner"><ShieldCheck size={15} /> Mode aperçu : données enregistrées dans ce navigateur. Configurez Supabase pour activer les comptes et la synchronisation sécurisés.</div>}

        <main className="content-area">
          {view === "dashboard" && <Dashboard account={account} history={history} monthlyCount={monthlyCount} plan={plan} onOpenTool={openTool} onNavigate={navigate} />}
          {view === "create" && <Generator kind={activeKind} remaining={remaining} onKindChange={setActiveKind} onBack={() => navigate("dashboard")} onSave={saveContent} notify={notify} />}
          {view === "history" && <HistoryView history={history} onDelete={deleteItem} onClear={clearHistory} onOpenTool={openTool} />}
          {view === "plans" && <Plans currentPlan={plan} onChoose={choosePlan} />}
          {view === "account" && <AccountView account={account} onSignOut={() => void signOut()} />}
        </main>
      </div>
      {mobileNavOpen && <button className="mobile-scrim" onClick={() => setMobileNavOpen(false)} aria-label="Fermer le menu" />}
      {toast && <Toast message={toast} />}
    </div>
  );
}

const viewTitles: Record<View, string> = {
  dashboard: "Vue d'ensemble",
  create: "Créer du contenu",
  history: "Mon historique",
  plans: "Offres",
  account: "Mon compte",
};

function NavButton({ icon: Icon, label, active, count, onClick }: { icon: LucideIcon; label: string; active: boolean; count?: number; onClick: () => void }) {
  return (
    <button className={`nav-button ${active ? "nav-button-active" : ""}`} onClick={onClick}>
      <Icon size={18} strokeWidth={1.8} /><span>{label}</span>{count ? <span className="nav-count">{count}</span> : null}
    </button>
  );
}

function Landing({ onStart, onLogin, onDemo }: { onStart: () => void; onLogin: () => void; onDemo: () => void }) {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <a className="brand-button" href="#" aria-label="Promokit AI accueil">
          <span className="brand-mark"><Sparkles size={20} fill="currentColor" /></span><span className="brand-name">promo<span>kit</span><sup>AI</sup></span>
        </a>
        <nav className="landing-links" aria-label="Liens">
          <a href="#outils">Fonctionnalités</a><a href="#comment">Comment ça marche</a>
        </nav>
        <div className="landing-actions"><button className="text-button" onClick={onLogin}>Connexion</button><button className="button button-dark button-small" onClick={onStart}>Créer un compte <ArrowRight size={15} /></button></div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> VOTRE STUDIO MARKETING IA</div>
            <h1>Des idées qui font<br /><span>grandir votre marque.</span></h1>
            <p className="hero-description">Créez des publicités, des posts et des scripts qui vous ressemblent. Le marketing professionnel, sans la complexité.</p>
            <div className="hero-actions"><button className="button button-primary" onClick={onStart}>Créer gratuitement <ArrowRight size={17} /></button><button className="button button-outline" onClick={onDemo}><Play size={15} fill="currentColor" /> Essayer la démo</button></div>
            <div className="hero-proof"><span className="avatar-stack"><b>A</b><b>M</b><b>K</b><b>+</b></span><span>Conçu pour les entrepreneurs ambitieux</span></div>
          </div>
          <div className="hero-visual">
            <div className="visual-glow" />
            <div className="floating-pill"><span className="sparkle-small"><Sparkles size={14} /></span> Votre prochaine bonne idée</div>
            <div className="preview-card preview-card-main">
              <div className="preview-top"><span className="preview-icon"><Camera size={16} /></span><span>Publication Instagram</span><span className="preview-dot-menu">•••</span></div>
              <div className="preview-art"><div className="preview-orbit orbit-one" /><div className="preview-orbit orbit-two" /><div className="preview-product"><Sparkles size={30} /></div><span className="preview-art-caption">FAIT POUR VOUS</span></div>
              <div className="preview-text"><strong>Le petit plaisir qui change tout. ✨</strong><p>Une nouvelle façon de prendre soin de soi. Découvrez notre collection et trouvez votre essentiel.</p><span>#NouvelleCollection　#MadeForYou</span></div>
              <div className="preview-reaction"><span>♡　↗　▢</span><small>Créé en quelques secondes avec Promokit AI</small></div>
            </div>
            <div className="floating-note"><span className="note-icon"><Check size={14} /></span><span><strong>Votre contenu est prêt</strong><small>Clair, accrocheur, à votre image</small></span></div>
            <div className="floating-stats"><span className="stats-icon"><BarChart3 size={15} /></span><span><strong>4 outils</strong><small>à votre disposition</small></span></div>
          </div>
        </section>

        <section className="trusted-row"><span>TOUT CE QU&apos;IL FAUT POUR RAYONNER</span><div><b>Instagram</b><b>TikTok</b><b>Facebook</b><b>LinkedIn</b><b>YouTube</b></div></section>

        <section className="feature-section" id="outils">
          <div className="section-heading"><span className="eyebrow">VOTRE STUDIO, À PORTÉE DE MAIN</span><h2>Tout commence par une idée.</h2><p>Choisissez un outil, décrivez votre projet et laissez l&apos;inspiration faire le reste.</p></div>
          <div className="landing-tool-grid">
            {tools.map(({ kind, title, description, icon: Icon, color }) => <button key={kind} className="landing-tool-card" onClick={onDemo}>
              <span className={`tool-icon ${color}`}><Icon size={19} /></span><strong>{title}</strong><span>{description}</span><span className="tool-card-arrow"><ArrowUpRight size={17} /></span>
            </button>)}
          </div>
        </section>

        <section className="how-section" id="comment"><div className="how-copy"><span className="eyebrow">SIMPLE COMME BONJOUR</span><h2>Une idée. Quelques détails.<br /><span>Un contenu prêt à briller.</span></h2><p>Pas besoin d&apos;être expert en marketing. Promokit vous accompagne de l&apos;idée à la publication, tout simplement.</p><button className="button button-dark" onClick={onStart}>Lancer mon studio <ArrowRight size={16} /></button></div><div className="how-steps"><div className="how-step"><span>01</span><div><strong>Choisissez votre outil</strong><p>Publicité, réseaux sociaux, produit ou vidéo.</p></div><CheckCircle2 size={19} /></div><div className="how-step"><span>02</span><div><strong>Parlez-nous de votre projet</strong><p>Quelques mots suffisent pour nous guider.</p></div><CheckCircle2 size={19} /></div><div className="how-step"><span>03</span><div><strong>Personnalisez et partagez</strong><p>Votre contenu est prêt à être publié.</p></div><CheckCircle2 size={19} /></div></div></section>
      </main>

      <footer className="landing-footer"><a className="brand-button" href="#"><span className="brand-mark"><Sparkles size={17} fill="currentColor" /></span><span className="brand-name">promo<span>kit</span><sup>AI</sup></span></a><span>© 2026 PROMOKIT AI. Créez plus. Grandissez mieux.</span><button onClick={onLogin}>Accéder à mon espace</button></footer>
    </div>
  );
}

function AuthModal({ mode, setMode, onClose, onSubmit, onDemo }: { mode: "register" | "login"; setMode: (mode: "register" | "login") => void; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onDemo: () => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="modal-close" onClick={onClose} aria-label="Fermer"><X size={18} /></button>
        <span className="brand-mark"><Sparkles size={20} fill="currentColor" /></span>
        <h2 id="auth-title">{mode === "register" ? "Votre studio commence ici." : "Heureux de vous revoir."}</h2>
        <p>{mode === "register" ? "Créez votre espace et donnez vie à vos idées." : "Connectez-vous pour retrouver vos créations."}</p>
        {!supabase && <div className="auth-demo-note"><ShieldCheck size={16} /> Aperçu local : aucun mot de passe n&apos;est enregistré. Configurez Supabase pour activer l&apos;authentification sécurisée.</div>}
        <form onSubmit={onSubmit}>
          {mode === "register" && <label>Votre nom<input name="name" type="text" placeholder="Ex. Amina Diallo" autoComplete="name" required maxLength={80} /></label>}
          <label>Adresse e-mail<input name="email" type="email" placeholder="vous@exemple.com" autoComplete="email" required /></label>
          {supabase && <label>Mot de passe<input name="password" type="password" placeholder="8 caractères minimum" autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={8} required /></label>}
          <button className="button button-primary auth-submit" type="submit">{mode === "register" ? "Créer mon compte" : "Me connecter"} <ArrowRight size={16} /></button>
        </form>
        {!supabase && <button className="auth-demo-button" onClick={onDemo}>Continuer avec le compte démo <ArrowRight size={14} /></button>}
        <div className="auth-switch">{mode === "register" ? "Déjà un compte ?" : "Nouveau sur Promokit ?"} <button onClick={() => setMode(mode === "register" ? "login" : "register")}>{mode === "register" ? "Se connecter" : "Créer un compte"}</button></div>
      </section>
    </div>
  );
}

function Dashboard({ account, history, monthlyCount, plan, onOpenTool, onNavigate }: { account: Account; history: GeneratedContent[]; monthlyCount: number; plan: Plan; onOpenTool: (kind: Kind) => void; onNavigate: (view: View) => void }) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bonjour" : hour < 18 ? "Bon après-midi" : "Bonsoir";
  return (
    <>
      <div className="welcome-row"><div><span className="eyebrow">VOTRE ESPACE CRÉATIF</span><h1>{greeting}, {account.name.split(" ")[0]} <span className="wave">✦</span></h1><p>Prêt à donner vie à votre prochaine idée ?</p></div><button className="button button-primary" onClick={() => onOpenTool("ad")}><Plus size={17} /> Nouvelle création</button></div>
      <section className="dashboard-hero"><div className="dash-hero-copy"><span className="dash-hero-tag"><Sparkles size={13} /> VOTRE STUDIO IA</span><h2>Les bonnes idées<br />méritent d&apos;être vues.</h2><p>Transformez votre vision en contenus qui font la différence. Votre prochain succès commence maintenant.</p><button className="button button-white" onClick={() => onOpenTool("ad")}>Créer mon premier contenu <ArrowRight size={16} /></button></div><div className="dash-hero-art"><div className="dash-sun" /><span className="dash-plant plant-one">✳</span><span className="dash-plant plant-two">✦</span><div className="dash-shape shape-back" /><div className="dash-shape shape-front"><Sparkles size={33} /></div><div className="dash-art-label">MAKE IT<br /><b>MATTER.</b></div></div></section>
      <section className="stats-grid">
        <StatCard icon={WandSparkles} label="Contenus créés" value={history.length.toString()} note="Depuis votre inscription" color="lavender" />
        <StatCard icon={Clock3} label="Ce mois-ci" value={`${monthlyCount} / ${limits[plan]}`} note="Générations utilisées" color="mint" />
        <StatCard icon={Crown} label="Votre offre" value={plan} note={plan === "Free" ? "Passez à Pro quand vous voulez" : "Offre sélectionnée"} color="peach" />
      </section>
      <section className="tools-section"><div className="section-title-row"><div><span className="eyebrow">À VOUS DE CRÉER</span><h2>Quel est votre prochain projet ?</h2></div><button className="link-button" onClick={() => onNavigate("create")}>Tous les outils <ArrowRight size={15} /></button></div>
        <div className="dashboard-tool-grid">{tools.map(({ kind, title, description, icon: Icon, color }) => <button key={kind} className="dashboard-tool-card" onClick={() => onOpenTool(kind)}><span className={`tool-icon ${color}`}><Icon size={19} /></span><strong>{title}</strong><span>{description}</span><span className="tool-card-arrow"><ArrowUpRight size={17} /></span></button>)}</div>
      </section>
      <section className="recent-section"><div className="section-title-row"><div><span className="eyebrow">VOS DERNIÈRES IDÉES</span><h2>Créations récentes</h2></div><button className="link-button" onClick={() => onNavigate("history")}>Tout l&apos;historique <ArrowRight size={15} /></button></div>
        {history.length ? <div className="recent-list">{history.slice(0, 3).map((item) => <RecentItem key={item.id} item={item} />)}</div> : <div className="empty-compact"><span className="empty-icon"><FileText size={20} /></span><p>Vos créations apparaîtront ici.</p><button onClick={() => onOpenTool("ad")}>Créer mon premier contenu <ArrowRight size={14} /></button></div>}
      </section>
      <p className="dashboard-note"><Lightbulb size={14} /> Astuce : décrivez votre clientèle et votre ton de marque pour obtenir des contenus encore plus pertinents.</p>
    </>
  );
}

function StatCard({ icon: Icon, label, value, note, color }: { icon: LucideIcon; label: string; value: string; note: string; color: string }) {
  return <div className="stat-card"><span className={`stat-icon ${color}`}><Icon size={18} /></span><div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-note">{note}</span></div><ArrowUpRight className="stat-arrow" size={16} /></div>;
}

function Generator({ kind, remaining, onKindChange, onBack, onSave, notify }: { kind: Kind; remaining: number; onKindChange: (kind: Kind) => void; onBack: () => void; onSave: (item: GeneratedContent) => Promise<boolean>; notify: (message: string) => void }) {
  const [product, setProduct] = useState("");
  const [audience, setAudience] = useState("");
  const [platform, setPlatform] = useState("Instagram");
  const [tone, setTone] = useState("Chaleureux");
  const [language, setLanguage] = useState("Français");
  const [result, setResult] = useState("");
  const [resultMode, setResultMode] = useState<"ai" | "demo" | null>(null);
  const [loading, setLoading] = useState(false);

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (remaining <= 0) {
      notify("Votre quota mensuel est atteint. Consultez les offres pour continuer.");
      return;
    }
    setLoading(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (supabase) {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw new Error("Impossible de vérifier votre session. Reconnectez-vous.");
        if (!data.session?.access_token) throw new Error("Connectez-vous pour utiliser la génération IA.");
        headers.Authorization = `Bearer ${data.session.access_token}`;
      }
      const response = await fetch("/api/generate", {
        method: "POST",
        headers,
        body: JSON.stringify({ kind, product, audience, platform, tone, language }),
      });
      const data = (await response.json()) as { content?: string; mode?: "ai" | "demo"; error?: string };
      if (!response.ok || !data.content) throw new Error(data.error || "La génération a échoué.");
      setResult(data.content);
      setResultMode(data.mode ?? "demo");
      const item: GeneratedContent = {
        id: crypto.randomUUID(),
        kind,
        title: `${titles[kind]} — ${product.trim()}`,
        content: data.content,
        createdAt: new Date().toISOString(),
        mode: data.mode,
      };
      const saved = await onSave(item);
      if (!saved) {
        notify("Contenu créé, mais la sauvegarde Supabase a échoué. Vérifiez la migration.");
      } else {
        notify(data.mode === "ai" ? "Votre contenu IA est prêt et enregistré." : "Aperçu généré. Configurez OpenAI et Supabase pour activer la génération IA sécurisée.");
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "La génération a échoué. Réessayez.");
    } finally {
      setLoading(false);
    }
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(result);
      notify("Contenu copié dans le presse-papiers.");
    } catch {
      notify("Impossible de copier le contenu. Vérifiez les permissions du navigateur.");
    }
  }

  return (
    <>
      <div className="page-heading"><button className="back-link" onClick={onBack}><ArrowLeft size={15} /> Studio</button><span className="eyebrow">CRÉER AVEC L&apos;IA</span><h1>Donnez vie à votre idée.</h1><p>Quelques détails suffisent pour créer un contenu à votre image.</p></div>
      <div className="generator-layout">
        <section className="generator-form-card">
          <div className="generator-card-heading"><span className="tool-icon lavender"><WandSparkles size={19} /></span><div><strong>Votre brief</strong><small>Plus vous nous en dites, plus le résultat vous ressemble.</small></div></div>
          <div className="kind-picker" aria-label="Type de contenu">
            {tools.map(({ kind: option, title, icon: Icon }) => <button key={option} className={kind === option ? "kind-active" : ""} onClick={() => { onKindChange(option); setResult(""); }}><Icon size={15} /><span>{title.replace(" IA", "")}</span></button>)}
          </div>
          <form onSubmit={generate} className="generator-form">
            <label htmlFor="product">Que souhaitez-vous promouvoir ? <span className="required-star">*</span></label>
            <textarea id="product" value={product} onChange={(event) => setProduct(event.target.value)} placeholder="Ex. Une gamme de savons naturels fabriqués à Dakar, à base de karité…" maxLength={300} minLength={2} required />
            <span className="field-hint">{product.length}/300 caractères</span>
            <label htmlFor="audience">À qui s&apos;adresse votre offre ?</label>
            <input id="audience" value={audience} onChange={(event) => setAudience(event.target.value)} placeholder="Ex. Aux personnes qui aiment les soins naturels" maxLength={160} />
            <div className="form-two-col">
              <div><label htmlFor="platform">Canal</label><div className="select-wrap"><select id="platform" value={platform} onChange={(event) => setPlatform(event.target.value)}><option>Instagram</option><option>TikTok</option><option>Facebook</option><option>LinkedIn</option><option>YouTube</option><option>Site web</option><option>Tous canaux</option></select><ChevronDown size={15} /></div></div>
              <div><label htmlFor="tone">Ton de marque</label><div className="select-wrap"><select id="tone" value={tone} onChange={(event) => setTone(event.target.value)}><option>Chaleureux</option><option>Professionnel</option><option>Audacieux</option><option>Inspirant</option><option>Humoristique</option><option>Élégant</option></select><ChevronDown size={15} /></div></div>
            </div>
            <label htmlFor="language">Langue du contenu</label><div className="select-wrap"><select id="language" value={language} onChange={(event) => setLanguage(event.target.value)}><option>Français</option><option>English</option><option>Wolof</option><option>Español</option><option>Português</option><option>العربية</option></select><ChevronDown size={15} /></div>
            <button type="submit" className="button button-primary generate-button" disabled={loading || remaining <= 0 || product.trim().length < 2}>{loading ? <><LoaderCircle size={17} className="spin" /> Création en cours…</> : <><Sparkles size={17} /> Générer mon contenu <span className="generate-remaining">{remaining} crédits</span></>}</button>
            <p className="generator-privacy"><ShieldCheck size={14} /> Votre contenu reste privé et est enregistré dans votre historique.</p>
          </form>
        </section>
        <section className={`result-card ${result ? "result-card-filled" : ""}`}>
          <div className="result-card-top"><div><span className="eyebrow">VOTRE CRÉATION</span><h2>{result ? "C'est prêt à briller." : "Le résultat apparaîtra ici."}</h2></div>{result && <button className="icon-button" onClick={() => void copyResult()} aria-label="Copier"><Copy size={17} /></button>}</div>
          {!result ? <div className="result-placeholder"><span className="placeholder-sparkle"><Sparkles size={27} /></span><strong>Tout commence par un brief</strong><p>Décrivez votre idée à gauche et nous vous aiderons à trouver les bons mots.</p><div className="placeholder-decoration"><span /><span /><span /></div></div> :
            <><div className="result-badge"><span className={resultMode === "ai" ? "badge-dot badge-ai" : "badge-dot"} />{resultMode === "ai" ? "Généré avec IA" : "Aperçu de démonstration"}<span>·</span>{platform}</div><article className="generated-copy">{result}</article><div className="result-actions"><button className="button button-primary" onClick={() => void copyResult()}><Copy size={15} /> Copier le contenu</button><button className="button button-outline" onClick={() => setResult("")}>Créer une nouvelle version <ArrowUpRight size={14} /></button></div></>}
          <div className="result-bottom"><span><ShieldCheck size={14} /> À vous de vérifier les informations avant publication.</span></div>
        </section>
      </div>
    </>
  );
}

function HistoryView({ history, onDelete, onClear, onOpenTool }: { history: GeneratedContent[]; onDelete: (id: string) => void; onClear: () => void; onOpenTool: (kind: Kind) => void }) {
  const [filter, setFilter] = useState<Kind | "all">("all");
  const filtered = filter === "all" ? history : history.filter((item) => item.kind === filter);
  return (
    <>
      <div className="page-heading"><span className="eyebrow">VOTRE BIBLIOTHÈQUE</span><h1>Vos idées, toujours à portée.</h1><p>Retrouvez et réutilisez tous vos contenus générés.</p></div>
      <div className="history-toolbar"><div className="filter-pills"><button className={filter === "all" ? "filter-active" : ""} onClick={() => setFilter("all")}>Tout <span>{history.length}</span></button>{tools.map(({ kind, title }) => <button key={kind} className={filter === kind ? "filter-active" : ""} onClick={() => setFilter(kind)}>{title.replace(" IA", "")}</button>)}</div>{history.length > 0 && <button className="clear-history" onClick={onClear}><Trash2 size={15} /> Tout effacer</button>}</div>
      {filtered.length ? <div className="history-grid">{filtered.map((item) => <HistoryCard key={item.id} item={item} onDelete={onDelete} onOpenTool={onOpenTool} />)}</div> :
        <div className="empty-state"><span className="empty-icon"><History size={24} /></span><h2>{history.length ? "Aucune création dans cette catégorie." : "Votre prochain contenu vous attend."}</h2><p>{history.length ? "Essayez une autre catégorie pour retrouver vos créations." : "Vos contenus générés seront enregistrés ici pour les retrouver facilement."}</p>{!history.length && <button className="button button-primary" onClick={() => onOpenTool("ad")}><Plus size={16} /> Créer mon premier contenu</button>}</div>}
    </>
  );
}

function HistoryCard({ item, onDelete, onOpenTool }: { item: GeneratedContent; onDelete: (id: string) => void; onOpenTool: (kind: Kind) => void }) {
  const tool = tools.find(({ kind }) => kind === item.kind)!;
  const Icon = tool.icon;
  const [expanded, setExpanded] = useState(false);
  return <article className="history-card"><div className="history-card-top"><span className={`tool-icon ${tool.color}`}><Icon size={17} /></span><span className="history-kind">{titles[item.kind]}</span><button className="icon-button delete-button" onClick={() => onDelete(item.id)} aria-label="Supprimer cette création"><Trash2 size={15} /></button></div><h3>{item.title}</h3><span className="history-date"><Clock3 size={13} /> {formatDate(item.createdAt)}</span><p className={`history-excerpt ${expanded ? "history-expanded" : ""}`}>{item.content}</p><div className="history-card-bottom"><button className="link-button" onClick={() => setExpanded(!expanded)}>{expanded ? "Réduire" : "Lire la suite"} <ArrowDown size={13} /></button><button className="link-button" onClick={() => onOpenTool(item.kind)}>Créer similaire <ArrowUpRight size={14} /></button></div></article>;
}

function RecentItem({ item }: { item: GeneratedContent }) {
  const tool = tools.find(({ kind }) => kind === item.kind)!;
  const Icon = tool.icon;
  return <div className="recent-item"><span className={`tool-icon ${tool.color}`}><Icon size={17} /></span><div className="recent-info"><strong>{item.title}</strong><span>{titles[item.kind]} · {formatDate(item.createdAt)}</span></div><CheckCircle2 size={16} className="recent-check" /></div>;
}

function Plans({ currentPlan, onChoose }: { currentPlan: Plan; onChoose: (plan: Plan) => void }) {
  const offers: { plan: Plan; price: string; period: string; description: string; features: string[]; highlighted?: boolean }[] = [
    { plan: "Free", price: "0", period: "XOF / mois", description: "Pour découvrir votre studio IA.", features: ["10 générations par mois", "4 outils de création", "Historique de vos contenus", "Mode aperçu inclus"] },
    { plan: "Pro", price: "4 900", period: "XOF / mois", description: "Pour les créateurs qui voient grand.", features: ["200 générations par mois", "Tous les outils IA", "Historique complet", "Support prioritaire"], highlighted: true },
    { plan: "Business", price: "9 900", period: "XOF / mois", description: "Pour les équipes et les marques.", features: ["1 000 générations par mois", "Tous les outils IA", "Pensé pour les équipes", "Support prioritaire"] },
  ];
  return <>
    <div className="page-heading centered-heading"><span className="eyebrow">DES OFFRES POUR CHAQUE ÉTAPE</span><h1>Grandissez à votre rythme.</h1><p>Commencez gratuitement. Passez à la vitesse supérieure quand vous le souhaitez.</p></div>
    <div className="plans-notice"><ShieldCheck size={16} /> Les forfaits et tarifs sont présentés à titre indicatif. Le paiement en ligne n&apos;est pas encore activé ; les boutons ci-dessous simulent le choix d&apos;une offre.</div>
    <div className="plans-grid">{offers.map(({ plan, price, period, description, features, highlighted }) => <article key={plan} className={`plan-card ${highlighted ? "plan-card-highlighted" : ""}`}>{highlighted && <span className="popular-tag"><Sparkles size={12} /> LE PLUS POPULAIRE</span>}<div className="plan-card-top"><span className={`plan-icon plan-icon-${plan.toLowerCase()}`}>{plan === "Free" ? <Sparkles size={18} /> : plan === "Pro" ? <Crown size={18} /> : <BarChart3 size={18} />}</span><h2>{plan}</h2></div><p>{description}</p><div className="plan-price"><strong>{price}</strong><span>{period}</span></div><button className={`button plan-button ${currentPlan === plan ? "button-current" : highlighted ? "button-primary" : "button-outline"}`} onClick={() => onChoose(plan)}>{currentPlan === plan ? <><Check size={15} /> Offre actuelle</> : `Choisir ${plan}`} {! (currentPlan === plan) && <ArrowRight size={15} />}</button><div className="plan-divider" /><ul>{features.map((feature) => <li key={feature}><CheckCircle2 size={15} />{feature}</li>)}</ul></article>)}</div>
  </>;
}

function AccountView({ account, onSignOut }: { account: Account; onSignOut: () => void }) {
  return <>
    <div className="page-heading"><span className="eyebrow">VOTRE ESPACE PERSONNEL</span><h1>Mon compte</h1><p>Gérez vos informations et les préférences de votre espace.</p></div>
    <section className="account-card"><div className="account-profile"><span className="account-large-avatar">{account.name.slice(0, 1).toUpperCase()}</span><div><h2>{account.name}</h2><p>{account.email}</p><span className={`account-mode ${account.cloud ? "account-mode-cloud" : ""}`}><span />{account.cloud ? "Compte sécurisé Supabase" : "Compte de démonstration"}</span></div></div><div className="account-divider" /><div className="account-setting-row"><div><strong>Authentification</strong><p>{account.cloud ? "Votre session est sécurisée et synchronisée." : "Mode local : aucune authentification serveur n'est configurée."}</p></div><span className="setting-status">{account.cloud ? "Connecté" : "Aperçu"}</span></div><div className="account-divider" /><div className="account-setting-row"><div><strong>Stockage</strong><p>{account.cloud ? "Votre historique est sauvegardé sur Supabase." : "Vos contenus sont sauvegardés dans ce navigateur."}</p></div><span className="setting-status">{account.cloud ? "Cloud" : "Local"}</span></div><div className="account-divider" /><button className="signout-button" onClick={onSignOut}><LogOut size={16} /> Se déconnecter</button></section>
    {!account.cloud && <div className="setup-callout"><ShieldCheck size={20} /><div><strong>Activez les comptes sécurisés et la synchronisation</strong><p>Ajoutez les identifiants Supabase dans <code>.env.local</code>, puis exécutez la migration SQL fournie dans <code>supabase/migrations</code>.</p></div></div>}
  </>;
}

function Toast({ message }: { message: string }) {
  return <div role="status" aria-live="polite" className="toast"><CheckCircle2 size={17} />{message}</div>;
}
