// Motor de acesso do comprador: gerar senha, montar e disparar o e-mail.
//
// Vivia dentro de api/kirvano/route.ts e só o webhook alcançava. O painel do
// admin precisa exatamente do mesmo e-mail (para presentear alguém ou para
// socorrer quem não recebeu), então virou lib compartilhada. O webhook e o
// painel mandam o MESMO e-mail — mudou aqui, mudou nos dois.

import type { Idioma } from "@/lib/idioma";

export type EmailAcesso =
  | { tipo: "nova-conta"; senha: string }
  | { tipo: "recompra" };

// Senha legível ditada por telefone: sem 0/O/1/l/I.
export function gerarSenha(): string {
  const letras = "abcdefghijkmnopqrstuvwxyz";
  const numeros = "23456789";
  const b = new Uint32Array(10);
  crypto.getRandomValues(b);
  return (
    [...Array(6)].map((_, i) => letras[b[i] % letras.length]).join("") +
    [...Array(4)].map((_, i) => numeros[b[6 + i] % numeros.length]).join("")
  );
}

export async function enviarEmailAcesso(
  nome: string,
  email: string,
  acesso: EmailAcesso,
  idioma: Idioma = "pt"
) {
  if (idioma === "en") {
    return dispararEmail(montarEmailAcessoEn(nome, email, acesso));
  }

  // Mesma blindagem do painel: link de e-mail nunca pode sair apontando para
  // um endereço de desenvolvimento.
  const url = process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://")
    ? process.env.NEXT_PUBLIC_APP_URL
    : "https://www.metaforasterapeuticas.video";
  const primeiro = (nome || "").trim().split(" ")[0] || "tudo bem";

  const blocoCredenciais =
    acesso.tipo === "nova-conta"
      ? `
  <div style="background:#ffffff;border:1px solid #e6dccd;border-radius:12px;padding:22px;margin:0 0 28px">
    <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#8a7358;margin:0 0 4px">E-mail</p>
    <p style="font-size:16px;font-weight:600;color:#1a1a1a;margin:0 0 18px">${email}</p>
    <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#8a7358;margin:0 0 4px">Senha</p>
    <p style="font-size:22px;font-weight:700;letter-spacing:2px;color:#6f5b45;font-family:ui-monospace,Menlo,monospace;margin:0">${acesso.senha}</p>
  </div>`
      : `
  <div style="background:#ffffff;border:1px solid #e6dccd;border-radius:12px;padding:22px;margin:0 0 28px">
    <p style="font-size:15px;line-height:1.6;color:#1a1a1a;margin:0">
      Sua conta já existia, então seu acesso foi reativado — entre com o
      e-mail <strong style="color:#6f5b45">${email}</strong> e a senha que você já usava.
      Se não lembrar, use "Esqueci minha senha" na tela de login.
    </p>
  </div>`;

  const html = `
<div style="background:#f4efe8;padding:40px 16px">
  <div style="font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;max-width:520px;margin:0 auto;color:#1a1a1a">
    <img src="${url}/logo-metaforas-bronze.png" alt="Metáforas Terapêuticas" width="210" style="display:block;margin:0 auto 28px" />
    <div style="height:1px;background:#a78b71;opacity:0.5;margin:0 0 32px"></div>
    <p style="font-size:16px;color:#8a7358;margin:0 0 20px">Oi, ${primeiro}.</p>
    <p style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.45;color:#1a1a1a;margin:0 0 26px">
      Seu acesso à biblioteca de metáforas está liberado.
    </p>
    ${blocoCredenciais}
    <a href="${url}/login" style="display:inline-block;background:#a78b71;color:#0a0a0a;text-decoration:none;padding:15px 32px;border-radius:10px;font-size:16px;font-weight:700">
      Entrar na biblioteca
    </a>
    <p style="font-size:14px;color:#7a7268;line-height:1.6;margin:32px 0 0">
      Guarde este e-mail. Precisando de ajuda, é só responder.
    </p>
    <div style="height:1px;background:#e0d5c5;margin:32px 0 0"></div>
    <p style="font-size:12px;color:#9a9186;margin:16px 0 0">Metáforas Terapêuticas · metaforasterapeuticas.video</p>
  </div>
</div>`.trim();

  return dispararEmail({
    from: process.env.EMAIL_FROM!,
    to: email,
    subject: "Seu acesso à biblioteca de metáforas",
    html,
  });
}

type EmailPronto = {
  from: string;
  to: string;
  subject: string;
  html: string;
  text?: string;
};

async function dispararEmail(mensagem: EmailPronto) {
  const resposta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: mensagem.from,
      to: [mensagem.to],
      subject: mensagem.subject,
      html: mensagem.html,
      ...(mensagem.text ? { text: mensagem.text } : {}),
    }),
  });
  if (!resposta.ok) {
    throw new Error(`Resend ${resposta.status}: ${await resposta.text()}`);
  }
}

function urlDoApp() {
  return process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://")
    ? process.env.NEXT_PUBLIC_APP_URL
    : "https://www.metaforasterapeuticas.video";
}

function escaparHtml(texto: string) {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Versão em inglês (comprador da Hotmart). Mesmo remetente verificado do
// EMAIL_FROM, só com o nome em inglês; EMAIL_FROM_EN troca tudo se precisar.
// Sem o logo, que está escrito em português: o nome vai em texto.
export function montarEmailAcessoEn(
  nome: string,
  email: string,
  acesso: EmailAcesso
): EmailPronto {
  const url = urlDoApp();
  const linkEntrar = `${url}/login?lang=en`;
  const enderecoFrom =
    (process.env.EMAIL_FROM ?? "").match(/<([^>]+)>/)?.[1] ?? process.env.EMAIL_FROM ?? "";
  const from = process.env.EMAIL_FROM_EN || `Therapeutic Video Library <${enderecoFrom}>`;
  const primeiro = escaparHtml((nome || "").trim().split(" ")[0] || "");
  const saudacao = primeiro ? `Hi, ${primeiro}.` : "Hi there.";
  const emailHtml = escaparHtml(email);

  const blocoCredenciais =
    acesso.tipo === "nova-conta"
      ? `
  <div style="background:#ffffff;border:1px solid #e6dccd;border-radius:12px;padding:22px;margin:0 0 28px">
    <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#8a7358;margin:0 0 4px">Email</p>
    <p style="font-size:16px;font-weight:600;color:#1a1a1a;margin:0 0 18px">${emailHtml}</p>
    <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#8a7358;margin:0 0 4px">Password</p>
    <p style="font-size:22px;font-weight:700;letter-spacing:2px;color:#6f5b45;font-family:ui-monospace,Menlo,monospace;margin:0">${acesso.senha}</p>
  </div>`
      : `
  <div style="background:#ffffff;border:1px solid #e6dccd;border-radius:12px;padding:22px;margin:0 0 28px">
    <p style="font-size:15px;line-height:1.6;color:#1a1a1a;margin:0">
      You already had an account with us, so your access has been reactivated.
      Sign in with <strong style="color:#6f5b45">${emailHtml}</strong> and the
      password you already use. If you don't remember it, click
      "Forgot my password" on the sign-in page.
    </p>
  </div>`;

  const html = `
<div style="background:#f4efe8;padding:40px 16px">
  <div style="font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;max-width:520px;margin:0 auto;color:#1a1a1a">
    <p style="text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:13px;letter-spacing:4px;text-transform:uppercase;color:#8a7358;margin:0 0 6px">Therapeutic</p>
    <p style="text-align:center;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:26px;color:#6f5b45;margin:0 0 28px">Video Library</p>
    <div style="height:1px;background:#a78b71;opacity:0.5;margin:0 0 32px"></div>
    <p style="font-size:16px;color:#8a7358;margin:0 0 20px">${saudacao}</p>
    <p style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.45;color:#1a1a1a;margin:0 0 26px">
      Your access to the Therapeutic Video Library is ready.
    </p>
    ${blocoCredenciais}
    <a href="${linkEntrar}" style="display:inline-block;background:#a78b71;color:#0a0a0a;text-decoration:none;padding:15px 32px;border-radius:10px;font-size:16px;font-weight:700">
      Open the library
    </a>
    <p style="font-size:14px;color:#7a7268;line-height:1.6;margin:32px 0 0">
      Bookmark this page to come back anytime:<br />
      <a href="${linkEntrar}" style="color:#6f5b45">${linkEntrar.replace(/^https:\/\//, "")}</a>
    </p>
    <p style="font-size:14px;color:#7a7268;line-height:1.6;margin:16px 0 0">
      Keep this email. Need help? Just reply to it.
    </p>
    <div style="height:1px;background:#e0d5c5;margin:32px 0 0"></div>
    <p style="font-size:12px;color:#9a9186;margin:16px 0 0">Therapeutic Video Library · metaforasterapeuticas.video</p>
  </div>
</div>`.trim();

  const credenciaisTexto =
    acesso.tipo === "nova-conta"
      ? `Email: ${email}\nPassword: ${acesso.senha}`
      : `You already had an account, so your access has been reactivated. Sign in with ${email} and the password you already use. If you don't remember it, click "Forgot my password" on the sign-in page.`;

  const text = [
    saudacao,
    "",
    "Your access to the Therapeutic Video Library is ready.",
    "",
    credenciaisTexto,
    "",
    `Sign in here: ${linkEntrar}`,
    "",
    "Keep this email. Need help? Just reply to it.",
    "",
    "Therapeutic Video Library · metaforasterapeuticas.video",
  ].join("\n");

  return {
    from,
    to: email,
    subject: "Your access to the Therapeutic Video Library",
    html,
    text,
  };
}
