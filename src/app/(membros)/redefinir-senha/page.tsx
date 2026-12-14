"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Idioma } from "@/lib/idioma";

const TEXTOS = {
  pt: {
    area: "Área de membros",
    titulo: "Criar uma senha nova",
    expirou:
      "Abra esta página pelo link que chegou no seu e-mail. Se você já abriu e continua vendo esta mensagem, o link expirou — peça outro em “Esqueci minha senha” na tela de login.",
    nova: "Nova senha",
    repita: "Repita a senha",
    curta: "A senha precisa ter pelo menos 6 caracteres.",
    diferentes: "As duas senhas não são iguais.",
    falhou: "Não consegui salvar. Peça um link novo na tela de login.",
    salvar: "Salvar e entrar",
    salvando: "Salvando...",
    destino: "/metaforas",
  },
  en: {
    area: "Members area",
    titulo: "Create a new password",
    expirou:
      "Open this page from the link in your email. If you already did and still see this message, the link has expired — request a new one with “Forgot my password” on the sign-in page.",
    nova: "New password",
    repita: "Repeat the password",
    curta: "The password must be at least 6 characters long.",
    diferentes: "The two passwords don't match.",
    falhou: "We couldn't save it. Request a new link on the sign-in page.",
    salvar: "Save and sign in",
    salvando: "Saving...",
    destino: "/metaforas?lang=en",
  },
} as const;

// Idioma que o login guardou ao pedir o link (o redirect não leva ?lang).
function lerIdiomaGuardado(): string | null {
  try {
    return localStorage.getItem("idioma-login");
  } catch {
    return null;
  }
}
const semAssinatura = () => () => {};

// Destino do link que sai no e-mail de "esqueci minha senha". O Supabase
// entrega a sessão de recuperação pelo fragmento da URL, e o client-side do
// @supabase/ssr troca isso por sessão sozinho — por isso a página só espera o
// evento antes de deixar salvar.
export default function RedefinirSenhaPage() {
  const router = useRouter();
  const [pronto, setPronto] = useState(false);
  const [senha, setSenha] = useState("");
  const [confirma, setConfirma] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  // Idioma: o da conta quando a sessão chega; antes disso, o que o login
  // deixou guardado.
  const guardado = useSyncExternalStore(semAssinatura, lerIdiomaGuardado, () => null);
  const [idiomaConta, setIdiomaConta] = useState<Idioma | null>(null);
  const idioma: Idioma = idiomaConta ?? (guardado === "en" ? "en" : "pt");
  const t = TEXTOS[idioma];

  useEffect(() => {
    const supabase = createClient();
    async function idiomaDaConta(userId: string) {
      const { data } = await supabase
        .from("members")
        .select("idioma")
        .eq("id", userId)
        .maybeSingle();
      setIdiomaConta(data?.idioma === "en" ? "en" : "pt");
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setPronto(true);
        idiomaDaConta(data.session.user.id);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((evento, sessao) => {
      if (evento === "PASSWORD_RECOVERY" || evento === "SIGNED_IN") {
        setPronto(true);
        if (sessao) idiomaDaConta(sessao.user.id);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (senha.length < 6) {
      setErro(t.curta);
      return;
    }
    if (senha !== confirma) {
      setErro(t.diferentes);
      return;
    }
    setSalvando(true);
    const { error } = await createClient().auth.updateUser({ password: senha });
    setSalvando(false);
    if (error) {
      setErro(t.falhou);
      return;
    }
    router.push(t.destino);
    router.refresh();
  }

  const inputClass =
    "glass-card mb-4 w-full rounded-xl px-3 py-2 text-sm text-zinc-100 focus:border-gold/60 focus:outline-none";

  return (
    <div className="animate-reveal flex min-h-[80vh] items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="glass-card w-full max-w-sm rounded-[32px] p-8">
        <span className="text-xs font-semibold uppercase tracking-widest text-gold-light">
          {t.area}
        </span>
        <h1 className="mb-6 mt-1 font-serif text-2xl italic text-zinc-50">
          {t.titulo}
        </h1>

        {!pronto ? (
          <p className="text-sm leading-relaxed text-zinc-400">
            {t.expirou}
          </p>
        ) : (
          <>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              {t.nova}
            </label>
            <input
              type="password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={inputClass}
            />

            <label className="mb-1 block text-xs font-medium text-zinc-400">
              {t.repita}
            </label>
            <input
              type="password"
              required
              value={confirma}
              onChange={(e) => setConfirma(e.target.value)}
              className={inputClass}
            />

            {erro && <p className="mb-4 text-sm text-red-400">{erro}</p>}

            <button
              type="submit"
              disabled={salvando}
              className="w-full rounded-full bg-gold py-2.5 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {salvando ? t.salvando : t.salvar}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
