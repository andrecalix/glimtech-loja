const STORAGE_KEY = "glimtech_os_rascunho_v3";

const state = {
  config: {
    whatsapp_destino: "5531999999999",
    margem_padrao_pct: 0
  },
  materiais: [],
  categoriaAtiva: "Todos",
  busca: "",
  carrinho: [] // { id, nome, unidade, preco_estimado, custo_min, custo_max, qtd, obs }
};

const el = {
  osNumero: document.getElementById("osNumero"),
  osServico: document.getElementById("osServico"),
  osCliente: document.getElementById("osCliente"),
  osSolicitante: document.getElementById("osSolicitante"),
  buscaMaterial: document.getElementById("buscaMaterial"),
  categoriasDinamicas: document.getElementById("categoriasDinamicas"),
  listaMateriais: document.getElementById("listaMateriais"),
  itensOS: document.getElementById("itensOS"),
  subtotalMateriais: document.getElementById("subtotalMateriais"),
  custoExtra: document.getElementById("custoExtra"),
  margemPct: document.getElementById("margemPct"),
  valorMargem: document.getElementById("valorMargem"),
  totalEstimado: document.getElementById("totalEstimado"),
  modoResumo: document.getElementById("modoResumo"),
  statusAprovacao: document.getElementById("statusAprovacao"),
  statusBadge: document.getElementById("statusBadge"),
  confirmaPrev: document.getElementById("confirmaPrev"),
  btnWpp: document.getElementById("btnWpp"),
  btnCopiar: document.getElementById("btnCopiar"),
  btnLimpar: document.getElementById("btnLimpar"),
  btnGerarOS: document.getElementById("btnGerarOS")
};

function formatarBRL(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function formatarQtd(qtd, unidade) {
  const num = Number(qtd || 0);
  const ehDecimal = String(unidade || "").toLowerCase() === "kg" || !Number.isInteger(num);
  return num.toLocaleString("pt-BR", {
    minimumFractionDigits: ehDecimal ? 2 : 0,
    maximumFractionDigits: 3
  });
}

function passoPadrao(unidade) {
  return String(unidade || "").toLowerCase() === "kg" ? "0.01" : "1";
}

function valorInicialQtd(unidade) {
  return String(unidade || "").toLowerCase() === "kg" ? "0.50" : "1";
}

function gerarNumeroOS() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const seq =
    String(agora.getHours()).padStart(2, "0") +
    String(agora.getMinutes()).padStart(2, "0");
  el.osNumero.value = `OS-${ano}-${seq}`;
  salvarEstado();
  atualizarBotaoEnvio();
}

function salvarEstado() {
  const payload = {
    osNumero: el.osNumero.value,
    osServico: el.osServico.value,
    osCliente: el.osCliente.value,
    osSolicitante: el.osSolicitante.value,
    custoExtra: Number(el.custoExtra.value || 0),
    margemPct: Number(el.margemPct?.value || 0),
    modoResumo: el.modoResumo?.value || "completo",
    statusAprovacao: el.statusAprovacao.value,
    confirmaPrev: el.confirmaPrev.checked,
    carrinho: state.carrinho
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function restaurarEstado() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    el.osNumero.value = saved.osNumero || "";
    el.osServico.value = saved.osServico || "Instalação";
    el.osCliente.value = saved.osCliente || "";
    el.osSolicitante.value = saved.osSolicitante || "Técnico em Campo";
    el.custoExtra.value = saved.custoExtra ?? 0;
    if (el.margemPct) el.margemPct.value = saved.margemPct ?? 0;
    if (el.modoResumo) el.modoResumo.value = saved.modoResumo || "completo";
    el.statusAprovacao.value = saved.statusAprovacao || "Aguardando aprovação de custo";
    el.confirmaPrev.checked = Boolean(saved.confirmaPrev);
    state.carrinho = Array.isArray(saved.carrinho) ? saved.carrinho : [];
    return true;
  } catch (_) {
    return false;
  }
}

function bindChipsCategoria() {
  document.querySelectorAll("[data-cat]").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.cat === state.categoriaAtiva);
    chip.onclick = () => {
      state.categoriaAtiva = chip.dataset.cat;
      bindChipsCategoria();
      renderCatalogo();
    };
  });
}

function renderCategorias() {
  const cats = [...new Set(state.materiais.map((m) => m.categoria).filter(Boolean))];
  if (el.categoriasDinamicas) {
    el.categoriasDinamicas.innerHTML = cats
      .map((cat) => `<button type="button" class="chip" data-cat="${cat}">${cat}</button>`)
      .join("");
  }
  bindChipsCategoria();
}

function renderFaixaCusto(m) {
  const temMin = typeof m.custo_min === "number";
  const temMax = typeof m.custo_max === "number";
  if (!temMin && !temMax) return "";
  const minTxt = temMin ? formatarBRL(m.custo_min) : "—";
  const maxTxt = temMax ? formatarBRL(m.custo_max) : "—";
  return `<div style="font-size:0.74rem; color:var(--muted);">Faixa: ${minTxt} – ${maxTxt}</div>`;
}

function renderCatalogo() {
  const termo = state.busca.trim().toLowerCase();
  const filtrados = state.materiais.filter((m) => {
    const porCat = state.categoriaAtiva === "Todos" || m.categoria === state.categoriaAtiva;
    const porBusca =
      !termo ||
      `${m.nome} ${m.categoria} ${m.id} ${m.obs || ""}`.toLowerCase().includes(termo);
    return porCat && porBusca;
  });

  if (!filtrados.length) {
    el.listaMateriais.innerHTML = `<p style="color:var(--muted); font-size:0.86rem;">Nenhum material encontrado.</p>`;
    return;
  }

  el.listaMateriais.innerHTML = filtrados
    .map((m) => {
      const step = passoPadrao(m.unidade);
      const valInit = valorInicialQtd(m.unidade);
      return `
      <article class="mat-card">
        <span class="tag">${m.categoria} • ${m.id}</span>
        <div class="mat-title">${m.nome}</div>
        <div class="mat-price">${formatarBRL(m.preco_estimado)} / ${m.unidade}</div>
        ${renderFaixaCusto(m)}
        ${m.obs ? `<div style="font-size:0.75rem; color:var(--muted);">${m.obs}</div>` : ""}
        <div class="mat-actions">
          <input type="number" id="qtd-${m.id}" min="0.01" step="${step}" value="${valInit}" aria-label="Quantidade" />
          <button type="button" class="btn btn-add" data-add="${m.id}">+ Vincular</button>
        </div>
      </article>
    `;
    })
    .join("");

  el.listaMateriais.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.add;
      const mat = state.materiais.find((item) => item.id === id);
      const qtdInput = document.getElementById(`qtd-${id}`);
      const qtd = Math.max(0.01, Number(qtdInput?.value || 0));
      if (!mat || Number.isNaN(qtd)) return;

      const existente = state.carrinho.find((c) => c.id === id);
      if (existente) {
        existente.qtd = Number((existente.qtd + qtd).toFixed(3));
      } else {
        state.carrinho.push({
          id: mat.id,
          nome: mat.nome,
          unidade: mat.unidade,
          preco_estimado: Number(mat.preco_estimado || 0),
          custo_min: mat.custo_min ?? null,
          custo_max: mat.custo_max ?? null,
          qtd: Number(qtd.toFixed(3)),
          obs: ""
        });
      }
      renderCarrinho();
    });
  });
}

function calcularTotais() {
  const subtotal = state.carrinho.reduce((acc, item) => acc + item.preco_estimado * item.qtd, 0);
  const extra = Math.max(0, Number(el.custoExtra.value || 0));
  const margemPct = Math.max(0, Number(el.margemPct?.value || 0));
  const baseComExtra = subtotal + extra;
  const margemValor = baseComExtra * (margemPct / 100);
  const total = baseComExtra + margemValor;

  el.subtotalMateriais.textContent = formatarBRL(subtotal);
  if (el.valorMargem) el.valorMargem.textContent = formatarBRL(margemValor);
  el.totalEstimado.textContent = formatarBRL(total);

  return { subtotal, extra, margemPct, margemValor, total };
}

function atualizarBotaoEnvio() {
  const temOS = el.osNumero.value.trim().length > 0;
  const temCliente = el.osCliente.value.trim().length > 0;
  const temItens = state.carrinho.length > 0;
  const confirmado = el.confirmaPrev.checked;

  el.statusBadge.textContent = el.statusAprovacao.value;
  el.btnWpp.disabled = !(temOS && temCliente && temItens && confirmado);
}

function renderCarrinho() {
  if (!state.carrinho.length) {
    el.itensOS.innerHTML = `<p style="color:var(--muted); font-size:0.86rem; margin:0;">Nenhum material vinculado a esta OS ainda.</p>`;
  } else {
    el.itensOS.innerHTML = state.carrinho
      .map(
        (item, idx) => `
        <div class="os-item">
          <div class="os-item-top">
            <div>
              <strong>${formatarQtd(item.qtd, item.unidade)} ${item.unidade}</strong> × ${item.nome}
              <div style="color:var(--primary); font-size:0.8rem;">
                Subtotal: ${formatarBRL(item.preco_estimado * item.qtd)}
              </div>
            </div>
            <button type="button" class="remove-btn" data-rem="${idx}">Remover</button>
          </div>
          <div class="os-item-sub">
            <input type="text" data-obs="${idx}" value="${item.obs || ""}" placeholder="Obs. técnica (ex: tensão, marca, trecho)..." />
          </div>
        </div>
      `
      )
      .join("");

    el.itensOS.querySelectorAll("[data-rem]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.carrinho.splice(Number(btn.dataset.rem), 1);
        renderCarrinho();
      });
    });

    el.itensOS.querySelectorAll("[data-obs]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const idx = Number(inp.dataset.obs);
        if (state.carrinho[idx]) {
          state.carrinho[idx].obs = inp.value;
          salvarEstado();
        }
      });
    });
  }

  calcularTotais();
  atualizarBotaoEnvio();
  salvarEstado();
}

function montarTextoResumo() {
  const modo = el.modoResumo?.value || "completo";
  const { subtotal, extra, margemPct, margemValor, total } = calcularTotais();

  const linhasItens = state.carrinho
    .map((item, i) => {
      const obsTxt = item.obs ? ` | Obs: ${item.obs}` : "";
      const qtdFmt = formatarQtd(item.qtd, item.unidade);
      if (modo === "lista_only") {
        return `${i + 1}. [${item.id}] ${item.nome} — ${qtdFmt} ${item.unidade}${obsTxt}`;
      }
      return `${i + 1}. [${item.id}] ${item.nome} — ${qtdFmt} ${item.unidade} (${formatarBRL(item.preco_estimado * item.qtd)})${obsTxt}`;
    })
    .join("\n");

  const cabecalho = [
    `*GLIMTECH — REQUISIÇÃO DE MATERIAL SOB DEMANDA*`,
    `*OS:* ${el.osNumero.value.trim()}`,
    `*Cliente/Obra:* ${el.osCliente.value.trim()}`,
    `*Atendimento:* ${el.osServico.value}`,
    `*Solicitante:* ${el.osSolicitante.value}`,
    `*Status Custo:* ${el.statusAprovacao.value}`,
    ``,
    `*MATERIAIS VINCULADOS:*`,
    linhasItens
  ];

  if (modo === "lista_only") {
    return cabecalho.join("\n");
  }

  const linhasFinanceiro = [];
  if (modo === "completo") {
    linhasFinanceiro.push(`*Subtotal Materiais (base):* ${formatarBRL(subtotal)}`);
    linhasFinanceiro.push(`*Frete / Contingência:* ${formatarBRL(extra)}`);
    if (margemPct > 0) {
      linhasFinanceiro.push(`*Margem / BDI (${margemPct}%):* ${formatarBRL(margemValor)}`);
    }
  }
  linhasFinanceiro.push(`*PRÉVIA TOTAL ESTIMADA:* ${formatarBRL(total)}`);

  return [...cabecalho, ``, ...linhasFinanceiro].join("\n");
}

el.buscaMaterial.addEventListener("input", () => {
  state.busca = el.buscaMaterial.value;
  renderCatalogo();
});

[
  el.osNumero,
  el.osServico,
  el.osCliente,
  el.osSolicitante,
  el.custoExtra,
  el.margemPct,
  el.modoResumo,
  el.statusAprovacao,
  el.confirmaPrev
]
  .filter(Boolean)
  .forEach((campo) => {
    const handler = () => {
      calcularTotais();
      atualizarBotaoEnvio();
      salvarEstado();
    };
    campo.addEventListener("input", handler);
    campo.addEventListener("change", handler);
  });

el.btnGerarOS.addEventListener("click", gerarNumeroOS);

el.btnWpp.addEventListener("click", () => {
  const texto = encodeURIComponent(montarTextoResumo());
  const fone = state.config.whatsapp_destino || "5531999999999";
  window.open(`https://wa.me/${fone}?text=${texto}`, "_blank", "noopener");
});

el.btnCopiar.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(montarTextoResumo());
    el.btnCopiar.textContent = "Copiado!";
    setTimeout(() => (el.btnCopiar.textContent = "Copiar Resumo"), 1800);
  } catch (_) {
    alert("Não foi possível copiar automaticamente.");
  }
});

el.btnLimpar.addEventListener("click", () => {
  state.carrinho = [];
  el.osNumero.value = "";
  el.osCliente.value = "";
  el.osSolicitante.value = "Técnico em Campo";
  el.custoExtra.value = 0;
  if (el.margemPct) el.margemPct.value = state.config.margem_padrao_pct ?? 0;
  if (el.modoResumo) el.modoResumo.value = "completo";
  el.confirmaPrev.checked = false;
  el.statusAprovacao.value = "Aguardando aprovação de custo";
  localStorage.removeItem(STORAGE_KEY);
  renderCarrinho();
});

document.getElementById("btnAddAvulso")?.addEventListener("click", () => {
  const nome = document.getElementById("avulsoNome").value.trim();
  const unidade = document.getElementById("avulsoUnidade").value.trim() || "un";
  const qtd = Math.max(0.01, Number(document.getElementById("avulsoQtd").value || 0));
  const preco = Math.max(0, Number(document.getElementById("avulsoPreco").value || 0));

  if (!nome || Number.isNaN(qtd)) {
    alert("Informe a descrição e uma quantidade válida para o material avulso.");
    return;
  }

  state.carrinho.push({
    id: `AVU-${String(state.carrinho.length + 1).padStart(2, "0")}`,
    nome,
    unidade,
    preco_estimado: preco,
    custo_min: null,
    custo_max: null,
    qtd: Number(qtd.toFixed(3)),
    obs: "Item avulso sob demanda"
  });

  document.getElementById("avulsoNome").value = "";
  document.getElementById("avulsoQtd").value = 1;
  document.getElementById("avulsoPreco").value = 0;
  renderCarrinho();
});

const tinhaRascunho = restaurarEstado();
fetch("./materiais.json")
  .then((r) => r.json())
  .then((json) => {
    if (json.config) state.config = { ...state.config, ...json.config };
    if (!tinhaRascunho && el.margemPct && typeof state.config.margem_padrao_pct === "number") {
      el.margemPct.value = state.config.margem_padrao_pct;
    }
    state.materiais = Array.isArray(json.materiais) ? json.materiais : [];
    renderCategorias();
    renderCatalogo();
    renderCarrinho();
  })
  .catch(() => {
    el.listaMateriais.innerHTML = `<p style="color:#fca5a5;">Erro ao carregar materiais.json.</p>`;
  });
