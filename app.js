
"use strict";

/* ==========================================
   AUGUSTO - NEUMANN AI
   Arquivo: app.js
   Interface separada do HTML
   Inteligência: Gemini via Render
========================================== */

const STORE_KEY = "augusto_neumann_v5";
const CONFIG_KEY = "augusto_neumann_config_v5";

const DEFAULT_SERVER = "https://augusto-gpt-api.onrender.com";

const emptyState = () => ({
    atendimentos: [],
    contatos: [],
    orcamentos: [],
    os: [],
    caixa: []
});

let state = loadState();
let config = loadConfig();

/* ==========================================
   ARMAZENAMENTO
========================================== */

function loadState() {
    try {
        const saved = localStorage.getItem(STORE_KEY);
        return saved ? { ...emptyState(), ...JSON.parse(saved) } : emptyState();
    } catch (error) {
        console.error("Erro ao carregar dados:", error);
        return emptyState();
    }
}

function saveState() {
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify(state));
        updateDashboard();
    } catch (error) {
        console.error("Erro ao salvar dados:", error);
        showMessage("Não foi possível salvar os dados neste dispositivo.");
    }
}

function loadConfig() {
    try {
        return JSON.parse(localStorage.getItem(CONFIG_KEY)) || {
            serverUrl: DEFAULT_SERVER
        };
    } catch {
        return { serverUrl: DEFAULT_SERVER };
    }
}

function saveConfig() {
    const input = document.getElementById("server-url");

    if (!input) return;

    const value = input.value.trim().replace(/\/+$/, "");

    if (!value || !/^https?:\/\/.+/i.test(value)) {
        showSettingsStatus("Informe um endereço válido do servidor.");
        return;
    }

    config.serverUrl = value;

    try {
        localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
        showSettingsStatus("Endereço do servidor salvo.");
        checkServer();
    } catch (error) {
        showSettingsStatus("Não foi possível salvar a configuração.");
    }
}

/* ==========================================
   ELEMENTOS E MENSAGENS
========================================== */

function getElement(id) {
    return document.getElementById(id);
}

function showMessage(message) {
    console.log("[Augusto]", message);
}

function showSettingsStatus(message) {
    const element = getElement("settings-status");
    if (element) element.textContent = message;
}

function setConnection(status, message) {
    const indicator = getElement("connection-indicator");
    const text = getElement("connection-text");

    if (indicator) {
        indicator.dataset.status = status;
    }

    if (text) {
        text.textContent = message;
    }
}

/* ==========================================
   NAVEGAÇÃO
========================================== */

function navigateTo(pageId) {
    const pages = document.querySelectorAll(".page");

    pages.forEach(page => {
        page.classList.toggle("active", page.id === pageId);
    });

    document.querySelectorAll("[data-page]").forEach(button => {
        const active = button.dataset.page === pageId;

        button.classList.toggle("active", active);
        button.setAttribute("aria-current", active ? "page" : "false");
    });
}

function initializeNavigation() {
    document.querySelectorAll("[data-page]").forEach(button => {
        button.addEventListener("click", () => {
            navigateTo(button.dataset.page);
        });
    });
}

/* ==========================================
   PAINEL PRINCIPAL
========================================== */

function updateDashboard() {
    const counters = {
        "total-atendimentos": state.atendimentos.length,
        "total-clientes": state.contatos.length,
        "total-orcamentos": state.orcamentos.length,
        "total-os": state.os.length
    };

    Object.entries(counters).forEach(([id, value]) => {
        const element = getElement(id);
        if (element) element.textContent = value;
    });
}

/* ==========================================
   CONEXÃO COM RENDER
========================================== */

function getServerUrl() {
    return (config.serverUrl || DEFAULT_SERVER).replace(/\/+$/, "");
}

async function checkServer() {
    setConnection("checking", "Verificando servidor...");

    const aiStatus = getElement("ai-status");

    if (aiStatus) {
        aiStatus.textContent = "Conectando ao servidor Gemini...";
    }

    try {
        const response = await fetch(
            `${getServerUrl()}/api/health`,
            {
                method: "GET",
                cache: "no-store"
            }
        );

        if (!response.ok) {
            throw new Error("Servidor indisponível.");
        }

        const data = await response.json();

        if (!data.ok || data.provider !== "gemini") {
            throw new Error("Servidor não confirmou o Gemini.");
        }

        if (data.configured !== true) {
            throw new Error("Chave Gemini não configurada no Render.");
        }

        setConnection("online", "Gemini conectado");

        if (aiStatus) {
            aiStatus.textContent =
                `Augusto conectado ao Gemini (${data.model}).`;
        }

    } catch (error) {
        console.error("Falha na conexão:", error);

        setConnection("offline", "Servidor desconectado");

        if (aiStatus) {
            aiStatus.textContent = error.message;
        }
    }
}

/* ==========================================
   CHAT COM AUGUSTO / GEMINI
========================================== */

function addChatMessage(sender, message) {
    const container = getElement("chat-messages");

    if (!container) return;

    const bubble = document.createElement("div");
    bubble.className = `chat-message ${sender}`;

    const title = document.createElement("strong");
    title.textContent = sender === "user" ? "Você" : "Augusto";

    const content = document.createElement("p");
    content.textContent = message;

    bubble.append(title, content);
    container.appendChild(bubble);

    container.scrollTop = container.scrollHeight;
}

function getStateSummary() {
    return {
        clientes: state.contatos.length,
        orcamentos: state.orcamentos.length,
        os: state.os.length,
        caixa: state.caixa.length
    };
}

async function sendMessage(message) {
    const cleanMessage = message.trim();

    if (!cleanMessage) return;

    addChatMessage("user", cleanMessage);

    const button = getElement("send-message");
    const input = getElement("chat-input");
    const status = getElement("ai-status");

    if (button) button.disabled = true;
    if (input) input.disabled = true;

    if (status) {
        status.textContent = "Augusto está preparando uma resposta...";
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 50000);

    try {
        const response = await fetch(
            `${getServerUrl()}/api/assistant`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    message: cleanMessage,
                    context: {
                        stateSummary: getStateSummary()
                    }
                }),
                signal: controller.signal
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.error || `Erro do servidor: ${response.status}`
            );
        }

        if (!data.reply) {
            throw new Error("O Gemini não retornou uma resposta.");
        }

        addChatMessage("assistant", data.reply);

        if (status) {
            status.textContent = `Conectado ao Gemini (${data.model || "modelo ativo"}).`;
        }

        setConnection("online", "Gemini conectado");

    } catch (error) {
        console.error("Erro no atendimento:", error);

        let messageError = error.message;

        if (error.name === "AbortError") {
            messageError = "Tempo de resposta excedido. Tente novamente.";
        }

        addChatMessage(
            "assistant",
            "Não consegui concluir sua solicitação: " + messageError
        );

        if (status) {
            status.textContent = "Falha na comunicação com o servidor.";
        }

    } finally {
        clearTimeout(timeout);

        if (button) button.disabled = false;
        if (input) {
            input.disabled = false;
            input.focus();
        }
    }
}

/* ==========================================
   EVENTOS DO CHAT
========================================== */

function initializeChat() {
    const form = getElement("chat-form");
    const input = getElement("chat-input");

    if (!form || !input) return;

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const message = input.value.trim();

        if (!message) return;

        input.value = "";

        await sendMessage(message);
    });
}

/* ==========================================
   INICIALIZAÇÃO
========================================== */

function initializeSettings() {
    const input = getElement("server-url");
    const button = getElement("save-server");

    if (input) {
        input.value = getServerUrl();
    }

    if (button) {
        button.addEventListener("click", saveConfig);
    }
}

function initializeAugusto() {
    initializeNavigation();
    initializeChat();
    initializeSettings();

    updateDashboard();

    checkServer();

    console.log("Augusto Neumann AI iniciado.");
}

document.addEventListener("DOMContentLoaded", initializeAugusto);
