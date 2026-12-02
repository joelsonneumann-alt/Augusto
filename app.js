

"use strict";

/* ==========================================
   AUGUSTO - NEUMANN AI
   Sistema principal
   Inteligência: Gemini via Render
   Voz: navegador / Android
========================================== */

const STORE_KEY = "augusto_neumann_v5";
const CONFIG_KEY = "augusto_neumann_config_v5";
const DEFAULT_SERVER = "https://augusto-gpt-api.onrender.com";

const emptyState = () => ({
    atendimentos: [],
    contatos: [],
    veiculos: [],
    orcamentos: [],
    os: [],
    caixa: []
});

let state = loadState();
let config = loadConfig();

let recognition = null;
let isListening = false;
let lastAssistantReply = "";

/* ==========================================
   ESTRUTURA DOS CADASTROS
========================================== */

const MODULES = {
    atendimento: {
        key: "atendimentos",
        container: "atendimento-content",
        title: "Atendimentos",
        fields: [
            { name: "cliente", label: "Nome do cliente", type: "text" },
            { name: "telefone", label: "Telefone", type: "tel" },
            { name: "assunto", label: "Assunto", type: "text" },
            { name: "descricao", label: "Descrição", type: "text" }
        ]
    },

    clientes: {
        key: "contatos",
        container: "clientes-content",
        title: "Clientes",
        fields: [
            { name: "nome", label: "Nome completo", type: "text" },
            { name: "telefone", label: "Telefone / WhatsApp", type: "tel" },
            { name: "email", label: "E-mail", type: "email" },
            { name: "endereco", label: "Endereço", type: "text" }
        ]
    },

    veiculos: {
        key: "veiculos",
        container: "veiculos-content",
        title: "Veículos",
        fields: [
            { name: "cliente", label: "Nome do cliente", type: "text" },
            { name: "marca", label: "Marca", type: "text" },
            { name: "modelo", label: "Modelo", type: "text" },
            { name: "ano", label: "Ano", type: "text" },
            { name: "placa", label: "Placa", type: "text" },
            { name: "cor", label: "Cor", type: "text" }
        ]
    },

    orcamentos: {
        key: "orcamentos",
        container: "orcamentos-content",
        title: "Orçamentos",
        fields: [
            { name: "cliente", label: "Cliente", type: "text" },
            { name: "veiculo", label: "Veículo", type: "text" },
            { name: "servico", label: "Descrição do serviço", type: "text" },
            { name: "valor", label: "Valor (R$)", type: "number" },
            { name: "status", label: "Status", type: "text" }
        ]
    },

    os: {
        key: "os",
        container: "os-content",
        title: "Ordens de Serviço",
        fields: [
            { name: "cliente", label: "Cliente", type: "text" },
            { name: "veiculo", label: "Veículo", type: "text" },
            { name: "servico", label: "Serviço", type: "text" },
            { name: "responsavel", label: "Responsável", type: "text" },
            { name: "status", label: "Status", type: "text" }
        ]
    },

    caixa: {
        key: "caixa",
        container: "caixa-content",
        title: "Caixa",
        fields: [
            { name: "descricao", label: "Descrição", type: "text" },
            { name: "tipo", label: "Tipo (Entrada ou Saída)", type: "text" },
            { name: "valor", label: "Valor (R$)", type: "number" },
            { name: "data", label: "Data", type: "date" }
        ]
    }
};

/* ==========================================
   ARMAZENAMENTO
========================================== */

function loadState() {
    try {
        const saved = localStorage.getItem(STORE_KEY);

        if (!saved) return emptyState();

        return {
            ...emptyState(),
            ...JSON.parse(saved)
        };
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
        console.error("Erro ao salvar:", error);
        alert("Não foi possível salvar os dados neste dispositivo.");
    }
}

function loadConfig() {
    try {
        return {
            serverUrl: DEFAULT_SERVER,
            ...(JSON.parse(localStorage.getItem(CONFIG_KEY)) || {})
        };
    } catch (error) {
        return { serverUrl: DEFAULT_SERVER };
    }
}

function getServerUrl() {
    return (config.serverUrl || DEFAULT_SERVER).replace(/\/+$/, "");
}

function persistConfig() {
    try {
        localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    } catch (error) {
        console.error("Erro ao salvar configuração:", error);
    }
}

/* ==========================================
   ELEMENTOS E SEGURANÇA
========================================== */

function getElement(id) {
    return document.getElementById(id);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function setConnection(status, message) {
    const indicator = getElement("connection-indicator");
    const text = getElement("connection-text");

    if (indicator) indicator.dataset.status = status;
    if (text) text.textContent = message;
}

/* ==========================================
   NAVEGAÇÃO
========================================== */

function navigateTo(pageId) {
    const target = getElement(pageId);

    if (!target || !target.classList.contains("page")) {
        console.warn("Página não encontrada:", pageId);
        return;
    }

    document.querySelectorAll(".page").forEach(page => {
        page.classList.toggle("active", page.id === pageId);
    });

    document.querySelectorAll("[data-page]").forEach(button => {
        const active = button.dataset.page === pageId;

        button.classList.toggle("active", active);
        button.setAttribute("aria-current", active ? "page" : "false");
    });

    if (MODULES[pageId]) {
        renderModule(pageId);
    }

    if (pageId === "cerebro") {
        checkServer();
    }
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
   CADASTROS E GESTÃO
========================================== */

function renderModule(pageId) {
    const module = MODULES[pageId];

    if (!module) return;

    const container = getElement(module.container);

    if (!container) return;

    const fieldsHTML = module.fields.map(field => `
        <label>
            ${escapeHTML(field.label)}
            <input
                name="${escapeHTML(field.name)}"
                type="${escapeHTML(field.type)}"
                ${field.type === "number" ? 'min="0" step="0.01"' : ""}
                required>
        </label>
    `).join("");

    const records = state[module.key] || [];

    const recordsHTML = records.length
        ? records.map(record => `
            <article class="dashboard-card">
                <h3>${escapeHTML(module.title)}</h3>

                ${module.fields.map(field => `
                    <p>
                        <strong>${escapeHTML(field.label)}:</strong>
                        ${escapeHTML(record[field.name] || "-")}
                    </p>
                `).join("")}

                <button
                    type="button"
                    data-delete="${escapeHTML(module.key)}"
                    data-id="${escapeHTML(record.id)}">
                    Excluir registro
                </button>
            </article>
        `).join("")
        : "<p>Nenhum registro cadastrado.</p>";

    container.innerHTML = `
        <form data-module="${escapeHTML(pageId)}" class="module-form">
            <h3>Novo cadastro</h3>
            ${fieldsHTML}
            <button type="submit">Salvar cadastro</button>
        </form>

        <h3>Registros cadastrados (${records.length})</h3>

        <div class="module-records">
            ${recordsHTML}
        </div>
    `;
}

function initializeManagement() {
    document.addEventListener("submit", event => {
        const form = event.target.closest("[data-module]");

        if (!form) return;

        event.preventDefault();

        const pageId = form.dataset.module;
        const module = MODULES[pageId];

        if (!module) return;

        const formData = new FormData(form);

        const record = {
            id: Date.now().toString() + Math.random().toString(16).slice(2),
            criadoEm: new Date().toISOString()
        };

        module.fields.forEach(field => {
            record[field.name] = String(
                formData.get(field.name) || ""
            ).trim();
        });

        state[module.key].push(record);

        saveState();
        renderModule(pageId);

        alert("Cadastro salvo com sucesso!");
    });

    document.addEventListener("click", event => {
        const button = event.target.closest("[data-delete]");

        if (!button) return;

        const key = button.dataset.delete;
        const id = button.dataset.id;

        if (!Object.prototype.hasOwnProperty.call(emptyState(), key)) {
            return;
        }

        if (!confirm("Deseja realmente excluir este registro?")) {
            return;
        }

        state[key] = state[key].filter(item => item.id !== id);

        saveState();

        const pageId = Object.keys(MODULES).find(
            page => MODULES[page].key === key
        );

        if (pageId) renderModule(pageId);
    });
}

/* ==========================================
   CONEXÃO COM RENDER / GEMINI
========================================== */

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
            throw new Error(`Servidor respondeu ${response.status}.`);
        }

        const data = await response.json();

        if (!data.ok || data.provider !== "gemini") {
            throw new Error("O servidor não confirmou o Gemini.");
        }

        if (data.configured !== true) {
            throw new Error("A configuração do Gemini não foi confirmada.");
        }

        setConnection("online", "Gemini conectado");

        if (aiStatus) {
            aiStatus.textContent =
                `Augusto conectado ao Gemini (${data.model || "modelo ativo"}).`;
        }

        return true;

    } catch (error) {
        console.error("Falha na conexão:", error);

        setConnection("offline", "Servidor desconectado");

        if (aiStatus) {
            aiStatus.textContent = error.message;
        }

        return false;
    }
}

/* ==========================================
   CONVERSA COM AUGUSTO
========================================== */

function addChatMessage(sender, message) {
    const container = getElement("chat-messages");

    if (!container) {
        console.warn("Elemento chat-messages não encontrado.");
        return;
    }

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
        atendimentos: state.atendimentos.length,
        clientes: state.contatos.length,
        veiculos: state.veiculos.length,
        orcamentos: state.orcamentos.length,
        os: state.os.length,
        caixa: state.caixa.length
    };
}

async function sendMessage(message) {
    const cleanMessage = String(message || "").trim();

    if (!cleanMessage) return;

    const button = getElement("send-message");
    const input = getElement("chat-input");
    const status = getElement("ai-status");

    addChatMessage("user", cleanMessage);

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

        lastAssistantReply = String(data.reply);

        addChatMessage("assistant", lastAssistantReply);

        const speakButton = getElement("speak-response");
        if (speakButton) speakButton.disabled = false;

        if (status) {
            status.textContent =
                `Resposta recebida do Gemini (${data.model || "modelo ativo"}).`;
        }

        setConnection("online", "Gemini conectado");

        // A resposta NÃO é falada automaticamente.

    } catch (error) {
        console.error("Erro na conversa:", error);

        let errorMessage = error.message;

        if (error.name === "AbortError") {
            errorMessage = "Tempo de resposta excedido. Tente novamente.";
        }

        addChatMessage(
            "assistant",
            "Não consegui concluir sua solicitação: " + errorMessage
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

function initializeChat() {
    const form = getElement("chat-form");
    const input = getElement("chat-input");

    if (!form || !input) {
        console.warn("Formulário ou campo do chat não encontrado.");
        return;
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const message = input.value.trim();

        if (!message) return;

        input.value = "";

        await sendMessage(message);
    });
}

/* ==========================================
   MICROFONE — FALA PARA TEXTO
========================================== */

function setVoiceStatus(message) {
    const status = getElement("voice-status");

    if (status) {
        status.textContent = message;
    }
}

function initializeVoiceRecognition() {
    const micButton = getElement("mic-button");

    if (!micButton) {
        console.warn("Botão mic-button não encontrado.");
        return;
    }

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        micButton.disabled = true;
        setVoiceStatus("Reconhecimento de voz não disponível neste navegador.");
        return;
    }

    recognition = new SpeechRecognition();

    recognition.lang = "pt-BR";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    micButton.addEventListener("click", () => {
        if (isListening) {
            recognition.stop();
            return;
        }

        try {
            recognition.start();
        } catch (error) {
            console.error("Erro ao iniciar microfone:", error);
            setVoiceStatus("Não foi possível iniciar o microfone. Tente novamente.");
        }
    });

    recognition.onstart = () => {
        isListening = true;
        micButton.textContent = "🔴 OUVINDO...";
        setVoiceStatus("Augusto está ouvindo. Pode falar.");
    };

    recognition.onresult = event => {
        const transcript = event.results[0][0].transcript.trim();
        const input = getElement("chat-input");

        if (input) {
            input.value = transcript;
            input.focus();
        }

        setVoiceStatus("Texto reconhecido. Revise e clique em ENVIAR MENSAGEM.");

        // Importante: não envia automaticamente ao Gemini.
    };

    recognition.onerror = event => {
        console.error("Erro de reconhecimento:", event.error);

        const messages = {
            "not-allowed": "Permita o acesso ao microfone nas configurações do navegador.",
            "no-speech": "Nenhuma fala foi detectada. Tente novamente.",
            "network": "Falha de rede no reconhecimento de voz.",
            "audio-capture": "Microfone não encontrado ou indisponível.",
            "aborted": "Reconhecimento de voz interrompido."
        };

        setVoiceStatus(
            messages[event.error] || "Ocorreu um erro no reconhecimento de voz."
        );
    };

    recognition.onend = () => {
        isListening = false;
        micButton.textContent = "🎤 FALAR COM AUGUSTO";
    };
}

/* ==========================================
   LEITURA — TEXTO PARA VOZ
========================================== */

function speakResponse(message) {
    const text = String(message || "").trim();

    if (!text) {
        setVoiceStatus("Ainda não existe resposta para ouvir.");
        return;
    }

    if (!("speechSynthesis" in window)) {
        setVoiceStatus("Este navegador não oferece leitura em voz alta.");
        return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = "pt-BR";
    utterance.rate = 1;
    utterance.pitch = 0.95;
    utterance.volume = 1;

    const voices = window.speechSynthesis.getVoices();

    const portugueseVoice = voices.find(voice =>
        voice.lang.toLowerCase() === "pt-br"
    );

    if (portugueseVoice) {
        utterance.voice = portugueseVoice;
    }

    utterance.onstart = () => {
        setVoiceStatus("Augusto está falando...");
    };

    utterance.onend = () => {
        setVoiceStatus("Leitura concluída.");
    };

    utterance.onerror = event => {
        console.error("Erro na leitura:", event.error);
        setVoiceStatus("Não foi possível reproduzir a resposta.");
    };

    window.speechSynthesis.speak(utterance);
}

function initializeSpeechOutput() {
    const speakButton = getElement("speak-response");

    if (!speakButton) {
        console.warn("Botão speak-response não encontrado.");
        return;
    }

    speakButton.disabled = true;

    speakButton.addEventListener("click", () => {
        if (!lastAssistantReply) {
            setVoiceStatus("Augusto ainda não respondeu.");
            return;
        }

        speakResponse(lastAssistantReply);
    });
}

/* ==========================================
   CONFIGURAÇÕES DO SERVIDOR
========================================== */

function showSettingsStatus(message) {
    const element = getElement("settings-status");

    if (element) {
        element.textContent = message;
    }
}

function saveServerSettings() {
    const input = getElement("server-url");

    if (!input) return;

    const value = input.value.trim().replace(/\/+$/, "");

    if (!/^https?:\/\/.+/i.test(value)) {
        showSettingsStatus("Informe um endereço válido do servidor.");
        return;
    }

    config.serverUrl = value;
    persistConfig();

    showSettingsStatus("Endereço do servidor salvo com sucesso.");

    checkServer();
}

function initializeSettings() {
    const input = getElement("server-url");
    const button = getElement("save-server");

    if (input) {
        input.value = getServerUrl();
    }

    if (button) {
        button.addEventListener("click", saveServerSettings);
    }
}

/* ==========================================
   INICIALIZAÇÃO GERAL
========================================== */

function initializeAugusto() {
    console.log("Iniciando Augusto — NEUMANN AI...");

    initializeNavigation();
    initializeChat();
    initializeVoiceRecognition();
    initializeSpeechOutput();
    initializeSettings();
    initializeManagement();

    updateDashboard();
    checkServer();

    console.log("Augusto iniciado.");
}

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeAugusto,
        { once: true }
    );
} else {
    initializeAugusto();
}
