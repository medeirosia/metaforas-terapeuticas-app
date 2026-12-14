"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CategoriaRow from "@/components/public/CategoriaRow";
import PosterCard from "@/components/public/PosterCard";
import VideoModal from "@/components/public/VideoModal";
import type { CategoriaComMetaforas, Metafora } from "@/lib/metaforas";
import { TEXTOS, type Idioma } from "@/lib/idioma";

const CHAVE_LOCALSTORAGE_PT = "metaforas-continuar-assistindo";
// O "continuar assistindo" de cada idioma é separado: o mesmo slug em inglês
// é outro vídeo, com outra duração.
const CHAVE_LOCALSTORAGE_EN = "metaforas-continuar-assistindo-en";
const EVENTO_ATUALIZACAO = "metaforas-progresso-atualizado";
const SLUG_METAFORA_DEMO = "guarda-chuva-aberto";

type ProgressoSalvo = Record<string, { progresso: number; atualizadoEm: number }>;

function subscribeProgressos(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(EVENTO_ATUALIZACAO, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(EVENTO_ATUALIZACAO, callback);
  };
}

function lerProgressos(chave: string) {
  return window.localStorage.getItem(chave) ?? "{}";
}

function getSnapshotPt() {
  return lerProgressos(CHAVE_LOCALSTORAGE_PT);
}

function getSnapshotEn() {
  return lerProgressos(CHAVE_LOCALSTORAGE_EN);
}

function getServerSnapshotProgressos() {
  return "{}";
}

function isMetaforaLiberadaDemo(metafora: Metafora) {
  return (
    metafora.status === "liberado" &&
    (metafora.slug === SLUG_METAFORA_DEMO ||
      metafora.titulo.toLowerCase() === "guarda-chuva aberto")
  );
}

// Seletor de idioma da biblioteca. Link de verdade (não estado), para a aba
// EN ter URL própria e o compartilhamento abrir direto nela.
function AbasIdioma({ idioma }: { idioma: Idioma }) {
  const base =
    "rounded-full px-3 py-1 text-xs font-semibold tracking-wide transition-colors duration-300";
  const ativa = "bg-gold text-black";
  const inativa = "text-zinc-300 hover:text-gold-light";
  return (
    <nav
      aria-label="Idioma / Language"
      className="glass-card flex shrink-0 items-center gap-1 rounded-full p-1"
    >
      <Link
        href="/metaforas?lang=pt"
        aria-current={idioma === "pt" ? "page" : undefined}
        className={`${base} ${idioma === "pt" ? ativa : inativa}`}
      >
        PT
      </Link>
      <Link
        href="/metaforas?lang=en"
        aria-current={idioma === "en" ? "page" : undefined}
        className={`${base} ${idioma === "en" ? ativa : inativa}`}
      >
        EN
      </Link>
    </nav>
  );
}

export default function NetflixExplorer({
  categorias,
  isDemo,
  emailAluno = null,
  licencaRedes = false,
  idioma = "pt",
}: {
  categorias: CategoriaComMetaforas[];
  isDemo: boolean;
  emailAluno?: string | null;
  licencaRedes?: boolean;
  idioma?: Idioma;
}) {
  const chaveProgresso = idioma === "en" ? CHAVE_LOCALSTORAGE_EN : CHAVE_LOCALSTORAGE_PT;
  const t = TEXTOS[idioma];
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [selecionada, setSelecionada] = useState<Metafora | null>(null);
  const [bloqueada, setBloqueada] = useState<Metafora | null>(null);

  const progressosRaw = useSyncExternalStore(
    subscribeProgressos,
    idioma === "en" ? getSnapshotEn : getSnapshotPt,
    getServerSnapshotProgressos
  );
  const progressos: ProgressoSalvo = useMemo(() => {
    try {
      return JSON.parse(progressosRaw);
    } catch {
      return {};
    }
  }, [progressosRaw]);

  const todas = useMemo(
    () =>
      categorias.flatMap((categoria) =>
        categoria.metaforas.map((metafora) => ({
          metafora,
          categoriaNome: categoria.nome,
        }))
      ),
    [categorias]
  );

  const categoriaPorMetaforaId = useMemo(() => {
    const mapa = new Map<string, string>();
    todas.forEach(({ metafora, categoriaNome }) =>
      mapa.set(metafora.id, categoriaNome)
    );
    return mapa;
  }, [todas]);

  // A fileira do topo é "Vídeos novos da semana": quem liga é o campo destaque
  // no admin, e o mais recente entra primeiro. O vídeo continua também na
  // fileira da categoria dele.
  const destaques = useMemo(
    () =>
      todas
        .filter((item) => item.metafora.destaque)
        .map((i) => i.metafora)
        .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "")),
    [todas]
  );

  // "Mais vistos" é curadoria, não contador: quem liga é o campo mais_vistos
  // no admin, e o vídeo continua também na fileira da categoria dele. Precisa
  // reordenar por `ordem`: `todas` vem agrupado por categoria, então sem isso
  // a fileira sai na ordem em que as categorias aparecem, não na do acervo.
  const maisVistos = useMemo(
    () =>
      todas
        .filter((item) => item.metafora.mais_vistos)
        .map((i) => i.metafora)
        .sort((a, b) => a.ordem - b.ordem),
    [todas]
  );

  const continuarAssistindo = useMemo(() => {
    const entradas = Object.entries(progressos)
      .filter(([, v]) => v.progresso >= 3 && v.progresso < 95)
      .sort((a, b) => b[1].atualizadoEm - a[1].atualizadoEm);

    return entradas
      .map(([slug]) => todas.find((t) => t.metafora.slug === slug)?.metafora)
      .filter((m): m is Metafora => Boolean(m));
  }, [progressos, todas]);

  const progressoPorSlug = useMemo(() => {
    const mapa: Record<string, number> = {};
    Object.entries(progressos).forEach(([slug, v]) => {
      mapa[slug] = v.progresso;
    });
    return mapa;
  }, [progressos]);

  const resultadosBusca = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return null;
    return todas
      .filter(({ metafora, categoriaNome }) => {
        const alvo = [
          metafora.titulo,
          metafora.resumo ?? "",
          categoriaNome,
          ...metafora.dores,
        ]
          .join(" ")
          .toLowerCase();
        return alvo.includes(termo);
      })
      .map((item) => item.metafora);
  }, [busca, todas]);

  function salvarProgresso(slug: string, progresso: number) {
    try {
      const atual: ProgressoSalvo = JSON.parse(lerProgressos(chaveProgresso));
      const proximo = {
        ...atual,
        [slug]: { progresso, atualizadoEm: Date.now() },
      };
      window.localStorage.setItem(chaveProgresso, JSON.stringify(proximo));
      window.dispatchEvent(new Event(EVENTO_ATUALIZACAO));
    } catch {
      // localStorage indisponível — segue sem persistir
    }
  }

  function handleSelect(metafora: Metafora) {
    if (isDemo) {
      if (isMetaforaLiberadaDemo(metafora)) {
        setSelecionada(metafora);
        return;
      }
      setBloqueada(metafora);
      return;
    }
    if (metafora.status === "em_breve") return;
    setSelecionada(metafora);
  }

  return (
    <div>
      <div className="sticky top-0 z-20 flex items-center gap-3 px-4 py-4 sm:px-6">
        {!isDemo && (
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={t.buscar}
            className="glass-card w-full max-w-xs rounded-full px-4 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] focus:border-gold/60 focus:outline-none"
          />
        )}
        <AbasIdioma idioma={idioma} />
      </div>

      <main className="pb-10">
        {resultadosBusca ? (
          <div className="animate-reveal px-4 sm:px-6">
            <h2 className="mb-3 text-sm text-zinc-400">
              {t.resultado(resultadosBusca.length, busca)}
            </h2>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8">
              {resultadosBusca.map((metafora) => (
                <PosterCard
                  key={metafora.id}
                  metafora={metafora}
                  onSelect={handleSelect}
                  progresso={progressoPorSlug[metafora.slug]}
                  preencherLargura
                  bloqueado={isDemo && !isMetaforaLiberadaDemo(metafora)}
                  idioma={idioma}
                />
              ))}
            </div>
          </div>
        ) : isDemo ? (
          <div className="animate-reveal flex flex-col gap-5 pt-4 sm:gap-6 sm:pt-6">
            {categorias.map((categoria) => (
              <CategoriaRow
                idioma={idioma}
                key={categoria.id}
                titulo={categoria.nome}
                metaforas={categoria.metaforas}
                onSelect={handleSelect}
                progressos={progressoPorSlug}
                isDemo
                compacto
                isLiberadaDemo={isMetaforaLiberadaDemo}
              />
            ))}
          </div>
        ) : (
          <div className="animate-reveal flex flex-col gap-8">
            {destaques.length > 0 && (
              <CategoriaRow
                idioma={idioma}
                titulo={t.novosDaSemana}
                metaforas={destaques}
                onSelect={handleSelect}
                progressos={progressoPorSlug}
                destaque
                isDemo={isDemo}
              />
            )}

            {continuarAssistindo.length > 0 && (
              <CategoriaRow
                idioma={idioma}
                titulo={t.continuarAssistindo}
                metaforas={continuarAssistindo}
                onSelect={handleSelect}
                progressos={progressoPorSlug}
                isDemo={isDemo}
              />
            )}

            {maisVistos.length > 0 && (
              <CategoriaRow
                idioma={idioma}
                titulo={t.maisVistos}
                metaforas={maisVistos}
                onSelect={handleSelect}
                progressos={progressoPorSlug}
                isDemo={isDemo}
              />
            )}

            {categorias.map((categoria) => (
              <CategoriaRow
                idioma={idioma}
                key={categoria.id}
                titulo={categoria.nome}
                metaforas={categoria.metaforas}
                onSelect={handleSelect}
                progressos={progressoPorSlug}
                isDemo={isDemo}
              />
            ))}
          </div>
        )}
      </main>

      {selecionada && (
        <VideoModal
          metafora={selecionada}
          categoriaNome={categoriaPorMetaforaId.get(selecionada.id) ?? ""}
          onClose={() => setSelecionada(null)}
          onProgresso={salvarProgresso}
          exibirCtaPreview={isDemo && isMetaforaLiberadaDemo(selecionada)}
          onUnlock={() => router.push("/#oferta")}
          emailAluno={emailAluno}
          licencaRedes={licencaRedes}
          idioma={idioma}
        />
      )}

      {bloqueada && (
        <PaywallModal
          idioma={idioma}
          titulo={bloqueada.titulo}
          onClose={() => setBloqueada(null)}
          onUnlock={() => router.push("/#oferta")}
        />
      )}
    </div>
  );
}

function PaywallModal({
  titulo,
  onClose,
  onUnlock,
  idioma = "pt",
}: {
  titulo: string;
  onClose: () => void;
  onUnlock: () => void;
  idioma?: Idioma;
}) {
  const en = idioma === "en";
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="animate-reveal w-full max-w-md rounded-[28px] border border-emerald-400/25 bg-[#0b0b10]/95 p-6 text-center shadow-[0_0_70px_rgba(16,185,129,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-400/15 text-2xl">
          🔒
        </span>
        <h2 className="mt-5 text-2xl font-black text-zinc-50">
          {en ? "Members-only content" : "Conteúdo Exclusivo da Biblioteca Vitalícia"}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300">
          <strong className="text-emerald-300">{titulo}</strong>{" "}
          {en
            ? "is part of the full library of therapeutic metaphor videos."
            : "faz parte do acervo completo de 147+ vídeos em HD."}
        </p>
        <button
          type="button"
          onClick={onUnlock}
          className="mt-6 w-full rounded-full bg-emerald-400 px-5 py-4 text-sm font-black uppercase tracking-wide text-black shadow-[0_0_34px_rgba(52,211,153,0.4)] transition-transform hover:scale-[1.02]"
        >
          {en ? "Unlock the full library" : "Desbloquear Biblioteca por R$ 67"}
        </button>
        {/* Quem já comprou e abriu o site sem entrar cai aqui achando que perdeu o acesso. */}
        <Link
          href="/login"
          className="mt-3 block w-full rounded-full border border-white/15 px-5 py-3 text-sm font-semibold text-zinc-100 transition-colors hover:border-gold/50 hover:text-gold-light"
        >
          {en ? "Already a member — Sign in" : "Já sou aluno — Entrar"}
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-300"
        >
          {en ? "Keep exploring" : "Continuar explorando"}
        </button>
      </div>
    </div>
  );
}
