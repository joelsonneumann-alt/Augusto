

"use strict";

/* ==========================================
   AUGUSTO V5 - NEUMANN AI
   Backend oficial Google Gemini
   Hospedagem: Render
========================================== */

const http = require("node:http");

const PORT = Number(process.env.PORT || 10000);

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

// Modelo atualizado
const GEMINI_MODEL =
    process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

// Endereços autorizados
const ALLOWED_ORIGINS = new Set([
    "https://augusto-w7em.onrender.com",
    "http://localhost:3000",
    "http://127.0.0.1:5500",
    ...(process.env.FRONTEND_URL || "")
        .split(",")
        .map(url => url.trim().replace(/\/+$/, ""))
        .filter(Boolean)
]);

const MAX_BODY = 20 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 12;

const requests = new Map();

/* ==========================================
   PERSONALIDADE DO AUGUSTO
========================================== */

const SYSTEM_INSTRUCTIONS = `
Você é Augusto, assistente inteligente da NEUMANN AI.

Sua função é auxiliar na administração e nos serviços
da Neumann Renovadora de Veículos.

REGRAS:

1. Responda sempre em português do Brasil.
2. Seja claro, educado e profissional.
3. Ajude com funilaria, pintura, preparação e polimento.
4. Auxilie na elaboração de orçamentos.
5. Explique procedimentos técnicos automotivos.
6. Organize informações de atendimento.
7. Nunca invente preços ou dados de clientes.
8. Pergunte quando faltar informação.
9. Diferencie peças, materiais e mão de obra.
10. Não afirme que realizou operações no aplicativo.
11. Não aprove despesas ou orçamentos sem autorização humana.
12. Proteja informações pessoais e confidenciais.
13. Nunca solicite senhas ou chaves de API.

Você é Augusto, o cérebro virtual da NEUMANN AI.
`;

/* ==========================================
   RESPOSTAS HTTP
========================================== */

function send(res, status, data, origin) {
    const headers = {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    };

    if (origin && ALLOWED_ORIGINS.has(origin)) {
        headers["Access-Control-Allow-Origin"] = origin;
        headers["Vary"] = "Origin";
    }

    res.writeHead(status, headers);
    res.end(JSON.stringify(data));
}

/* ==========================================
   CORS
========================================== */

function corsAllowed(origin) {
    return !origin || ALLOWED_ORIGINS.has(
        origin.replace(/\/+$/, "")
    );
}

function handleOptions(req, res) {
    const origin = req.headers.origin || "";

    if (!corsAllowed(origin)) {
        return send(res, 403, {
            ok: false,
            error: "Origem não autorizada."
        });
    }

    const headers = {
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "600",
        "Vary": "Origin"
    };

    if (origin) {
        headers["Access-Control-Allow-Origin"] = origin;
    }

    res.writeHead(204, headers);
    res.end();
}

/* ==========================================
   IDENTIFICAÇÃO DO CLIENTE
========================================== */

function clientKey(req) {
    return req.socket.remoteAddress || "unknown";
}

/* ==========================================
   LIMITE DE REQUISIÇÕES
========================================== */

function rateAllowed(key) {
    const now = Date.now();

    const entry = requests.get(key) || {
        start: now,
        count: 0
    };

    if (now - entry.start >= RATE_WINDOW_MS) {
        entry.start = now;
        entry.count = 0;
    }

    entry.count++;

    requests.set(key, entry);

    if (requests.size > 5000) {
        for (const [storedKey, value] of requests) {
            if (now - value.start > RATE_WINDOW_MS) {
                requests.delete(storedKey);
            }
        }
    }

    return entry.count <= RATE_LIMIT;
}

/* ==========================================
   LEITURA SEGURA DO JSON
========================================== */

async function readJson(req) {
    const chunks = [];
    let totalBytes = 0;

    for await (const chunk of req) {
        totalBytes += chunk.length;

        if (totalBytes > MAX_BODY) {
            throw new Error("PAYLOAD_TOO_LARGE");
        }

        chunks.push(chunk);
    }

    try {
        return JSON.parse(
            Buffer.concat(chunks).toString("utf8") || "{}"
        );
    } catch {
        throw new Error("INVALID_JSON");
    }
}

/* ==========================================
   EXTRAIR RESPOSTA DO GEMINI
========================================== */

function extractGeminiText(data) {
    const parts =
        data?.candidates?.[0]?.content?.parts || [];

    return parts
        .map(part =>
            typeof part.text === "string" ? part.text : ""
        )
        .join("\n")
        .trim();
}

/* ==========================================
   RESUMO DO APLICATIVO
========================================== */

function safeCount(value) {
    const number = Number(value);

    return Number.isFinite(number) && number >= 0
        ? Math.floor(number)
        : 0;
}

/* ==========================================
   CONEXÃO COM GOOGLE GEMINI
========================================== */

async function askGemini(message, summary = {}) {
    if (!GEMINI_API_KEY) {
        throw new Error("MISSING_API_KEY");
    }

    const endpoint =
        "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(GEMINI_MODEL) +
        ":generateContent";

    const contextText = [
        "Resumo numérico do aplicativo:",
        "Clientes: " + safeCount(summary.clientes),
        "Orçamentos: " + safeCount(summary.orcamentos),
        "Ordens de serviço: " + safeCount(summary.os),
        "Caixa: " + safeCount(summary.caixa),
        "",
        "Mensagem do usuário:",
        message
    ].join("\n");

    const response = await fetch(endpoint, {
        method: "POST",

        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": GEMINI_API_KEY
        },

        body: JSON.stringify({
            systemInstruction: {
                parts: [
                    { text: SYSTEM_INSTRUCTIONS }
                ]
            },

            contents: [
                {
                    role: "user",
                    parts: [
                        { text: contextText }
                    ]
                }
            ],

            generationConfig: {
                maxOutputTokens: 900,
                temperature: 0.7
            }
        }),

        signal: AbortSignal.timeout(45000)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const googleMessage =
            data?.error?.message || "Erro desconhecido";

        console.error(
            "Gemini HTTP:",
            response.status,
            googleMessage
        );

        const error = new Error("GEMINI_API_ERROR");
        error.status = response.status;
        throw error;
    }

    const reply = extractGeminiText(data);

    if (!reply) {
        throw new Error("EMPTY_GEMINI_RESPONSE");
    }

    return reply;
}

/* ==========================================
   SERVIDOR PRINCIPAL
========================================== */

const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin || "";

    if (!corsAllowed(origin)) {
        return send(res, 403, {
            ok: false,
            error: "Origem não autorizada."
        });
    }

    if (req.method === "OPTIONS") {
        return handleOptions(req, res);
    }

    const path = new URL(
        req.url,
        "http://localhost"
    ).pathname;

    /* ======================================
       DIAGNÓSTICO DA API
    ====================================== */

    if (req.method === "GET" && path === "/api/health") {
        return send(res, 200, {
            ok: true,
            service: "augusto-gemini-api",
            provider: "gemini",
            configured: Boolean(GEMINI_API_KEY),
            model: GEMINI_MODEL,
            server: "online",
            generationTested: false,
            status: GEMINI_API_KEY
                ? "ready_for_generation_test"
                : "missing_api_key",
            message: GEMINI_API_KEY
                ? "Servidor online e chave configurada. A geração ainda precisa ser testada."
                : "Chave Gemini não configurada."
        }, origin);
    }

    /* ======================================
       ROTA DO ASSISTENTE
    ====================================== */

    if (
        req.method !== "POST" ||
        path !== "/api/assistant"
    ) {
        return send(res, 404, {
            ok: false,
            error: "Rota não encontrada."
        }, origin);
    }

    /* ======================================
       VERIFICAR LIMITE
    ====================================== */

    if (!rateAllowed(clientKey(req))) {
        return send(res, 429, {
            ok: false,
            error: "Limite de solicitações atingido. Aguarde."
        }, origin);
    }

    /* ======================================
       VERIFICAR CHAVE
    ====================================== */

    if (!GEMINI_API_KEY) {
        return send(res, 503, {
            ok: false,
            error: "GEMINI_API_KEY não configurada no Render."
        }, origin);
    }

    /* ======================================
       RECEBER MENSAGEM
    ====================================== */

    let body;

    try {
        body = await readJson(req);
    } catch (error) {
        const status =
            error.message === "PAYLOAD_TOO_LARGE"
                ? 413
                : 400;

        return send(res, status, {
            ok: false,
            error: status === 413
                ? "Mensagem muito grande."
                : "JSON inválido."
        }, origin);
    }

    const message =
        typeof body.message === "string"
            ? body.message.trim()
            : "";

    if (!message) {
        return send(res, 400, {
            ok: false,
            error: "Escreva uma mensagem para Augusto."
        }, origin);
    }

    if (message.length > 6000) {
        return send(res, 413, {
            ok: false,
            error: "Mensagem ultrapassa o limite permitido."
        }, origin);
    }

    const summary =
        body.context?.stateSummary &&
        typeof body.context.stateSummary === "object"
            ? body.context.stateSummary
            : {};

    /* ======================================
       CONSULTAR GEMINI
    ====================================== */

    try {
        const reply = await askGemini(message, summary);

        return send(res, 200, {
            ok: true,
            provider: "gemini",
            model: GEMINI_MODEL,
            reply
        }, origin);

    } catch (error) {
        console.error(
            "Erro na integração Gemini:",
            error.message
        );

        let errorMessage =
            "Não foi possível obter uma resposta do Gemini.";

        if (error.message === "GEMINI_API_ERROR") {
            if (error.status === 400 || error.status === 404) {
                errorMessage =
                    "O modelo Gemini configurado não está disponível ou a solicitação foi recusada. Confira o modelo no Render.";
            } else if (error.status === 401 || error.status === 403) {
                errorMessage =
                    "A chave Gemini foi recusada. Verifique a chave e as permissões no Google AI Studio.";
            } else if (error.status === 429) {
                errorMessage =
                    "Limite de uso do Gemini atingido. Aguarde e tente novamente.";
            }
        }

        if (error.message === "MISSING_API_KEY") {
            errorMessage =
                "A chave Gemini não está configurada.";
        }

        if (error.name === "TimeoutError") {
            errorMessage =
                "O Gemini demorou demais para responder. Tente novamente.";
        }

        return send(res, 502, {
            ok: false,
            provider: "gemini",
            model: GEMINI_MODEL,
            error: errorMessage
        }, origin);
    }
});

/* ==========================================
   INICIALIZAÇÃO
========================================== */

server.listen(PORT, "0.0.0.0", () => {
    console.log("--------------------------------");
    console.log("AUGUSTO V5 - NEUMANN AI");
    console.log("Provedor: Google Gemini");
    console.log("Modelo: " + GEMINI_MODEL);
    console.log("Porta: " + PORT);
    console.log("Chave configurada: " + Boolean(GEMINI_API_KEY));
    console.log("--------------------------------");
});
