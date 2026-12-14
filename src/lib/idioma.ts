// Aba EN da biblioteca: os mesmos vídeos dublados em inglês, sem legenda.
// O idioma vem da URL (/metaforas?lang=en), então o link compartilhado já
// abre na aba certa e o PT continua exatamente como era.

export type Idioma = "pt" | "en";

export function idiomaDe(valor: string | string[] | undefined): Idioma {
  const v = Array.isArray(valor) ? valor[0] : valor;
  return v === "en" ? "en" : "pt";
}

export const TEXTOS = {
  pt: {
    buscar: "Buscar por título ou dor...",
    resultado: (n: number, termo: string) =>
      `${n} resultado${n === 1 ? "" : "s"} para “${termo}”`,
    novosDaSemana: "Vídeos novos da semana",
    continuarAssistindo: "Continuar assistindo",
    maisVistos: "Mais vistos",
    rolarEsquerda: "Rolar para a esquerda",
    rolarDireita: "Rolar para a direita",
    // Ficha de uso clínico
    comoUsar: "Como usar na sessão",
    dor: "Dor",
    useQuando: "Use quando",
    naoUseQuando: "Não use quando",
    frasePreparo: "Frase de preparo",
    perguntasPrincipais: "Perguntas principais",
    ponte: "Ponte",
    doresAbordadas: "Dores abordadas",
    // Player
    voltar: "Voltar",
    fechar: "Fechar",
    baixar: "Baixar esta metáfora",
    baixarSemLogo: "Baixar sem logo",
    baixarSemLogoAria: "Baixar esta metáfora sem logo",
    // Compartilhar
    enviarWhatsApp: "Enviar no WhatsApp",
    preparandoVideo: "Preparando vídeo...",
    compartilhar: "Compartilhar",
    mensagemCopiada: "Mensagem copiada",
  },
  en: {
    buscar: "Search by title or theme...",
    resultado: (n: number, termo: string) =>
      `${n} result${n === 1 ? "" : "s"} for “${termo}”`,
    novosDaSemana: "New this week",
    continuarAssistindo: "Continue watching",
    maisVistos: "Most watched",
    rolarEsquerda: "Scroll left",
    rolarDireita: "Scroll right",
    comoUsar: "How to use it in session",
    dor: "Core issue",
    useQuando: "Use when",
    naoUseQuando: "Avoid when",
    frasePreparo: "Opening line",
    perguntasPrincipais: "Key questions",
    ponte: "Bridge",
    doresAbordadas: "Themes",
    voltar: "Back",
    fechar: "Close",
    baixar: "Download this metaphor",
    baixarSemLogo: "Download",
    baixarSemLogoAria: "Download this metaphor",
    enviarWhatsApp: "Send on WhatsApp",
    preparandoVideo: "Preparing video...",
    compartilhar: "Share",
    mensagemCopiada: "Message copied",
  },
} as const;

export type Textos = (typeof TEXTOS)[Idioma];
