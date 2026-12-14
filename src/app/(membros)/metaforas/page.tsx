import NetflixExplorer from "@/components/public/NetflixExplorer";
import { getCategoriasComMetaforas } from "@/lib/metaforas-queries";
import { getAccessState } from "@/lib/access";
import { idiomaDe } from "@/lib/idioma";

export default async function MetaforasPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  // ?lang=en abre a aba EN (vídeos dublados em inglês). Sem o parâmetro,
  // a biblioteca é a mesma de sempre, em português.
  const idioma = idiomaDe((await searchParams).lang);
  const [categorias, { isDemo, userEmail, licencaRedes }] = await Promise.all([
    getCategoriasComMetaforas(idioma),
    getAccessState(),
  ]);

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
