import LoginForm from "./LoginForm";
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

// /login?lang=en é o login em inglês (link do e-mail e do PDF da versão
// vendida na Hotmart). Sem o parâmetro, o login de sempre, em português.
export default async function LoginMembroPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const idioma = idiomaDe((await searchParams).lang);
  return <LoginForm key={idioma} idioma={idioma} />;
}
