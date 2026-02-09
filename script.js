// ============================================================
// CONSTANTS & CONFIGURATION
// ============================================================

const MARKETPLACE_CONFIG = {
    shopee: {
        name: 'Shopee',
        tiers: [
            { max: 79.99, comissao: 20, fixa: 4 },
            { max: 99.99, comissao: 14, fixa: 16 },
            { max: 199.99, comissao: 14, fixa: 20 },
            { max: 499.99, comissao: 14, fixa: 26 },
            { max: Infinity, comissao: 14, fixa: 28 }
        ],
        campanha: 2.5,
        cpfExtra: 3
    },
    ml: {
        name: 'Mercado Livre',
        classico: { comissao: 12 },
        premium: { comissao: 17 },
        freteMinimo: 79,
        freteAbaixo: 6
    },
    amazon: {
        name: 'Amazon',
        comissao: 15,
        fixa: 2
    },
    tiktok: {
        name: 'TikTok Shop',
        comissao: 6,
        fixa: 1
    },
    kwai: {
        name: 'Kwai Shop',
        comissao: 14,
        getFixa: (pv) => (pv < 8) ? (pv * 0.5) : 4
    }
};

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
let currentValToCopy = 0;
let calculationHistory = [];

// ============================================================
// INITIALIZATION
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
    loadFromLocalStorage();
    loadHistory();
    attachInputListeners();
});

function attachInputListeners() {
    document.querySelectorAll('input[type="number"]').forEach(input => {
        input.addEventListener('input', () => {
            input.classList.remove('error');
            saveToLocalStorage();
        });
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') calculate();
        });
    });
}

// ============================================================
// VALIDATION
// ============================================================

function validateInputs() {
    const custo = parseFloat(document.getElementById('custo').value) || 0;
    const imposto = parseFloat(document.getElementById('imposto').value) || 0;
    const lucro = parseFloat(document.getElementById('lucro').value) || 0;
    const gordura = parseFloat(document.getElementById('gordura').value) || 0;
    
    if (custo <= 0) {
        showError('Digite o custo do produto!', 'custo');
        return false;
    }
    
    if (imposto < 0 || imposto > 100) {
        showError('Imposto deve estar entre 0% e 100%', 'imposto');
        return false;
    }
    
    if (lucro < 0 || lucro > 100) {
        showError('Margem de lucro deve estar entre 0% e 100%', 'lucro');
        return false;
    }
    
    if (gordura < 0 || gordura > 100) {
        showError('Margem de segurança deve estar entre 0% e 100%', 'gordura');
        return false;
    }
    
    return true;
}

function showError(message, inputId) {
    showToast(message, 'error');
    const input = document.getElementById(inputId);
    if (input) {
        input.classList.add('error');
        input.focus();
    }
    
    const alert = document.getElementById('mkt-alert');
    alert.classList.add('alert-error');
    alert.innerText = '❌ ' + message;
    setTimeout(() => {
        alert.classList.remove('alert-error');
        checkSimul();
    }, 3000);
}

// ============================================================
// MARKETPLACE LOGIC
// ============================================================

function selectMarket(mkt) {
    document.getElementById('mkt_id').value = mkt;
    
    document.querySelectorAll('.market-option').forEach(el => {
        el.classList.toggle('active', el.dataset.mkt === mkt);
    });
    
    document.querySelectorAll('.mkt-config').forEach(sec => {
        sec.style.display = 'none';
    });
    
    const section = document.getElementById('section-' + mkt);
    if (section) section.style.display = 'block';
    
    checkSimul();
    saveToLocalStorage();
}

function getTaxas(precoVenda) {
    const mkt = document.getElementById('mkt_id').value;
    let comissao = 0;
    let fixa = 0;
    
    switch(mkt) {
        case 'shopee':
            const config = MARKETPLACE_CONFIG.shopee;
            const tier = config.tiers.find(t => precoVenda <= t.max);
            comissao = tier.comissao;
            fixa = tier.fixa;
            
            if (document.getElementById('shopee_camp').value === 'sim') {
                comissao += config.campanha;
            }
            if (document.getElementById('shopee_doc').value === 'cpf') {
                fixa += config.cpfExtra;
            }
            break;
            
        case 'ml':
            const tipo = document.getElementById('ml_tipo').value;
            comissao = (tipo === 'premium') ? 
                MARKETPLACE_CONFIG.ml.premium.comissao : 
                MARKETPLACE_CONFIG.ml.classico.comissao;
            
            if (precoVenda < MARKETPLACE_CONFIG.ml.freteMinimo) {
                fixa = MARKETPLACE_CONFIG.ml.freteAbaixo;
            } else {
                fixa = parseFloat(document.getElementById('ml_frete_valor').value) || 0;
            }
            break;
            
        case 'amazon':
            comissao = MARKETPLACE_CONFIG.amazon.comissao;
            fixa = MARKETPLACE_CONFIG.amazon.fixa;
            break;
            
        case 'tiktok':
            comissao = MARKETPLACE_CONFIG.tiktok.comissao;
            fixa = MARKETPLACE_CONFIG.tiktok.fixa;
            break;
            
        case 'kwai':
            comissao = MARKETPLACE_CONFIG.kwai.comissao;
            fixa = MARKETPLACE_CONFIG.kwai.getFixa(precoVenda);
            break;
    }
    
    return { comissao, fixa };
}

// ============================================================
// CALCULATION ENGINE
// ============================================================

function calculate() {
    if (!validateInputs()) return;
    
    const mkt = document.getElementById('mkt_id').value;
    const custo = parseFloat(document.getElementById('custo').value) || 0;
    const fixos = parseFloat(document.getElementById('fixos').value) || 0;
    const impostoPct = parseFloat(document.getElementById('imposto').value) || 0;
    const lucroAlvoPct = parseFloat(document.getElementById('lucro').value) || 0;
    const gorduraPct = parseFloat(document.getElementById('gordura').value) || 0;
    const precoSimulado = parseFloat(document.getElementById('simular_preco').value) || 0;
    
    // Calculate minimum viable price (preço piso)
    let precoPiso = calculatePrecoPiso(custo, fixos, impostoPct, lucroAlvoPct);
    
    if (!precoPiso || precoPiso <= 0) {
        showError('Erro no cálculo: margem total muito alta!', 'lucro');
        return;
    }
    
    // Update ML freight field visibility
    if (mkt === 'ml') {
        const refV = precoSimulado > 0 ? precoSimulado : precoPiso;
        document.getElementById('ml-frete-div').style.display = 
            (refV >= MARKETPLACE_CONFIG.ml.freteMinimo) ? 'block' : 'none';
    }
    
    // Calculate final suggested price with safety margin
    const precoFinalSugestao = precoPiso / ((100 - gorduraPct) / 100);
    
    // Determine reference price for analysis
    let refVenda = precoSimulado > 0 ? precoSimulado : precoPiso;
    let taxasFinais = getTaxas(refVenda);
    
    // Calculate breakdown
    let vComissao = refVenda * (taxasFinais.comissao / 100);
    let vImposto = refVenda * (impostoPct / 100);
    let vLucroLiq = refVenda - custo - fixos - taxasFinais.fixa - vComissao - vImposto;
    let roiReal = ((custo + fixos + taxasFinais.fixa) > 0) ? 
        (vLucroLiq / (custo + fixos + taxasFinais.fixa)) * 100 : 0;
    
    // Display results
    displayResults({
        precoPiso,
        precoFinalSugestao,
        refVenda,
        custo,
        fixos,
        vComissao,
        vImposto,
        vLucroLiq,
        roiReal,
        taxasFinais,
        impostoPct,
        precoSimulado
    });
    
    // Save to history
    saveToHistory({
        marketplace: MARKETPLACE_CONFIG[mkt].name,
        custo,
        precoPiso,
        precoSugestao: precoFinalSugestao,
        lucro: vLucroLiq,
        roi: roiReal,
        timestamp: new Date().toLocaleString('pt-BR')
    });
    
    saveToLocalStorage();
}

function calculatePrecoPiso(custo, fixos, impostoPct, lucroAlvoPct) {
    const faixas = [78.99, 79, 99.99, 199.99, 499.99, 9999];
    
    for (let faixa of faixas) {
        let taxas = getTaxas(faixa);
        let divisor = (100 - (taxas.comissao + impostoPct + lucroAlvoPct)) / 100;
        
        if (divisor <= 0) {
            console.error('Divisor inválido:', divisor);
            return null;
        }
        
        let tentativa = (custo + fixos + taxas.fixa) / divisor;
        
        if (tentativa <= faixa || faixa === 9999) {
            return tentativa;
        }
    }
    
    return null;
}

// ============================================================
// DISPLAY
// ============================================================

function displayResults(data) {
    document.getElementById('resultado').style.display = 'block';
    document.getElementById('destaque-piso-val').innerText = fmt.format(data.precoPiso);
    
    const totalArea = document.getElementById('total-area');
    const totalLabel = document.getElementById('total-label');
    const totalVal = document.getElementById('val-sugestao');
    
    if (data.precoSimulado > 0) {
        totalArea.classList.add('total-box-simul');
        totalLabel.innerText = "💰 LUCRO LÍQUIDO NA SIMULAÇÃO";
        totalVal.innerText = fmt.format(data.vLucroLiq);
        totalVal.style.color = data.vLucroLiq < 0 ? '#f44336' : '#1b5e20';
        currentValToCopy = data.vLucroLiq;
    } else {
        totalArea.classList.remove('total-box-simul');
        totalLabel.innerText = "💎 PREÇO SUGERIDO C/ MARGEM DE SEGURANÇA";
        totalVal.innerText = fmt.format(data.precoFinalSugestao);
        totalVal.style.color = '#00ff88';
        currentValToCopy = data.precoFinalSugestao;
    }
    
    // Chart
    const totalCusto = data.custo + data.fixos;
    const totalTaxas = data.vComissao + data.taxasFinais.fixa;
    
    const pC = ((totalCusto) / data.refVenda) * 100;
    const pT = ((totalTaxas) / data.refVenda) * 100;
    const pI = (data.vImposto / data.refVenda) * 100;
    const pL = Math.max(0, (data.vLucroLiq / data.refVenda) * 100);
    
    let chartHTML = `
        <div class="chart-bar bar-custo" style="width:${pC}%"></div>
        <div class="chart-bar bar-taxas" style="width:${pT}%"></div>
        <div class="chart-bar bar-imposto" style="width:${pI}%"></div>
    `;
    
    if (data.vLucroLiq >= 0) {
        chartHTML += `<div class="chart-bar bar-lucro" style="width:${pL}%"></div>`;
    } else {
        chartHTML += `<div class="chart-bar bar-prejuizo" style="width:${Math.abs(pL)}%"></div>`;
    }
    
    document.getElementById('chart-area').innerHTML = chartHTML;
    
    // Breakdown
    const highlightClass = data.vLucroLiq < 0 ? 'highlight negative' : 'highlight';
    const lucroLabel = data.precoSimulado > 0 ? 'LUCRO LÍQUIDO SIMULADO' : 'LUCRO LÍQUIDO NO PISO';
    
    document.getElementById('res-content').innerHTML = `
        <div class="res-item">
            <span>💼 Preço de Referência</span>
            <span><strong>${fmt.format(data.refVenda)}</strong></span>
        </div>
        <div class="res-item">
            <span>📦 Custo Produto + Fixos</span>
            <span>${fmt.format(totalCusto)}</span>
        </div>
        <div class="res-item">
            <span>💳 Comissão (${data.taxasFinais.comissao.toFixed(1)}%)</span>
            <span>${fmt.format(data.vComissao)}</span>
        </div>
        <div class="res-item">
            <span>🚚 Taxa Fixa / Frete</span>
            <span style="color: var(--warning); font-weight: 700;">${fmt.format(data.taxasFinais.fixa)}</span>
        </div>
        <div class="res-item">
            <span>🧾 Imposto (${data.impostoPct}%)</span>
            <span>${fmt.format(data.vImposto)}</span>
        </div>
        <div class="res-item">
            <span>📊 ROI Real</span>
            <span style="color: ${data.roiReal < 0 ? 'var(--danger)' : 'var(--success)'}; font-weight: 800;">
                ${data.roiReal.toFixed(1)}%
            </span>
        </div>
        <div class="res-item ${highlightClass}">
            <div style="display:flex; justify-content:space-between; width:100%; color:${data.vLucroLiq < 0 ? 'var(--danger)' : 'var(--success)'}">
                <span>${lucroLabel}</span>
                <span>${fmt.format(data.vLucroLiq)}</span>
            </div>
        </div>
    `;
    
    // Comparison if simulating
    if (data.precoSimulado > 0) {
        displayComparison(data);
    } else {
        document.getElementById('comparison-area').innerHTML = '';
    }
    
    // Alert if negative profit
    if (data.vLucroLiq < 0) {
        showToast('⚠️ Lucro negativo! Ajuste o preço ou reduza custos.', 'warning');
    }
}

function displayComparison(data) {
    const diferencaPreco = data.precoSimulado - data.precoPiso;
    const margemReal = (data.vLucroLiq / data.refVenda) * 100;
    
    const html = `
        <div class="comparison-box">
            <div class="comparison-title">📊 Análise vs Preço Mínimo</div>
            <div class="comparison-row">
                <span>Seu Preço Simulado:</span>
                <strong>${fmt.format(data.precoSimulado)}</strong>
            </div>
            <div class="comparison-row">
                <span>Preço Mínimo Viável:</span>
                <strong>${fmt.format(data.precoPiso)}</strong>
            </div>
            <div class="comparison-row">
                <span>Diferença:</span>
                <strong style="color: ${diferencaPreco >= 0 ? 'var(--success)' : 'var(--danger)'}">
                    ${fmt.format(diferencaPreco)} (${((diferencaPreco/data.precoPiso)*100).toFixed(1)}%)
                </strong>
            </div>
            <div class="comparison-row">
                <span>Margem Real:</span>
                <strong style="color: ${margemReal >= 0 ? 'var(--success)' : 'var(--danger)'}">
                    ${margemReal.toFixed(1)}%
                </strong>
            </div>
        </div>
    `;
    
    document.getElementById('comparison-area').innerHTML = html;
}

// ============================================================
// UI INTERACTIONS
// ============================================================

function checkSimul() {
    const val = parseFloat(document.getElementById('simular_preco').value) || 0;
    const btn = document.getElementById('main-btn');
    const alert = document.getElementById('mkt-alert');
    const mkt = document.getElementById('mkt_id').value;
    const mktName = MARKETPLACE_CONFIG[mkt].name;

    if (val > 0) {
        btn.classList.add('btn-simul-active');
        btn.innerText = "🔍 SIMULAR MARGEM REAL";
        alert.classList.add('policy-simul');
        alert.innerText = `⚠️ MODO SIMULAÇÃO ATIVO (${mktName})`;
    } else {
        btn.classList.remove('btn-simul-active');
        btn.innerText = "GERAR ANÁLISE COMPLETA";
        alert.classList.remove('policy-simul');
        alert.innerText = `🚀 MARKETPLACE: ${mktName}`;
    }
}

function updateToggle(inputId, val) {
    document.getElementById(inputId).value = val;
    
    const allButtons = document.querySelectorAll(`[onclick*="${inputId}"]`);
    allButtons.forEach(b => b.classList.remove('active'));
    
    const activeButton = document.querySelector(`[onclick*="${inputId}, '${val}'"]`);
    if (activeButton) activeButton.classList.add('active');
    
    if (document.getElementById('custo').value) {
        calculate();
    }
}

function updateToggleML(val) {
    document.getElementById('ml_tipo').value = val;
    document.getElementById('btn-ml-classico').classList.toggle('active', val === 'classico');
    document.getElementById('btn-ml-premium').classList.toggle('active', val === 'premium');
    
    if (document.getElementById('custo').value) {
        calculate();
    }
}

function copyValue() {
    const valueStr = currentValToCopy.toFixed(2);
    
    navigator.clipboard.writeText(valueStr).then(() => {
        const btn = document.getElementById('copy-btn');
        btn.innerText = "✓ COPIADO!";
        btn.style.background = '#1b5e20';
        showToast('Valor copiado: ' + fmt.format(currentValToCopy), 'success');
        
        setTimeout(() => {
            btn.innerText = "📋 COPIAR VALOR";
            btn.style.background = '';
        }, 2000);
    }).catch(err => {
        showToast('Erro ao copiar. Tente novamente.', 'error');
    });
}

function limparFormulario() {
    if (!confirm('Deseja realmente limpar todos os campos?')) return;
    
    document.getElementById('custo').value = '';
    document.getElementById('fixos').value = '0';
    document.getElementById('imposto').value = '6';
    document.getElementById('lucro').value = '15';
    document.getElementById('gordura').value = '20';
    document.getElementById('simular_preco').value = '';
    
    document.getElementById('resultado').style.display = 'none';
    checkSimul();
    saveToLocalStorage();
    showToast('Formulário limpo!', 'success');
}

// ============================================================
// HISTORY
// ============================================================

function saveToHistory(data) {
    calculationHistory.unshift(data);
    if (calculationHistory.length > 20) {
        calculationHistory = calculationHistory.slice(0, 20);
    }
    localStorage.setItem('calc_history', JSON.stringify(calculationHistory));
}

function loadHistory() {
    const saved = localStorage.getItem('calc_history');
    if (saved) {
        try {
            calculationHistory = JSON.parse(saved);
        } catch (e) {
            calculationHistory = [];
        }
    }
}

function toggleHistory() {
    const panel = document.getElementById('history-panel');
    const isVisible = panel.style.display !== 'none';
    
    if (isVisible) {
        panel.style.display = 'none';
    } else {
        renderHistory();
        panel.style.display = 'block';
    }
}

function renderHistory() {
    const content = document.getElementById('history-content');
    
    if (calculationHistory.length === 0) {
        content.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">Nenhum cálculo no histórico</p>';
        return;
    }
    
    let html = '';
    calculationHistory.forEach((item, index) => {
        const lucroColor = item.lucro >= 0 ? 'var(--success)' : 'var(--danger)';
        html += `
            <div class="history-item" onclick="loadFromHistory(${index})">
                <div class="history-item-title">${item.marketplace} - ${fmt.format(item.precoSugestao)}</div>
                <div class="history-item-details">
                    Custo: ${fmt.format(item.custo)} | 
                    Lucro: <span style="color: ${lucroColor}">${fmt.format(item.lucro)}</span> | 
                    ROI: ${item.roi.toFixed(1)}%
                </div>
                <div class="history-item-details" style="font-size: 0.65rem; margin-top: 2px;">
                    ${item.timestamp}
                </div>
            </div>
        `;
    });
    
    content.innerHTML = html;
}

function loadFromHistory(index) {
    const item = calculationHistory[index];
    if (!item) return;
    
    // This is a simplified restoration - you could expand it
    showToast('Histórico carregado! Ajuste os valores conforme necessário.', 'success');
    toggleHistory();
}

function limparHistorico() {
    if (!confirm('Deseja realmente limpar todo o histórico?')) return;
    
    calculationHistory = [];
    localStorage.removeItem('calc_history');
    renderHistory();
    showToast('Histórico limpo!', 'success');
}

// ============================================================
// LOCAL STORAGE
// ============================================================

function saveToLocalStorage() {
    const data = {
        mkt: document.getElementById('mkt_id').value,
        custo: document.getElementById('custo').value,
        fixos: document.getElementById('fixos').value,
        imposto: document.getElementById('imposto').value,
        lucro: document.getElementById('lucro').value,
        gordura: document.getElementById('gordura').value,
        shopee_doc: document.getElementById('shopee_doc').value,
        shopee_camp: document.getElementById('shopee_camp').value,
        ml_tipo: document.getElementById('ml_tipo').value,
        ml_frete: document.getElementById('ml_frete_valor').value
    };
    
    localStorage.setItem('calc_last_values', JSON.stringify(data));
}

function loadFromLocalStorage() {
    const saved = localStorage.getItem('calc_last_values');
    if (!saved) return;
    
    try {
        const data = JSON.parse(saved);
        
        if (data.mkt) selectMarket(data.mkt);
        if (data.custo) document.getElementById('custo').value = data.custo;
        if (data.fixos) document.getElementById('fixos').value = data.fixos;
        if (data.imposto) document.getElementById('imposto').value = data.imposto;
        if (data.lucro) document.getElementById('lucro').value = data.lucro;
        if (data.gordura) document.getElementById('gordura').value = data.gordura;
        
        if (data.shopee_doc) {
            document.getElementById('shopee_doc').value = data.shopee_doc;
            updateToggle('shopee_doc', data.shopee_doc);
        }
        
        if (data.shopee_camp) {
            document.getElementById('shopee_camp').value = data.shopee_camp;
            updateToggle('shopee_camp', data.shopee_camp);
        }
        
        if (data.ml_tipo) {
            document.getElementById('ml_tipo').value = data.ml_tipo;
            updateToggleML(data.ml_tipo);
        }
        
        if (data.ml_frete) {
            document.getElementById('ml_frete_valor').value = data.ml_frete;
        }
        
    } catch (e) {
        console.error('Erro ao carregar dados salvos:', e);
    }
}

// ============================================================
// EXPORT
// ============================================================

function exportarPDF() {
    showToast('Funcionalidade de exportação em desenvolvimento!', 'warning');
    
    // Future implementation: generate PDF with results
    // Could use jsPDF library or create a printable HTML view
}

// ============================================================
// TOAST NOTIFICATIONS
// ============================================================

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerText = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s reverse';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

