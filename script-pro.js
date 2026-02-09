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
    
    // Create chart (after displayResults)
    setTimeout(() => {
        createChart();
        showSmartSuggestions();
    }, 100);
    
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
    
    // Remove active de todos os botões relacionados
    if (inputId === 'shopee_doc') {
        document.getElementById('btn-doc-cnpj').classList.remove('active');
        document.getElementById('btn-doc-cpf').classList.remove('active');
        document.getElementById('btn-doc-' + val).classList.add('active');
    } else if (inputId === 'shopee_camp') {
        document.getElementById('btn-camp-nao').classList.remove('active');
        document.getElementById('btn-camp-sim').classList.remove('active');
        document.getElementById('btn-camp-' + val).classList.add('active');
    }
    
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


// ============================================================
// PROFESSIONAL FEATURES - v11.0
// ============================================================

let chartInstance = null;
let savedTemplates = [];
let settings = {
    autoCalculate: true,
    showAlerts: true,
    soundEffects: false,
    chartType: 'bar'
};

// ============================================================
// THEME MANAGEMENT
// ============================================================

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    
    const icon = document.querySelector('.theme-icon');
    icon.textContent = newTheme === 'dark' ? '☀️' : '🌙';
    
    // Recreate chart with new theme
    if (chartInstance && document.getElementById('resultado').style.display === 'block') {
        calculate();
    }
    
    showToast(`Tema ${newTheme === 'dark' ? 'escuro' : 'claro'} ativado!`, 'success');
}

function loadTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    
    const icon = document.querySelector('.theme-icon');
    if (icon) {
        icon.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
    }
}

// ============================================================
// SETTINGS MANAGEMENT
// ============================================================

function toggleSettings() {
    const panel = document.getElementById('settings-panel');
    panel.classList.toggle('active');
}

function saveSettings() {
    settings = {
        autoCalculate: document.getElementById('auto-calculate').checked,
        showAlerts: document.getElementById('show-alerts').checked,
        soundEffects: document.getElementById('sound-effects').checked,
        chartType: document.getElementById('chart-type').value
    };
    
    localStorage.setItem('app_settings', JSON.stringify(settings));
    showToast('Configurações salvas!', 'success');
}

function loadSettings() {
    const saved = localStorage.getItem('app_settings');
    if (saved) {
        try {
            settings = JSON.parse(saved);
            document.getElementById('auto-calculate').checked = settings.autoCalculate;
            document.getElementById('show-alerts').checked = settings.showAlerts;
            document.getElementById('sound-effects').checked = settings.soundEffects;
            document.getElementById('chart-type').value = settings.chartType;
        } catch (e) {
            console.error('Erro ao carregar configurações:', e);
        }
    }
}

// ============================================================
// ENHANCED CALCULATE WITH CHART
// ============================================================

// Chart will be created after displayResults


function createChart() {
    // Check if Chart.js is loaded
    if (typeof Chart === 'undefined') {
        console.log('Chart.js não carregado, usando gráfico simples');
        return;
    }
    
    const canvas = document.getElementById('resultsChart');
    if (!canvas) return;
    
    // Hide simple chart, show Chart.js
    const simpleChart = document.getElementById('chart-area');
    const chartWrapper = document.querySelector('.chart-wrapper');
    
    if (simpleChart) simpleChart.style.display = 'none';
    if (chartWrapper) chartWrapper.style.display = 'block';
    
    const ctx = canvas.getContext('2d');
    
    // Destroy previous chart
    if (chartInstance) {
        chartInstance.destroy();
    }
    
    // Get data from current calculation
    const custo = parseFloat(document.getElementById('custo').value) || 0;
    const fixos = parseFloat(document.getElementById('fixos').value) || 0;
    
    // Get refVenda from the displayed value
    const pisoText = document.getElementById('destaque-piso-val').textContent;
    const precoPiso = parseFloat(pisoText.replace('R$', '').replace(/\./g, '').replace(',', '.').trim()) || 0;
    const simulado = parseFloat(document.getElementById('simular_preco').value) || 0;
    const refVenda = simulado > 0 ? simulado : precoPiso;
    
    if (!refVenda || refVenda <= 0) return;
    
    const mkt = document.getElementById('mkt_id').value;
    const impostoPct = parseFloat(document.getElementById('imposto').value) || 0;
    const taxas = getTaxas(refVenda);
    
    const vComissao = refVenda * (taxas.comissao / 100);
    const vImposto = refVenda * (impostoPct / 100);
    const vLucro = refVenda - custo - fixos - taxas.fixa - vComissao - vImposto;
    
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#e0e0e0' : '#333';
    
    const data = {
        labels: ['Custos', 'Comissão', 'Taxa Fixa', 'Impostos', 'Lucro'],
        datasets: [{
            data: [custo + fixos, vComissao, taxas.fixa, vImposto, Math.max(0, vLucro)],
            backgroundColor: [
                '#444',
                '#ff9800',
                '#f44336',
                '#2196f3',
                vLucro >= 0 ? '#4caf50' : '#f44336'
            ],
            borderWidth: 2,
            borderColor: isDark ? '#555' : '#fff'
        }]
    };
    
    const chartType = settings.chartType || 'bar';
    
    chartInstance = new Chart(ctx, {
        type: chartType,
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: chartType !== 'bar',
                    position: 'bottom',
                    labels: {
                        color: textColor,
                        font: { size: 11 }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const value = context.parsed.y !== undefined ? context.parsed.y : context.parsed;
                            return context.label + ': ' + fmt.format(value);
                        }
                    }
                }
            },
            scales: chartType === 'bar' ? {
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: textColor,
                        callback: function(value) {
                            return 'R$ ' + value.toFixed(0);
                        }
                    },
                    grid: {
                        color: isDark ? '#444' : '#eee'
                    }
                },
                x: {
                    ticks: { color: textColor },
                    grid: { color: isDark ? '#444' : '#eee' }
                }
            } : {}
        }
    });
}

// ============================================================
// SMART SUGGESTIONS
// ============================================================

function showSmartSuggestions() {
    const container = document.getElementById('smart-suggestions');
    if (!container || !settings.showAlerts) {
        if (container) container.innerHTML = '';
        return;
    }
    
    const custo = parseFloat(document.getElementById('custo').value) || 0;
    const fixos = parseFloat(document.getElementById('fixos').value) || 0;
    const lucroAlvo = parseFloat(document.getElementById('lucro').value) || 0;
    const pisoVal = parseFloat(document.getElementById('destaque-piso-val').textContent.replace('R$', '').replace('.', '').replace(',', '.')) || 0;
    const simulado = parseFloat(document.getElementById('simular_preco').value) || 0;
    
    let suggestions = [];
    
    // Check if simulation price is too low
    if (simulado > 0 && simulado < pisoVal) {
        const diff = pisoVal - simulado;
        suggestions.push({
            type: 'warning',
            text: `⚠️ Preço simulado está R$ ${diff.toFixed(2)} abaixo do mínimo! Você terá prejuízo.`
        });
    }
    
    // Check if profit margin is too low
    if (lucroAlvo < 10) {
        suggestions.push({
            type: 'warning',
            text: '💡 Margem de lucro abaixo de 10% é arriscada. Considere aumentar para pelo menos 15%.'
        });
    }
    
    // Check if profit margin is very high
    if (lucroAlvo > 50) {
        suggestions.push({
            type: 'success',
            text: '🎯 Margem alta! Ótimo para produtos premium, mas verifique se o preço final é competitivo.'
        });
    }
    
    // Check marketplace optimization
    const mkt = document.getElementById('mkt_id').value;
    if (mkt === 'shopee' && pisoVal > 200) {
        suggestions.push({
            type: 'success',
            text: '✨ Produtos acima de R$ 200 na Shopee têm melhor taxa de conversão!'
        });
    }
    
    if (mkt === 'tiktok') {
        suggestions.push({
            type: 'success',
            text: '🎵 TikTok tem a menor comissão (6%)! Ótimo para produtos com vídeo demonstrativo.'
        });
    }
    
    if (suggestions.length > 0) {
        container.innerHTML = suggestions.map(s => 
            `<div class="smart-suggestions ${s.type}">${s.text}</div>`
        ).join('');
    } else {
        container.innerHTML = '<div class="smart-suggestions success">✅ Configuração adequada! Sua precificação está bem estruturada.</div>';
    }
}

// ============================================================
// MARKETPLACE COMPARISON
// ============================================================

function showComparison() {
    if (!validateInputs()) {
        showToast('Preencha os campos primeiro!', 'warning');
        return;
    }
    
    const custo = parseFloat(document.getElementById('custo').value) || 0;
    const fixos = parseFloat(document.getElementById('fixos').value) || 0;
    const impostoPct = parseFloat(document.getElementById('imposto').value) || 0;
    const lucroAlvoPct = parseFloat(document.getElementById('lucro').value) || 0;
    
    const marketplaces = ['shopee', 'ml', 'amazon', 'tiktok', 'kwai'];
    const results = [];
    
    marketplaces.forEach(mktKey => {
        const originalMkt = document.getElementById('mkt_id').value;
        document.getElementById('mkt_id').value = mktKey;
        
        const precoPiso = calculatePrecoPiso(custo, fixos, impostoPct, lucroAlvoPct);
        
        if (precoPiso) {
            const taxas = getTaxas(precoPiso);
            const vComissao = precoPiso * (taxas.comissao / 100);
            const vImposto = precoPiso * (impostoPct / 100);
            const vLucro = precoPiso - custo - fixos - taxas.fixa - vComissao - vImposto;
            const roi = ((custo + fixos + taxas.fixa) > 0) ? (vLucro / (custo + fixos + taxas.fixa)) * 100 : 0;
            
            results.push({
                marketplace: MARKETPLACE_CONFIG[mktKey].name,
                piso: precoPiso,
                comissao: taxas.comissao,
                fixa: taxas.fixa,
                lucro: vLucro,
                roi: roi
            });
        }
        
        document.getElementById('mkt_id').value = originalMkt;
    });
    
    // Sort by best ROI
    results.sort((a, b) => b.roi - a.roi);
    
    let html = `
        <table class="comparison-table">
            <thead>
                <tr>
                    <th>Marketplace</th>
                    <th>Preço Piso</th>
                    <th>Comissão</th>
                    <th>Taxa Fixa</th>
                    <th>Lucro</th>
                    <th>ROI</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    results.forEach((r, index) => {
        const isWinner = index === 0;
        html += `
            <tr class="${isWinner ? 'comparison-winner' : ''}">
                <td>${r.marketplace} ${isWinner ? '🏆' : ''}</td>
                <td>${fmt.format(r.piso)}</td>
                <td>${r.comissao.toFixed(1)}%</td>
                <td>${fmt.format(r.fixa)}</td>
                <td>${fmt.format(r.lucro)}</td>
                <td style="font-weight: bold; color: ${r.roi >= 0 ? 'var(--success)' : 'var(--danger)'}">
                    ${r.roi.toFixed(1)}%
                </td>
            </tr>
        `;
    });
    
    html += '</tbody></table>';
    html += '<p style="margin-top: 15px; font-size: 0.85rem; color: var(--text); opacity: 0.8;">🏆 = Melhor ROI para este produto</p>';
    
    document.getElementById('comparison-content').innerHTML = html;
    openModal('comparison-modal');
}

// ============================================================
// TEMPLATES MANAGEMENT
// ============================================================

function saveTemplate() {
    if (!validateInputs()) {
        showToast('Preencha os campos primeiro!', 'warning');
        return;
    }
    
    const name = prompt('Nome do template:');
    if (!name) return;
    
    const template = {
        id: Date.now(),
        name: name,
        mkt: document.getElementById('mkt_id').value,
        custo: document.getElementById('custo').value,
        fixos: document.getElementById('fixos').value,
        imposto: document.getElementById('imposto').value,
        lucro: document.getElementById('lucro').value,
        gordura: document.getElementById('gordura').value,
        shopee_doc: document.getElementById('shopee_doc').value,
        shopee_camp: document.getElementById('shopee_camp').value,
        ml_tipo: document.getElementById('ml_tipo').value,
        ml_frete: document.getElementById('ml_frete_valor').value,
        timestamp: new Date().toLocaleString('pt-BR')
    };
    
    savedTemplates.push(template);
    localStorage.setItem('saved_templates', JSON.stringify(savedTemplates));
    
    showToast('Template salvo com sucesso!', 'success');
}

function showTemplates() {
    loadTemplatesFromStorage();
    
    if (savedTemplates.length === 0) {
        document.getElementById('templates-content').innerHTML = 
            '<p style="text-align: center; color: #999; padding: 20px;">Nenhum template salvo ainda</p>';
    } else {
        let html = '';
        savedTemplates.forEach(t => {
            html += `
                <div class="template-item">
                    <div class="template-name">${t.name}</div>
                    <div class="template-details">
                        ${MARKETPLACE_CONFIG[t.mkt].name} | 
                        Custo: ${fmt.format(parseFloat(t.custo))} | 
                        Lucro: ${t.lucro}%
                        <br>
                        <small>Salvo em: ${t.timestamp}</small>
                    </div>
                    <div class="template-actions">
                        <button class="btn-load-template" onclick="loadTemplate(${t.id})">
                            ✓ Carregar
                        </button>
                        <button class="btn-delete-template" onclick="deleteTemplate(${t.id})">
                            🗑️ Excluir
                        </button>
                    </div>
                </div>
            `;
        });
        document.getElementById('templates-content').innerHTML = html;
    }
    
    openModal('templates-modal');
}

function loadTemplate(id) {
    const template = savedTemplates.find(t => t.id === id);
    if (!template) return;
    
    selectMarket(template.mkt);
    document.getElementById('custo').value = template.custo;
    document.getElementById('fixos').value = template.fixos;
    document.getElementById('imposto').value = template.imposto;
    document.getElementById('lucro').value = template.lucro;
    document.getElementById('gordura').value = template.gordura;
    
    if (template.shopee_doc) {
        updateToggle('shopee_doc', template.shopee_doc);
    }
    if (template.shopee_camp) {
        updateToggle('shopee_camp', template.shopee_camp);
    }
    if (template.ml_tipo) {
        updateToggleML(template.ml_tipo);
    }
    if (template.ml_frete) {
        document.getElementById('ml_frete_valor').value = template.ml_frete;
    }
    
    closeModal();
    showToast('Template carregado!', 'success');
    
    if (settings.autoCalculate) {
        calculate();
    }
}

function deleteTemplate(id) {
    if (!confirm('Deseja realmente excluir este template?')) return;
    
    savedTemplates = savedTemplates.filter(t => t.id !== id);
    localStorage.setItem('saved_templates', JSON.stringify(savedTemplates));
    
    showToast('Template excluído!', 'success');
    showTemplates();
}

function loadTemplatesFromStorage() {
    const saved = localStorage.getItem('saved_templates');
    if (saved) {
        try {
            savedTemplates = JSON.parse(saved);
        } catch (e) {
            savedTemplates = [];
        }
    }
}

// ============================================================
// BREAK-EVEN ANALYSIS
// ============================================================

function showBreakEven() {
    if (!validateInputs()) {
        showToast('Preencha os campos primeiro!', 'warning');
        return;
    }
    
    const custo = parseFloat(document.getElementById('custo').value) || 0;
    const fixos = parseFloat(document.getElementById('fixos').value) || 0;
    const impostoPct = parseFloat(document.getElementById('imposto').value) || 0;
    const lucroAlvoPct = parseFloat(document.getElementById('lucro').value) || 0;
    
    const precoPiso = calculatePrecoPiso(custo, fixos, impostoPct, lucroAlvoPct);
    if (!precoPiso) return;
    
    const taxas = getTaxas(precoPiso);
    const vComissao = precoPiso * (taxas.comissao / 100);
    const vImposto = precoPiso * (impostoPct / 100);
    const lucroUnidade = precoPiso - custo - fixos - taxas.fixa - vComissao - vImposto;
    
    // Assuming fixed monthly costs
    const custoFixoMensal = prompt('Qual seu custo fixo mensal total? (aluguel, luz, etc)', '1000');
    if (!custoFixoMensal) return;
    
    const fixoMensal = parseFloat(custoFixoMensal);
    const unidadesBreakEven = Math.ceil(fixoMensal / lucroUnidade);
    const vendasDiarias = Math.ceil(unidadesBreakEven / 30);
    const receitaBreakEven = unidadesBreakEven * precoPiso;
    
    const html = `
        <div style="text-align: center;">
            <h4 style="color: var(--text); margin-top: 0;">📈 Análise de Ponto de Equilíbrio</h4>
            
            <div style="background: var(--bg); padding: 20px; border-radius: 12px; margin: 15px 0;">
                <div style="font-size: 0.9rem; color: var(--text); opacity: 0.8; margin-bottom: 5px;">
                    Lucro por unidade
                </div>
                <div style="font-size: 2rem; font-weight: 900; color: var(--success);">
                    ${fmt.format(lucroUnidade)}
                </div>
            </div>
            
            <div style="background: var(--bg); padding: 20px; border-radius: 12px; margin: 15px 0;">
                <div style="font-size: 0.9rem; color: var(--text); opacity: 0.8; margin-bottom: 5px;">
                    Unidades para Break-Even (mensal)
                </div>
                <div style="font-size: 2rem; font-weight: 900; color: var(--primary);">
                    ${unidadesBreakEven} unidades
                </div>
            </div>
            
            <div style="background: var(--bg); padding: 20px; border-radius: 12px; margin: 15px 0;">
                <div style="font-size: 0.9rem; color: var(--text); opacity: 0.8; margin-bottom: 5px;">
                    Meta de vendas diárias
                </div>
                <div style="font-size: 2rem; font-weight: 900; color: var(--warning);">
                    ${vendasDiarias} un/dia
                </div>
            </div>
            
            <div style="background: var(--bg); padding: 20px; border-radius: 12px; margin: 15px 0;">
                <div style="font-size: 0.9rem; color: var(--text); opacity: 0.8; margin-bottom: 5px;">
                    Receita necessária (mensal)
                </div>
                <div style="font-size: 2rem; font-weight: 900; color: var(--text);">
                    ${fmt.format(receitaBreakEven)}
                </div>
            </div>
            
            <p style="font-size: 0.85rem; color: var(--text); opacity: 0.7; margin-top: 20px;">
                💡 Após ${unidadesBreakEven} vendas, você começará a ter lucro real!
            </p>
        </div>
    `;
    
    document.getElementById('breakeven-content').innerHTML = html;
    openModal('breakeven-modal');
}

// ============================================================
// MODAL MANAGEMENT
// ============================================================

function openModal(modalId) {
    document.getElementById('modal-overlay').classList.add('active');
    document.getElementById(modalId).classList.add('active');
}

function closeModal() {
    document.getElementById('modal-overlay').classList.remove('active');
    document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
}

// ============================================================
// KEYBOARD SHORTCUTS
// ============================================================

function showShortcuts() {
    document.getElementById('shortcuts-help').classList.add('active');
    document.getElementById('modal-overlay').classList.add('active');
}

function closeShortcuts() {
    document.getElementById('shortcuts-help').classList.remove('active');
    document.getElementById('modal-overlay').classList.remove('active');
}

document.addEventListener('keydown', (e) => {
    // ESC to close modals
    if (e.key === 'Escape') {
        closeModal();
        closeShortcuts();
    }
    
    // Alt shortcuts
    if (e.altKey) {
        switch(e.key.toLowerCase()) {
            case 't':
                e.preventDefault();
                toggleTheme();
                break;
            case 'c':
                e.preventDefault();
                showComparison();
                break;
            case 'l':
                e.preventDefault();
                showTemplates();
                break;
            case 'b':
                e.preventDefault();
                showBreakEven();
                break;
            case 'h':
                e.preventDefault();
                toggleHistory();
                break;
            case 'v':
                e.preventDefault();
                saveTemplate();
                break;
            case 'p':
                e.preventDefault();
                exportarPDF();
                break;
            case 'x':
                e.preventDefault();
                limparFormulario();
                break;
            case 's':
                e.preventDefault();
                toggleSettings();
                break;
            case '/':
                e.preventDefault();
                showShortcuts();
                break;
        }
    }
});

// ============================================================
// SOUND EFFECTS
// ============================================================

function playSound(type) {
    if (!settings.soundEffects) return;
    
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    if (type === 'success') {
        oscillator.frequency.value = 800;
        gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
    }
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.1);
}

// ============================================================
// ENHANCED PDF EXPORT
// ============================================================

exportarPDF = function() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        showToast('Biblioteca PDF não carregada. Recarregue a página.', 'error');
        return;
    }
    
    if (document.getElementById('resultado').style.display !== 'block') {
        showToast('Faça um cálculo antes de exportar!', 'warning');
        return;
    }
    
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(20);
    doc.setTextColor(255, 69, 0);
    doc.text('BIGVARE', 20, 20);
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text('Calculadora Profissional de Precificação', 20, 28);
    
    // Date
    doc.setFontSize(10);
    doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 20, 35);
    
    // Marketplace
    const mkt = document.getElementById('mkt_id').value;
    doc.setFontSize(14);
    doc.text(`Marketplace: ${MARKETPLACE_CONFIG[mkt].name}`, 20, 45);
    
    // Results
    const piso = document.getElementById('destaque-piso-val').textContent;
    const sugestao = document.getElementById('val-sugestao').textContent;
    
    doc.setFontSize(12);
    let y = 60;
    
    doc.text('RESULTADOS:', 20, y);
    y += 10;
    
    doc.text(`Preço Mínimo Viável: ${piso}`, 30, y);
    y += 8;
    doc.text(`Preço Sugerido: ${sugestao}`, 30, y);
    y += 15;
    
    // Details from res-content
    doc.text('DETALHAMENTO:', 20, y);
    y += 10;
    
    const resItems = document.querySelectorAll('#res-content .res-item');
    resItems.forEach(item => {
        const spans = item.querySelectorAll('span');
        if (spans.length >= 2) {
            const text = `${spans[0].textContent}: ${spans[1].textContent}`;
            doc.text(text, 30, y);
            y += 8;
        }
    });
    
    // Footer
    doc.setFontSize(8);
    doc.text('Gerado por BIGVARE Calculadora PRO v11.0', 20, 280);
    
    // Save
    doc.save(`calculo-${mkt}-${Date.now()}.pdf`);
    
    showToast('PDF exportado com sucesso!', 'success');
};

// ============================================================
// AUTO-CALCULATE ON INPUT
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
    loadTheme();
    loadSettings();
    loadTemplatesFromStorage();
    
    // Auto-calculate on input if enabled
    document.querySelectorAll('input[type="number"]').forEach(input => {
        input.addEventListener('input', () => {
            if (settings.autoCalculate && document.getElementById('custo').value) {
                const timeoutId = setTimeout(() => {
                    calculate();
                }, 500); // Debounce
                input.dataset.timeoutId = timeoutId;
            }
        });
    });
});

console.log('🚀 BIGVARE Calculadora PRO v11.0 carregada com sucesso!');
