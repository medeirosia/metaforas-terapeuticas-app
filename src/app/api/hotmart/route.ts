import { NextResponse } from "next/server";
import { enviarEmailAcesso, gerarSenha, type EmailAcesso } from "@/lib/acesso";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// Webhook da Hotmart: vende a versão em inglês da biblioteca
// ("Therapeutic Video Library", produto 9198275). Mesma esteira do /api/kavoo,
// no formato do Postback 2.0 da Hotmart:
//   - evento em event (PURCHASE_APPROVED, PURCHASE_COMPLETE, PURCHASE_REFUNDED…)
//   - produto em data.product.id (cada order bump chega num postback próprio)
//   - comprador em data.buyer.email / data.buyer.name
//
// Fluxo:
//   PURCHASE_APPROVED / PURCHASE_COMPLETE → cria a conta com idioma "en",
//       members.acesso_pago = true e e-mail de acesso em inglês. Se o acesso
//       já está liberado (o COMPLETE chega depois do APPROVED, ou a pessoa já
//       era aluna da versão em português), não manda segundo e-mail.
//   PURCHASE_REFUNDED / PURCHASE_CHARGEBACK → tira o acesso, mas só de conta
//       que veio da venda em inglês: quem já comprou os vídeos em português e
//       devolveu só o inglês continua com o que pagou na Kavoo.
//   O resto (boleto gerado, carrinho abandonado, cancelada…) → 200 e nada.
//
// Env (Vercel, server-only):
//   HOTMART_WEBHOOK_TOKEN  vai no ?token= da URL cadastrada na Hotmart.
//   HOTMART_HOTTOK         opcional: o "Hottok de verificação" da conta, que a
//                          Hotmart manda no header X-HOTMART-HOTTOK.
//   HOTMART_PRODUTO_IDS    IDs que liberam (padrão: 9198275).
//   (o resto é o mesmo do /api/kavoo: ADMIN_EMAIL/ADMIN_PASSWORD, RESEND…)

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientIsolado() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

async function clientComoAdmin() {
  const client = clientIsolado();
  const { error } = await client.auth.signInWithPassword({
    email: process.env.ADMIN_EMAIL!,
    password: process.env.ADMIN_PASSWORD!,
  });
  if (error) throw new Error(`login do admin falhou: ${error.message}`);
  return client;
}

type CompraHotmart = {
  event?: string;
  data?: {
    product?: { id?: number | string; name?: string };
    buyer?: { email?: string; name?: string; first_name?: string };
    purchase?: { transaction?: string; status?: string };
  };
};

const LIBERA = new Set(["PURCHASE_APPROVED", "PURCHASE_COMPLETE"]);
const REVOGA = new Set(["PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK"]);

function autorizado(request: Request): boolean {
  const hottok = request.headers.get("x-hotmart-hottok");
  if (process.env.HOTMART_HOTTOK && hottok === process.env.HOTMART_HOTTOK) return true;
  const token = new URL(request.url).searchParams.get("token");
  return Boolean(process.env.HOTMART_WEBHOOK_TOKEN) && token === process.env.HOTMART_WEBHOOK_TOKEN;
}

function produtoDaVersaoEn(payload: CompraHotmart): boolean {
  const ids = (process.env.HOTMART_PRODUTO_IDS ?? "9198275")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  const id = payload.data?.product?.id;
  return id != null && ids.includes(String(id));
}

// O botão "Testar" da Hotmart manda um comprador @example.com: não vira conta.
function compradorDeExemplo(email: string): boolean {
  const dominio = email.split("@")[1] ?? "";
  return /(^|\.)(example|exemplo|teste?)\.(com|com\.br|org|net)$/.test(dominio);
}

export async function POST(request: Request) {
  if (!autorizado(request)) {
    return NextResponse.json({ erro: "token inválido" }, { status: 401 });
  }

  const payload: CompraHotmart | null = await request.json().catch(() => null);
  if (!payload) {
    return NextResponse.json({ erro: "payload inválido" }, { status: 400 });
  }

  const evento = String(payload.event ?? "").toUpperCase();
  const email = String(payload.data?.buyer?.email ?? "").trim().toLowerCase();
  const nome = payload.data?.buyer?.name ?? payload.data?.buyer?.first_name ?? "";

  if (!LIBERA.has(evento) && !REVOGA.has(evento)) {
    return NextResponse.json({ ok: true, acao: "ignorado", evento });
  }
  if (!email) {
    return NextResponse.json({ erro: "payload sem e-mail" }, { status: 400 });
  }
  if (compradorDeExemplo(email)) {
    return NextResponse.json({ ok: true, acao: "teste", evento });
  }
  if (!produtoDaVersaoEn(payload)) {
    return NextResponse.json({ ok: true, acao: "outro-produto", evento });
  }

  const admin = await clientComoAdmin();

  if (REVOGA.has(evento)) {
    const { data: revogados, error } = await admin
      .from("members")
      .update({ acesso_pago: false })
      .eq("email", email)
      .eq("idioma", "en")
      .select("id");
    if (error) {
      console.error("[hotmart] revogação falhou:", error);
      return NextResponse.json({ erro: "falha ao revogar" }, { status: 500 });
    }
    return NextResponse.json({
      ok: true,
      acao: revogados && revogados.length > 0 ? "revogado" : "mantido",
    });
  }

  // Acesso já ativo: não cria conta nem manda outro e-mail.
  const { data: existente } = await admin
    .from("members")
    .select("id, acesso_pago")
    .eq("email", email)
    .maybeSingle();
  if (existente?.acesso_pago) {
    return NextResponse.json({ ok: true, acao: "ja-liberado" });
  }

  const senha = gerarSenha();
  const { data, error } = await clientIsolado().auth.signUp({ email, password: senha });

  let userId = data?.user?.id ?? null;
  let acesso: EmailAcesso = { tipo: "nova-conta", senha };
  // Com confirmação de e-mail ligada, o Supabase devolve um usuário "falso"
  // sem identidades para e-mail que já existe, em vez de erro.
  const contaJaExistia =
    /already|registered|exists/i.test(error?.message ?? "") ||
    (data?.user != null && (data.user.identities?.length ?? 0) === 0);

  if (error || !userId || contaJaExistia) {
    if (!contaJaExistia) {
      console.error("[hotmart] signUp falhou:", error);
      return NextResponse.json({ erro: "falha ao criar usuário" }, { status: 500 });
    }
    if (!existente) {
      console.error("[hotmart] usuário no Auth sem linha em members:", email);
      return NextResponse.json(
        { erro: "usuário órfão, criar manualmente no /admin/membros" },
        { status: 500 }
      );
    }
    userId = existente.id;
    acesso = { tipo: "recompra" };
  }

  const { error: upsertError } = await admin.from("members").upsert({
    id: userId,
    email,
    acesso_pago: true,
    idioma: "en",
  });
  if (upsertError) {
    console.error("[hotmart] upsert members falhou:", upsertError);
    return NextResponse.json({ erro: "falha ao liberar acesso" }, { status: 500 });
  }

  await enviarEmailAcesso(nome, email, acesso, "en");
  return NextResponse.json({ ok: true, acao: "liberado" });
}
