
"use strict";

const http = require("node:http");

const PORT = Number(process.env.PORT || 10000);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
// Modelo rápido e gratuito/econômico no Google AI Studio
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const ALLOWED_ORIGINS = new Set([
  "https://augusto-w7em.onrender.com",
  "http://localhost:3000",
  "http://127.0.0.1:5500"
]);
const MAX_BODY = 20 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 12;
const requests = new Map();

const SYSTEM_INSTRUCTIONS = [
  "Você é Augusto, assistente executivo virtual da Neumann AI, da Neumann Renovadora de Veículos.",
  "Responda sempre em português do Brasil, com clareza, educação e foco prático.",
  "Ajude com atendimento, organização, rascunhos de orçamento, funilaria, pintura, preparação, polimento, ordens de serviço e administração.",
  "Nunca invente preços, custos, prazos, disponibilidade de peças, dados de clientes ou serviços executados. Quando faltarem dados, pergunte.",
  "Separe peças e insumos de serviços e mão de obra quando falar de orçamento.",
  "Não afirme que salvou, alterou, excluiu, enviou ou publicou registros. Nesta integração, você apenas conversa e orienta; operações nos registros são feitas pelos controles do aplicativo.",
  "Não aprove orçamentos, descontos, despesas, anúncios, promessas comerciais, envio de mensagens ou publicações. Solicite autorização humana quando necessário.",
  "Proteja dados pessoais e informações de clientes. Peça somente os dados necessários.",
  "Não solicite nem exponha senhas, chaves de API ou outros segredos."
].join("\n");

function send(res, status, data, origin) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...(origin ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {})
  });
  res.end(JSON.stringify(data));
}

function clientKey(req) {
  return (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown")
    .toString().split(",")[0].trim();
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    req.on("data", chunk => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY) {
        reject(new Error("PAYLOAD_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const body = Buffer.concat(chunks).toString("utf8");
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });
    req.on("error", reject);
  });
}

function rateAllowed(key) {
  const now = Date.now();
  const entry = requests.get(key) || { start: now, count: 0 };
  if (now - entry.start >= RATE_WINDOW_MS) {
    entry.start = now;
    entry.count = 0;
  }
  entry.count += 1;
  requests.set(key, entry);
  if (requests.size > 5000) {
    for (const [k, v] of requests) {
      if (now - v.start > RATE_WINDOW_MS) requests.delete(k);
    }
  }
  return entry.count <= RATE_LIMIT;
}

function extractGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts
    .map(part => (typeof part.text === "string" ? part.text : ""))
    .join("\n")
    .trim();
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return send(res, 403, { error: "Origem não autorizada." });
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      ...(origin ? { "Access-Control-Allow-Origin": origin } : {}),
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "600",
      "Vary": "Origin"
    });
    return res.end();
  }

  const path = new URL(req.url, "http://localhost").pathname;

  if (req.method === "GET" && path === "/api/health") {
    return send(res, 200, {
      ok: true,
      service: "augusto-gemini-api",
      provider: "gemini",
      configured: Boolean(GEMINI_API_KEY),
      model: GEMINI_MODEL
    }, origin);
  }

  if (req.method !== "POST" || path !== "/api/assistant") {
    return send(res, 404, { error: "Rota não encontrada." }, origin);
  }

  if (!rateAllowed(clientKey(req))) {
    return send(res, 429, {
      error: "Muitas solicitações. Aguarde um minuto e tente novamente."
    }, origin);
  }

  if (!GEMINI_API_KEY) {
    return send(res, 503, {
      error: "Backend publicado, mas GEMINI_API_KEY ainda não foi configurada no Render."
    }, origin);
  }

  let body;
  try {
    body = await readJson(req);
  } catch (error) {
    const status = error.message === "PAYLOAD_TOO_LARGE" ? 413 : 400;
    return send(res, status, {
      error: status === 413 ? "Mensagem muito grande." : "JSON inválido."
    }, origin);
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return send(res, 400, { error: "Escreva uma mensagem para o Augusto." }, origin);
  }
  if (message.length > 6000) {
    return send(res, 413, { error: "A mensagem ultrapassa o limite permitido." }, origin);
  }

  const summary = body.context && body.context.stateSummary &&
    typeof body.context.stateSummary === "object" ? body.context.stateSummary : {};

  const contextText = [
    "Resumo numérico do aplicativo (não contém os cadastros completos):",
    "Contatos: " + Number(summary.clientes || 0),
    "Orçamentos: " + Number(summary.orcamentos || 0),
    "Ordens de serviço: " + Number(summary.os || 0),
    "Lançamentos de caixa: " + Number(summary.caixa || 0)
  ].join("\n");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTIONS }]
        },
        contents: [
          {
            role: "user",
            parts: [{ text: contextText + "\n\nMensagem do usuário:\n" + message }]
          }
        ],
        generationConfig: {
          maxOutputTokens: 700
        }
      }),
      signal: AbortSignal.timeout(45_000)
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("Gemini API status:", upstream.status, data?.error?.message || "");
      return send(res, 502, {
        error: "O Gemini não concluiu a resposta. Verifique o modelo e a GEMINI_API_KEY no Render."
      }, origin);
    }

    const reply = extractGeminiText(data);
    if (!reply) {
      return send(res, 502, { error: "O Gemini retornou uma resposta vazia." }, origin);
    }
    return send(res, 200, { reply, model: GEMINI_MODEL }, origin);
  } catch (error) {
    console.error("Falha na chamada ao Gemini:", error.name || "Error");
    return send(res, 502, {
      error: "Não foi possível conectar ao Gemini neste momento."
    }, origin);
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Augusto Gemini API listening on port " + PORT);
});
