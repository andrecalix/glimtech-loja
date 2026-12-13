const STORAGE_KEY = "glimtech_os_rascunho_v1";

const state = {
  config: {
    whatsapp_destino: "5531999999999"
  },
  materiais: [],
  categoriaAtiva: "Todos",
  busca: "",
  carrinho: [] // { id, nome, unidade, preco_estimado, qtd, obs }
};

const el = {
  osNumero: document.getElementById("osNumero"),
  osServico: document.getElementById("osServico"),
  osCliente: document.getElementById("osCliente"),
  osSolicitante: document.getElementById("osSolicitante"),
  buscaMaterial: document.getElementById("buscaMaterial"),
  listaMateriais: document.getElementById("listaMateriais"),
  itensOS: document.getElementById("itensOS"),
  subtotalMateriais: document.getElementById("subtotalMateriais"),
  custoExtra: document.getElementById("custoExtra"),
  totalEstimado: document.getElementById("totalEstimado"),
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

function gerarNumeroOS() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const seq = String(agora.getHours()).padStart(2, "0") + String(agora.getMinutes()).padStart(2, "0");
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
    statusAprovacao: el.statusAprovacao.value,
    confirmaPrev: el.confirmaPrev.checked,
    carrinho: state.carrinho
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function restaurarEstado() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    el.osNumero.value = saved.osNumero || "";
    el.osServico.value = saved.osServico || "Instalação";
    el.osCliente.value = saved.osCliente || "";
    el.osSolicitante.value = saved.osSolicitante || "Cliente";
    el.custoExtra.value = saved.custoExtra ?? 0;
    el.statusAprovacao.value = saved.statusAprovacao || "Aguardando aprovação de custo";
    el.confirmaPrev.checked = Boolean(saved.confirmaPrev);
    state.carrinho = Array.isArray(saved.carrinho) ? saved.carrinho : [];
  } catch (_) {
    // Ignora estado corrompido
  }
}

function renderCatalogo() {
  const termo = state.busca.trim().toLowerCase();
  const filtrados = state.materiais.filter((m) => {
    const porCat = state.categoriaAtiva === "Todos" || m.categoria === state.categoriaAtiva;
    const porBusca = !termo || `${m.nome} ${m.categoria} ${m.id}`.toLowerCase().includes(termo);
    return porCat && porBusca;
  });

  if (!filtrados.length) {
    el.listaMateriais.innerHTML = `<p style="color:var(--muted); font-size:0.86rem;">Nenhum material encontrado.</p>`;
    return;
  }

  el.listaMateriais.innerHTML = filtrados
    .map(
      (m) => `
      <article class="mat-card">
        <span class="tag">${m.categoria} • ${m.id}</span>
        <div class="mat-title">${m.nome}</div>
        <div class="mat-price">${formatarBRL(m.preco_estimado)} / ${m.unidade}</div>
        <div class="mat-actions">
          <input type="number" id="qtd-${m.id}" min="1" step="1" value="1" aria-label="Quantidade" />
          <button type="button" class="btn btn-add" data-add="${m.id}">+ Vincular</button>
        </div>
      </article>
    `
    )
    .join("");

  el.listaMateriais.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.add;
      const mat = state.materiais.find((item) => item.id === id);
      const qtdInput = document.getElementById(`qtd-${id}`);
      const qtd = Math.max(1, Number(qtdInput?.value || 1));
      if (!mat) return;

      const existente = state.carrinho.find((c) => c.id === id);
      if (existente) {
        existente.qtd += qtd;
      } else {
        state.carrinho.push({
          id: mat.id,
          nome: mat.nome,
          unidade: mat.unidade,
          preco_estimado: Number(mat.preco_estimado || 0),
          qtd,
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
  const total = subtotal + extra;

  el.subtotalMateriais.textContent = formatarBRL(subtotal);
  el.totalEstimado.textContent = formatarBRL(total);
  return { subtotal, extra, total };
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
              <strong>${item.qtd} ${item.unidade}</strong> × ${item.nome}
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
  const { subtotal, extra, total } = calcularTotais();
  const linhasItens = state.carrinho
    .map((item, i) => {
      const obsTxt = item.obs ? ` | Obs: ${item.obs}` : "";
      return `${i + 1}. [${item.id}] ${item.nome} — ${item.qtd} ${item.unidade} (${formatarBRL(item.preco_estimado * item.qtd)})${obsTxt}`;
    })
    .join("\n");

  return [
    `*GLIMTECH — REQUISIÇÃO DE MATERIAL SOB DEMANDA*`,
    `*OS:* ${el.osNumero.value.trim()}`,
    `*Cliente/Obra:* ${el.osCliente.value.trim()}`,
    `*Atendimento:* ${el.osServico.value}`,
    `*Solicitante:* ${el.osSolicitante.value}`,
    `*Status Custo:* ${el.statusAprovacao.value}`,
    ``,
    `*MATERIAIS VINCULADOS:*`,
    linhasItens,
    ``,
    `*Subtotal Materiais:* ${formatarBRL(subtotal)}`,
    `*Frete / Contingência:* ${formatarBRL(extra)}`,
    `*PRÉVIA TOTAL ESTIMADA:* ${formatarBRL(total)}`
  ].join("\n");
}

// Eventos gerais
document.querySelectorAll("[data-cat]").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll("[data-cat]").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    state.categoriaAtiva = chip.dataset.cat;
    renderCatalogo();
  });
});

el.buscaMaterial.addEventListener("input", () => {
  state.busca = el.buscaMaterial.value;
  renderCatalogo();
});

[el.osNumero, el.osServico, el.osCliente, el.osSolicitante, el.custoExtra, el.statusAprovacao, el.confirmaPrev].forEach(
  (campo) => {
    campo.addEventListener("input", () => {
      calcularTotais();
      atualizarBotaoEnvio();
      salvarEstado();
    });
    campo.addEventListener("change", () => {
      calcularTotais();
      atualizarBotaoEnvio();
      salvarEstado();
    });
  }
);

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
  el.custoExtra.value = 0;
  el.confirmaPrev.checked = false;
  el.statusAprovacao.value = "Aguardando aprovação de custo";
  localStorage.removeItem(STORAGE_KEY);
  renderCarrinho();
});

// Inicialização
restaurarEstado();
fetch("./materiais.json")
  .then((r) => r.json())
  .then((json) => {
    if (json.config) state.config = { ...state.config, ...json.config };
    state.materiais = Array.isArray(json.materiais) ? json.materiais : [];
    renderCatalogo();
    renderCarrinho();
  })
  .catch(() => {
    el.listaMateriais.innerHTML = `<p style="color:#fca5a5;">Erro ao carregar materiais.json.</p>`;
  });
