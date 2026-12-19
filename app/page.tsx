"use client";
import { Visual } from "./visual";
import { Performance } from "./progress";
import Dashboard from "./dashboard";
import { FormEvent, useEffect, useState } from "react";
import {
  Archive,
  CalendarDays,
  Plus,
  Sigma,
  ArrowRight,
  LogOut,
  CircleCheck,
  Eye,
  EyeOff,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { db, loadTerms, saveTerm, type Term } from "./client";
import Theme from "./theme";

function Curves() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 230"
      className="absolute right-[-5%] top-0 h-full w-[55%] opacity-70"
      fill="none"
      stroke="#92f6c7"
      strokeWidth=".85"
    >
      {Array.from({ length: 50 }, (_, i) => (
        <ellipse
          key={i}
          cx="160"
          cy="115"
          rx="125"
          ry="53"
          transform={`rotate(${i * 3.6} 160 115) translate(${i * 0.9} 0)`}
        />
      ))}
    </svg>
  );
}

function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  async function enter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const { error } = await db.auth.signInWithPassword({
        email: String(form.get("email")).trim(),
        password: String(form.get("password")),
      });
      if (error)
        setError(
          error.status === 400
            ? "Confira o e-mail, a senha e a confirmação da conta."
            : "Não foi possível entrar. Tente novamente em instantes.",
        );
    } catch {
      setError("Verifique sua conexão e tente de novo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="panel mx-auto grid max-w-4xl overflow-hidden md:grid-cols-2">
      <section className="relative flex min-h-48 flex-col justify-end overflow-hidden bg-[#10483f] p-7 text-white md:min-h-[480px] md:p-10">
        <div className="art">
          <Curves />
        </div>
        <div className="relative">
          <p className="mb-3 text-xs font-bold uppercase tracking-[.17em] text-emerald-200">
            Vida acadêmica
          </p>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
            Um semestre
            <br />
            de cada vez.
          </h1>
        </div>
      </section>
      <form onSubmit={enter} className="grid content-center gap-5 p-6 md:p-10">
        <h2 className="text-2xl">Acesse sua conta</h2>
        <label>
          E-mail
          <input
            name="email"
            type="email"
            placeholder="voce@exemplo.com"
            autoComplete="username"
            required
          />
        </label>
        <label>
          Senha
          <span className="relative block">
            <input
              name="password"
              type={visible ? "text" : "password"}
              placeholder="Sua senha"
              className="pr-12"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="absolute right-1 top-1 p-3 muted"
              aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          {busy ? "Entrando…" : "Entrar"} <ArrowRight size={18} />
        </button>
        <p className="muted text-center text-sm">
          Acesso restrito a contas cadastradas.
        </p>
      </form>
    </div>
  );
}

export default function Page() {
  const [user, setUser] = useState<User | null | undefined>();
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_, session) =>
      setUser(session?.user ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <>
      <header className="border-b">
        <div className="wrap flex h-20 items-center gap-2 sm:gap-3">
          <Sigma
            className="rounded-xl bg-emerald-800 p-2 text-white"
            size={40}
          />
          <strong className="text-xl tracking-tight">Semestre</strong>
          <div className="ml-auto">
            <Theme />
          </div>
          {user && (
            <Visual
              key={user.id}
              uid={user.id}
              initial={user.email?.charAt(0)}
            />
          )}
          {user && (
            <button
              className="flex items-center gap-2 p-2 text-sm"
              aria-label="Sair"
              onClick={() => db.auth.signOut({ scope: "local" })}
            >
              <LogOut size={17} />
              <span className="hidden sm:inline">Sair</span>
            </button>
          )}
        </div>
      </header>
      <main className="wrap py-5 md:py-10">
        {user === undefined ? (
          "Carregando…"
        ) : user ? (
          <Terms key={user.id} user={user} />
        ) : (
          <Login />
        )}
      </main>
    </>
  );
}

function Terms({ user }: { user: User }) {
  const [terms, setTerms] = useState<Term[] | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [activate, setActivate] = useState(true);
  const uid = user.id;
  useEffect(() => {
    let live = true;
    loadTerms(uid)
      .then((data) => {
        if (live) setTerms(data);
      })
      .catch((error) => {
        if (live)
          setMsg(
            error.message === "sem-perfil"
              ? "Esta conta não tem um perfil autorizado."
              : "Falha ao carregar seus períodos.",
          );
      });
    return () => {
      live = false;
    };
  }, [uid]);

  if (!terms)
    return (
      <div role="status">
        {msg || "Carregando períodos…"}{" "}
        {msg && (
          <button className="underline" onClick={() => location.reload()}>
            Recarregar
          </button>
        )}
      </div>
    );
  const active = terms.find((t) => t.active);
  const history = terms.filter((t) => !t.active);
  async function save(value: string, existing = false) {
    if (!terms || busy) return;
    if (!existing && terms.some((t) => t.name === value)) {
      setMsg("Esse período já está cadastrado.");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      await saveTerm(uid, terms, value, existing || activate);
      const next = await loadTerms(uid);
      setTerms(next);
      if (existing || activate || !active) location.hash = "inicio";
      if (!existing) {
        setName("");
        setActivate(true);
      }
      setMsg(existing ? "Período ativo atualizado." : "Período cadastrado.");
    } catch {
      setMsg(
        "Não foi possível confirmar a alteração. Recarregue a página para conferir.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dashboard
      greeting={
        user.email
          ?.split("@")[0]
          .replace(/[0-9]+$/, "")
          .split(/[._-]/)[0]
      }
      uid={uid}
      active={active}
      key={active?.id}
    >
      <p className="accent break-all text-sm">{user.email}</p>
      <h1 className="mt-2 mb-7 text-3xl font-bold tracking-tight sm:text-4xl">
        Meus períodos
      </h1>
      {active && (
        <a className="primary mb-4" href="#inicio">
          Abrir período {active.name} <ArrowRight size={16} />
        </a>
      )}
      {msg && (
        <p role="status" className="panel mb-4 p-4">
          {msg}
        </p>
      )}
      <div className="grid items-start gap-6 md:grid-cols-[1.6fr_1fr]">
        <section className="relative flex h-56 flex-col justify-center overflow-hidden rounded-3xl bg-[#10483f] px-6 text-white sm:px-9">
          <Curves />
          <div className="relative">
            <h2 className="text-sm text-emerald-200">
              <CalendarDays size={18} />
              Período ativo
            </h2>
            <p className="my-4 text-4xl font-semibold tracking-tight sm:text-5xl">
              {active?.name ?? "Comece aqui"}
            </p>
            <p className="max-w-[65%] text-sm">
              {active
                ? active.name.slice(-1) +
                  "º semestre de " +
                  active.name.slice(0, 4)
                : terms.length
                  ? "Ative um período do histórico."
                  : "Cadastre seu primeiro semestre."}
            </p>
          </div>
        </section>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(name);
          }}
          className="panel grid gap-5 p-6 md:row-span-2"
        >
          <h2>Novo período</h2>
          <label>
            Ano e semestre
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. 2027.1"
              required
              maxLength={6}
              pattern="[0-9]{4}[.][12]"
              title="Digite o ano, ponto e 1 ou 2"
            />
          </label>
          {active ? (
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={activate}
                onChange={(e) => setActivate(e.target.checked)}
                className="mt-1 size-4 shrink-0 accent-emerald-700"
              />
              <span>
                Tornar ativo
                <span className="muted mt-1 block font-normal">
                  {activate
                    ? "O período " + active.name + " irá para o histórico."
                    : "O novo período irá para o histórico."}
                </span>
              </span>
            </label>
          ) : (
            <p className="muted text-sm">
              O novo período será ativado automaticamente.
            </p>
          )}
          <button disabled={busy} className="primary">
            <Plus size={18} />
            Cadastrar período
          </button>
        </form>
        <section className="panel p-6">
          <h2>
            <Archive size={20} className="accent" />
            Histórico
          </h2>
          <Performance uid={uid} terms={terms} />
          {!history.length && (
            <p className="muted mt-3 text-sm">
              Os períodos arquivados aparecerão aqui.
            </p>
          )}
          {history.map((t) => (
            <div
              key={t.name}
              className="mt-4 flex items-center justify-between border-t pt-4"
            >
              <strong>{t.name}</strong>
              <button
                disabled={busy}
                onClick={() => save(t.name, true)}
                aria-label={"Ativar " + t.name}
                className="accent flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
              >
                <CircleCheck size={16} />
                Ativar
              </button>
            </div>
          ))}
        </section>
      </div>
    </Dashboard>
  );
}
