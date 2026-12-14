"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Idioma } from "@/lib/idioma";

const TEXTOS = {
  pt: {
    area: "Área de membros",
    titulo: "Entrar na minha conta",
    email: "E-mail",
    senha: "Senha",
    entrar: "Entrar",
    entrando: "Entrando...",
    esqueci: "Esqueci minha senha",
    enviando: "Enviando...",
    semEmail: "Escreva seu e-mail no campo acima e clique de novo.",
    falhaEnvio: "Não consegui enviar agora. Tente de novo em alguns minutos.",
    linkEnviado:
      "Pronto. Se existir conta com esse e-mail, o link para criar uma senha nova acabou de sair. Olhe também no spam.",
    invalido: "E-mail ou senha inválidos.",
    destino: "/metaforas",
  },
  en: {
    area: "Members area",
    titulo: "Sign in to your library",
    email: "Email",
    senha: "Password",
    entrar: "Sign in",
    entrando: "Signing in...",
    esqueci: "Forgot my password",
    enviando: "Sending...",
    semEmail: "Type your email in the field above and click again.",
    falhaEnvio: "We couldn't send it right now. Please try again in a few minutes.",
    linkEnviado:
      "Done. If there is an account with this email, a link to create a new password is on its way. Please check your spam folder too.",
    invalido: "Invalid email or password.",
    destino: "/metaforas?lang=en",
  },
} as const;

export default function LoginForm({ idioma }: { idioma: Idioma }) {
  const t = TEXTOS[idioma];
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  // Recuperacao de senha: sem isso, quem perde o e-mail de acesso fica
  // trancado para sempre e vira chamado manual.
  const [recuperando, setRecuperando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  // O Safari do iPhone restaura esta tela do bfcache ao tocar em Voltar, com o
  // estado congelado: sem isso o botao ficaria preso em "Entrando...".
  useEffect(() => {
    function aoMostrarPagina(event: PageTransitionEvent) {
      if (event.persisted) setCarregando(false);
    }

    window.addEventListener("pageshow", aoMostrarPagina);
    return () => window.removeEventListener("pageshow", aoMostrarPagina);
  }, []);

  async function recuperarSenha() {
    setErro(null);
    setAviso(null);
    if (!email) {
      setErro(t.semEmail);
      return;
    }
    setRecuperando(true);
    // A tela de senha nova não recebe ?lang (o redirect do Supabase tem que
    // bater com a lista de URLs permitidas), então o idioma vai por aqui.
    try {
      localStorage.setItem("idioma-login", idioma);
    } catch {}
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    setRecuperando(false);
    if (error) {
      setErro(t.falhaEnvio);
      return;
    }
    setAviso(t.linkEnviado);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: senha,
    });

    if (error) {
      setCarregando(false);
      setErro(t.invalido);
      return;
    }

    // Pagina inteira: a biblioteca abre com os cookies da sessao nova, sem
    // aproveitar o que o Sidebar pre-carregou enquanto a pessoa estava deslogada.
    // O botao segue em "Entrando..." ate a pagina trocar.
    window.location.assign(t.destino);
  }

  return (
    <div className="animate-reveal flex min-h-[80vh] items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="glass-card w-full max-w-sm rounded-[32px] p-8"
      >
        <span className="text-xs font-semibold uppercase tracking-widest text-gold-light">
          {t.area}
        </span>
        <h1 className="mb-6 mt-1 font-serif text-2xl italic text-zinc-50">
          {t.titulo}
        </h1>

        <label className="mb-1 block text-xs font-medium text-zinc-400">
          {t.email}
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="glass-card mb-4 w-full rounded-xl px-3 py-2 text-sm text-zinc-100 focus:border-gold/60 focus:outline-none"
        />

        <label className="mb-1 block text-xs font-medium text-zinc-400">
          {t.senha}
        </label>
        <input
          type="password"
          required
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          className="glass-card mb-6 w-full rounded-xl px-3 py-2 text-sm text-zinc-100 focus:border-gold/60 focus:outline-none"
        />

        {erro && <p className="mb-4 text-sm text-red-400">{erro}</p>}
        {aviso && <p className="mb-4 text-sm text-emerald-300">{aviso}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="w-full rounded-full bg-gold py-2.5 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {carregando ? t.entrando : t.entrar}
        </button>

        <button
          type="button"
          onClick={recuperarSenha}
          disabled={recuperando}
          className="mt-4 w-full text-center text-xs text-zinc-400 underline-offset-4 transition-colors hover:text-gold-light hover:underline disabled:opacity-60"
        >
          {recuperando ? t.enviando : t.esqueci}
        </button>
      </form>
    </div>
  );
}
