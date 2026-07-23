/**
 * Função que fala com a API da Anthropic em nome do site.
 * A chave vive aqui, no servidor — nunca chega ao browser.
 *
 * JavaScript simples, sem dependências: não precisa de instalar nada.
 *
 * Variáveis de ambiente a definir no painel da Netlify:
 *  - ANTHROPIC_API_KEY  (a chave — marcar como "secret")
 *  - SENHA_ACESSO       (o código dado aos participantes)
 */

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return json({ erro: "Método não permitido" }, 405);
  }

  const chave = process.env.ANTHROPIC_API_KEY;
  const senhaCorreta = process.env.SENHA_ACESSO;

  if (!chave) {
    return json({ erro: "Ferramenta ainda não configurada. Falta a chave de API no servidor." }, 500);
  }

  let corpo;
  try {
    corpo = JSON.parse(event.body || "{}");
  } catch (e) {
    return json({ erro: "Pedido inválido." }, 400);
  }

  // Palavra-passe
  if (senhaCorreta && corpo.senha !== senhaCorreta) {
    return json({ erro: "SENHA_INCORRETA" }, 401);
  }

  if (!corpo.prompt || typeof corpo.prompt !== "string") {
    return json({ erro: "Falta o texto a classificar." }, 400);
  }

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": chave,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1500,
        messages: [{ role: "user", content: corpo.prompt }],
      }),
    });

    if (!r.ok) {
      const detalhe = await r.text();
      return json({ erro: "Erro na API da Anthropic.", detalhe: detalhe.slice(0, 300) }, 502);
    }

    const dados = await r.json();
    const texto = (dados.content || [])
      .filter(function (b) { return b.type === "text"; })
      .map(function (b) { return b.text; })
      .join("\n");

    return json({ texto: texto });
  } catch (e) {
    return json({ erro: "Falha de rede ao contactar a IA.", detalhe: String(e).slice(0, 200) }, 502);
  }
};

function json(obj, status) {
  return {
    statusCode: status || 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(obj),
  };
}
