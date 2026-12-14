"use client";

import { useEffect, useRef, useState } from "react";
import MarcaDaguaAluno from "@/components/public/MarcaDaguaAluno";
import ShareButtons from "@/components/public/ShareButtons";
import { criarMensagemCompartilhar, type Metafora } from "@/lib/metaforas";
import { TEXTOS, type Idioma, type Textos } from "@/lib/idioma";

// Ficha de uso clinico: o que o terapeuta precisa pra levar a metafora
// pra dentro da sessao. Cada linha e opcional — metafora sem ficha
// preenchida nao mostra bloco nenhum, em vez de mostrar rotulo vazio.
function LinhaFicha({ rotulo, texto, alerta = false }: {
  rotulo: string;
  texto: string | null;
  alerta?: boolean;
}) {
  if (!texto?.trim()) return null;
  return (
    <p className="text-sm leading-relaxed text-zinc-300">
      <span
        className={`font-semibold ${alerta ? "text-rose-300" : "text-gold-light"}`}
      >
        {rotulo}:
      </span>{" "}
      {texto}
    </p>
  );
}

function FichaClinica({ metafora, t }: { metafora: Metafora; t: Textos }) {
  const perguntas = metafora.ficha_perguntas ?? [];
  const temFicha =
    perguntas.length > 0 ||
    [
      metafora.ficha_dor,
      metafora.ficha_usar,
      metafora.ficha_nao_usar,
      metafora.ficha_preparo,
      metafora.ficha_ponte,
    ].some((campo) => campo?.trim());

  if (!temFicha) return null;

  return (
    <section className="mt-5 space-y-3 rounded-2xl border border-gold/20 bg-gold/[0.04] p-4">
      <p className="text-xs font-semibold uppercase tracking-widest text-gold-light">
        {t.comoUsar}
      </p>

      <LinhaFicha rotulo={t.dor} texto={metafora.ficha_dor} />
      <LinhaFicha rotulo={t.useQuando} texto={metafora.ficha_usar} />
      <LinhaFicha rotulo={t.naoUseQuando} texto={metafora.ficha_nao_usar} alerta />

      {metafora.ficha_preparo?.trim() && (
        <p className="text-sm leading-relaxed text-zinc-300">
          <span className="font-semibold text-gold-light">{t.frasePreparo}:</span>{" "}
          <span className="italic">&ldquo;{metafora.ficha_preparo}&rdquo;</span>
        </p>
      )}

      {perguntas.length > 0 && (
        <div>
          <p className="mb-1 text-sm font-semibold text-gold-light">
            {t.perguntasPrincipais}
          </p>
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-zinc-300 marker:text-gold/70">
            {perguntas.map((pergunta) => (
              <li key={pergunta}>{pergunta}</li>
            ))}
          </ol>
        </div>
      )}

      {metafora.ficha_ponte?.trim() && (
        <p className="text-sm leading-relaxed text-zinc-300">
          <span className="font-semibold text-gold-light">{t.ponte}:</span>{" "}
          <span className="italic">&ldquo;{metafora.ficha_ponte}&rdquo;</span>
        </p>
      )}
    </section>
  );
}

export default function VideoModal({
  metafora,
  categoriaNome,
  onClose,
  onProgresso,
  exibirCtaPreview = false,
  onUnlock,
  emailAluno = null,
  licencaRedes = false,
  idioma = "pt",
}: {
  metafora: Metafora;
  categoriaNome: string;
  onClose: () => void;
  onProgresso: (slug: string, progresso: number) => void;
  exibirCtaPreview?: boolean;
  onUnlock?: () => void;
  emailAluno?: string | null;
  licencaRedes?: boolean;
  idioma?: Idioma;
}) {
  const t = TEXTOS[idioma];
  const en = idioma === "en";
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoFinalizado, setVideoFinalizado] = useState(false);
  // O que vai anexado no "Enviar no WhatsApp": a mesma regra do botão de
  // baixar. Com licença, a versão limpa; sem licença, o arquivo com logo.
  // Na aba EN o arquivo público já é limpo (sem logo nem legenda).
  const arquivoWhatsApp = en
    ? metafora.video_url ?? ""
    : licencaRedes
      ? `/api/baixar/${metafora.slug}`
      : metafora.video_url ?? "";
  // No EN o download é sempre o arquivo público (já sem logo), com rótulo escrito.
  const botaoEscrito = licencaRedes || en;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    function registrarProgresso() {
      if (!video || !video.duration) return;
      const pct = (video.currentTime / video.duration) * 100;
      onProgresso(metafora.slug, pct);
    }

    function registrarFim() {
      setVideoFinalizado(true);
    }

    video.addEventListener("timeupdate", registrarProgresso);
    video.addEventListener("pause", registrarProgresso);
    video.addEventListener("ended", registrarFim);
    return () => {
      video.removeEventListener("timeupdate", registrarProgresso);
      video.removeEventListener("pause", registrarProgresso);
      video.removeEventListener("ended", registrarFim);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metafora.slug]);

  // O z-[80] fica acima do z-[70] da barra de navegação do rodapé no mobile.
  // Com z-50 a barra passava por cima do modal e cobria a parte de baixo
  // dele. No desktop não há barra, por isso só o celular era afetado.
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-card gold-glow animate-reveal relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-y-auto rounded-[32px] bg-[#0a0a0a]/80 sm:flex-row sm:overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex w-full shrink-0 flex-col bg-black sm:w-[300px]">
          <div
            className={`relative w-full bg-black ${
              exibirCtaPreview
                ? "h-[calc(92dvh-2rem)] sm:h-auto sm:aspect-[9/16]"
                : // No celular o 9:16 puro comia 715px de uma tela de 812 e
                  // empurrava a ficha inteira pra fora. Teto de 55dvh devolve
                  // espaço pro título e pra ficha sem cortar o vídeo.
                  "aspect-[9/16] max-h-[55dvh] sm:max-h-none"
            }`}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={t.voltar}
              className="absolute left-4 top-4 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/65 text-2xl font-light leading-none text-white shadow-[0_0_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition-colors hover:border-emerald-300/60 hover:text-emerald-200"
            >
              ×
            </button>
            <video
              ref={videoRef}
              src={metafora.video_url ?? undefined}
              className="h-full w-full object-contain sm:object-cover"
              controls
              autoPlay
              playsInline
              onPlay={() => setVideoFinalizado(false)}
            />
            {!exibirCtaPreview && <MarcaDaguaAluno email={emailAluno} />}
            {exibirCtaPreview && (
              <div className="absolute inset-x-3 bottom-3 z-20 rounded-3xl border border-emerald-400/35 bg-[#07100c]/92 p-3 text-center shadow-[0_-18px_48px_rgba(16,185,129,0.18),0_0_34px_rgba(52,211,153,0.2)] backdrop-blur-md sm:inset-x-4 sm:bottom-4 sm:p-4">
                {videoFinalizado && (
                  <p className="mb-2 text-[11px] font-semibold text-emerald-200">
                    {en
                      ? "This is one of the metaphors in the full library."
                      : "Esta é 1 de 147+ metáforas disponíveis no acervo completo."}
                  </p>
                )}
                <p className="text-sm font-black leading-snug text-zinc-50">
                  {en
                    ? "Liked this metaphor? Unlock the full library."
                    : "Gostou desta metáfora? Libere o acervo completo com +147 vídeos."}
                </p>
                {!en && (
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                    Por apenas{" "}
                    <strong className="text-emerald-300">R$ 47</strong>{" "}
                  </p>
                )}
                <button
                  type="button"
                  onClick={onUnlock}
                  className="relative mt-2.5 inline-flex w-full items-center justify-center overflow-hidden rounded-full bg-emerald-400 px-4 py-3 text-xs font-black uppercase tracking-wide text-black shadow-[0_0_34px_rgba(52,211,153,0.45)] transition-transform hover:scale-[1.02]"
                >
                  <span className="absolute inset-0 animate-pulse bg-emerald-300/40" />
                  <span className="shine-sweep absolute -left-14 top-0 h-full w-12 -skew-x-12 bg-white/50 shadow-[0_0_24px_rgba(255,255,255,0.7)]" />
                  <span className="relative">
                    {en ? "🚀 Unlock all metaphors" : "🚀 Desbloquear todas as metáforas"}
                  </span>
                </button>
              </div>
            )}
          </div>
          {!exibirCtaPreview && (
            // Baixar e WhatsApp numa faixa própria embaixo do vídeo. Antes
            // ficavam por cima da imagem, no meio da tela e em cima da
            // legenda, e o Kenneth pediu pra tirar dali.
            <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#0a0a0a] px-4 py-3">
              <a
                // Com licença de uso nas redes, baixa a versão limpa (sem
                // logo) pela rota que confere a licença e assina o link.
                //
                // Quem tem licença vê um botão ESCRITO. O ícone mudo fazia
                // o comprador salvar o vídeo pelo player e levar o arquivo
                // com logo, achando que a licença não tinha funcionado.
                //
                // Sem licença o arquivo está em outro domínio (Supabase) e o
                // navegador ignora o atributo download: no iPhone o vídeo só
                // abria em tela cheia. O ?download= faz o Storage responder
                // como anexo, e aí baixa.
                href={
                  licencaRedes && !en
                    ? `/api/baixar/${metafora.slug}`
                    : metafora.video_url
                      ? `${metafora.video_url}?download=${metafora.slug}.mp4`
                      : "#"
                }
                download={`${metafora.slug}.mp4`}
                aria-label={botaoEscrito ? t.baixarSemLogoAria : t.baixar}
                className={
                  botaoEscrito
                    ? "flex h-11 items-center gap-2 rounded-full border border-gold/55 bg-black/70 px-4 text-xs font-semibold text-gold-light shadow-[0_0_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition-colors hover:border-gold hover:text-gold-hover"
                    : "flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white shadow-[0_0_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition-colors hover:border-gold hover:text-gold-hover"
                }
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5 shrink-0"
                >
                  <path d="M12 3v12" />
                  <path d="m7 11 5 5 5-5" />
                  <path d="M4 20h16" />
                </svg>
                {botaoEscrito && (
                  <span className="whitespace-nowrap">{t.baixarSemLogo}</span>
                )}
              </a>
              <ShareButtons
                titulo={metafora.titulo}
                videoUrl={metafora.video_url ?? ""}
                arquivoUrl={arquivoWhatsApp}
                slug={metafora.slug}
                mensagem={criarMensagemCompartilhar(
                  metafora.titulo,
                  metafora.resumo ?? "",
                  idioma
                )}
                idioma={idioma}
                compacto
              />
            </div>
          )}
        </div>

        <div
          // No celular a ficha fica aberta, embaixo do vídeo, e quem rola é o
          // modal inteiro. A gaveta de 7rem com rolagem própria cortava o
          // título e deixava a ficha difícil de ler.
          className="relative z-10 flex flex-1 flex-col gap-3 border-t border-white/10 bg-[#0a0a0a]/95 p-5 font-sans font-light backdrop-blur-xl sm:overflow-y-auto sm:border-l sm:border-t-0 sm:p-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-gold-light">
                {categoriaNome}
              </span>
              <h2 className="mt-1 font-serif text-2xl italic text-zinc-50">
                {metafora.titulo}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.fechar}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] hover:border-gold/50 hover:text-gold-light"
            >
              ✕
            </button>
          </div>

          <div>
            <p className="text-sm leading-relaxed text-zinc-300">
              {metafora.descricao ?? ""}
            </p>

            <div className="mt-4">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-gold-light">
                {t.doresAbordadas}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {metafora.dores.map((dor) => (
                  <span
                    key={dor}
                    className="rounded-full border border-gold/20 bg-gold/10 px-2.5 py-1 text-xs font-medium text-gold-light"
                  >
                    {dor}
                  </span>
                ))}
              </div>
            </div>

            <FichaClinica metafora={metafora} t={t} />

            <div className="mt-4 pt-2">
              <ShareButtons
                titulo={metafora.titulo}
                videoUrl={metafora.video_url ?? ""}
                arquivoUrl={arquivoWhatsApp}
                slug={metafora.slug}
                mensagem={criarMensagemCompartilhar(
                  metafora.titulo,
                  metafora.resumo ?? "",
                  idioma
                )}
                idioma={idioma}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
