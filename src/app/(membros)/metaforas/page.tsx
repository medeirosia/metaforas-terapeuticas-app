import NetflixExplorer from "@/components/public/NetflixExplorer";
import { getCategoriasComMetaforas } from "@/lib/metaforas-queries";
import { getAccessState } from "@/lib/access";
import type { Metadata } from "next";
import { idiomaDe } from "@/lib/idioma";

// Título da aba em inglês na versão em inglês.
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}): Promise<Metadata> {
  return idiomaDe((await searchParams).lang) === "en"
    ? { title: "Therapeutic Video Library" }
    : {};
}

export default async function MetaforasPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  // ?lang=en abre a aba EN (vídeos dublados em inglês) e ?lang=pt a de
  // português. Sem o parâmetro vale o idioma da conta: quem comprou a versão
  // em inglês (Hotmart) cai direto no EN; o resto, no português de sempre.
  const lang = (await searchParams).lang;
  const { isDemo, userEmail, licencaRedes, idiomaConta } = await getAccessState();
  const idioma = lang ? idiomaDe(lang) : (idiomaConta ?? "pt");
  const categorias = await getCategoriasComMetaforas(idioma);

  return (
    <NetflixExplorer
      // key: trocar de aba remonta o explorador, zerando busca e player abertos.
      key={idioma}
      categorias={categorias}
      isDemo={isDemo}
      // Quem comprou a licença de uso nas redes assiste sem a marca d'água.
      emailAluno={licencaRedes ? null : userEmail}
      licencaRedes={licencaRedes}
      idioma={idioma}
    />
  );
}
