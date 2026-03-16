// ===== ELEMENTOS DEL DOM =====
const form = document.getElementById("registro-form");
const statusEl = document.getElementById("form-status");
const parteWrapper = document.getElementById("parte-wrapper");
const refreshBtn = document.getElementById("refresh");

// ===== ESTADO GLOBAL =====
let chartBloque = null;
let chartCultivo = null;
let bloquesMeta = [];
let bloqueZonaMap = {};
let currentStep = 1;

const options = window.__INITIAL_OPTIONS__ || { bloques: [], zonas: [], cultivos: [] };

// ===== UTILIDADES DE FECHA =====
function formatDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getISOWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

function getSemanaAAss(date) {
  const yy = String(date.getFullYear()).slice(-2);
  const week = String(getISOWeek(date)).padStart(2, "0");
  return `${yy}${week}`;
}

function setDefaultDateAndWeek() {
  const today = new Date();
  const fechaInput = form.querySelector("input[name='fecha']");
  const semanaInput = form.querySelector("input[name='semana']");

  if (fechaInput && !fechaInput.value) {
    fechaInput.value = formatDateInputValue(today);
  }

  if (semanaInput && !semanaInput.value) {
    semanaInput.value = getSemanaAAss(today);
  }
}

// ===== STEPPER =====
function goToStep(step) {
  if (step < 1 || step > 4) return;
  
  // Validar paso actual antes de avanzar
  if (step > currentStep && !validateCurrentStep()) {
    return;
  }
  
  currentStep = step;
  
  // Actualizar paneles
  document.querySelectorAll(".step-panel").forEach(panel => {
    panel.classList.remove("active");
    if (parseInt(panel.dataset.panel) === step) {
      panel.classList.add("active");
    }
  });
  
  // Actualizar indicadores del stepper
  document.querySelectorAll(".step").forEach(stepEl => {
    const stepNum = parseInt(stepEl.dataset.step);
    stepEl.classList.remove("active", "completed");
    
    if (stepNum === step) {
      stepEl.classList.add("active");
    } else if (stepNum < step) {
      stepEl.classList.add("completed");
    }
  });
  
  // Actualizar badges con bloque seleccionado
  updateBloqueBadges();
  
  // Si es el paso 4, actualizar resumen
  if (step === 4) {
    updateSummary();
  }
}

function validateCurrentStep() {
  const currentPanel = document.querySelector(`.step-panel[data-panel="${currentStep}"]`);
  if (!currentPanel) return true;
  
  const inputs = currentPanel.querySelectorAll("input[required], select[required]");
  let valid = true;
  
  inputs.forEach(input => {
    if (!input.value || input.value.trim() === "") {
      valid = false;
      input.style.borderColor = "#f87171";
      setTimeout(() => {
        input.style.borderColor = "";
      }, 2000);
    }
  });
  
  if (!valid) {
    statusEl.textContent = "⚠️ Completa todos los campos requeridos";
    statusEl.classList.add("error");
    setTimeout(() => {
      statusEl.textContent = "";
      statusEl.classList.remove("error");
    }, 3000);
  }
  
  return valid;
}

function updateBloqueBadges() {
  const bloqueSelect = form.querySelector("select[name='bloque']");
  const zonaSelect = form.querySelector("select[name='zona']");
  const bloque = bloqueSelect.value;
  const zona = zonaSelect.value;
  
  const badgeText = bloque ? `${bloque}${zona ? ` • ${zona}` : ""}` : "Sin bloque";
  
  const badgeInicial = document.getElementById("badge-inicial");
  const badgeFinal = document.getElementById("badge-final");
  
  if (badgeInicial) badgeInicial.textContent = badgeText;
  if (badgeFinal) badgeFinal.textContent = badgeText;
}

function updateSummary() {
  // Contexto
  document.getElementById("sum-semana").textContent = form.querySelector("input[name='semana']").value || "-";
  document.getElementById("sum-fecha").textContent = form.querySelector("input[name='fecha']").value || "-";
  document.getElementById("sum-bloque").textContent = form.querySelector("select[name='bloque']").value || "-";
  document.getElementById("sum-zona").textContent = form.querySelector("select[name='zona']").value || "-";
  
  const parte = form.querySelector("select[name='parte']").value;
  const parteRow = document.getElementById("sum-parte-row");
  if (parte) {
    document.getElementById("sum-parte").textContent = parte;
    parteRow.style.display = "";
  } else {
    parteRow.style.display = "none";
  }
  
  document.getElementById("sum-cultivo").textContent = form.querySelector("select[name='cultivo']").value || "-";
  document.getElementById("sum-tiempo").textContent = form.querySelector("select[name='tiempo_riego']").value || "-";
  
  // Inicial
  document.getElementById("sum-ph-ini").textContent = form.querySelector("input[name='ph_inicial']").value || "-";
  document.getElementById("sum-ec-ini").textContent = form.querySelector("input[name='ec_inicial']").value || "-";
  document.getElementById("sum-aforo-ini").textContent = form.querySelector("input[name='aforo_inicial']").value || "-";
  document.getElementById("sum-presion-ini").textContent = form.querySelector("input[name='presion_inicial']").value || "-";
  
  // Final
  document.getElementById("sum-ph-fin").textContent = form.querySelector("input[name='ph_final']").value || "-";
  document.getElementById("sum-ec-fin").textContent = form.querySelector("input[name='ec_final']").value || "-";
  document.getElementById("sum-aforo-fin").textContent = form.querySelector("input[name='aforo_final']").value || "-";
  document.getElementById("sum-presion-fin").textContent = form.querySelector("input[name='presion_final']").value || "-";
}

// ===== SELECTORES =====
function fillSelect(select, items, placeholder = "(Seleccione)") {
  select.innerHTML = "";
  if (placeholder) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = placeholder;
    select.appendChild(opt);
  }
  items.forEach((item) => {
    const opt = document.createElement("option");
    if (typeof item === "string") {
      opt.value = item;
      opt.textContent = item;
    } else {
      opt.value = item.bloque;
      opt.textContent = item.bloque;
    }
    select.appendChild(opt);
  });
}

function updateParteField(bloqueValue) {
  const meta = bloquesMeta.find((b) => b.bloque === bloqueValue);
  if (meta && meta.requiere_parte) {
    parteWrapper.classList.remove("hidden");
  } else {
    parteWrapper.classList.add("hidden");
    parteWrapper.querySelector("select").value = "";
  }
}

function updateZonaField(bloqueValue) {
  const zonaSelect = form.querySelector("select[name='zona']");
  const zona = bloqueZonaMap[bloqueValue] || "";

  zonaSelect.innerHTML = "";

  if (!bloqueValue || !zona) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "(Seleccione bloque)";
    zonaSelect.appendChild(opt);
    zonaSelect.value = "";
    zonaSelect.disabled = true;
    return;
  }

  const opt = document.createElement("option");
  opt.value = zona;
  opt.textContent = zona;
  zonaSelect.appendChild(opt);
  zonaSelect.value = zona;
  zonaSelect.disabled = true; // Siempre deshabilitado porque es automático
}

function setupOptions(initial) {
  const bloqueSelect = form.querySelector("select[name='bloque']");
  const zonaSelect = form.querySelector("select[name='zona']");
  const cultivoSelect = form.querySelector("select[name='cultivo']");

  const fZona = document.querySelector("select[name='f-zona']");
  const fBloque = document.querySelector("select[name='f-bloque']");
  const fCultivo = document.querySelector("select[name='f-cultivo']");
  const fSemana = document.querySelector("select[name='f-semana']");

  bloquesMeta = initial.bloques || [];
  bloqueZonaMap = initial.bloque_zona || {};

  fillSelect(bloqueSelect, bloquesMeta);
  fillSelect(zonaSelect, [], "(Seleccione bloque)");
  fillSelect(cultivoSelect, initial.cultivos || []);

  fillSelect(fZona, initial.zonas || [], "(Todas)");
  fillSelect(fBloque, bloquesMeta, "(Todos)");
  fillSelect(fCultivo, initial.cultivos || [], "(Todos)");
  fillSelect(fSemana, [], "(Todas)");

  bloqueSelect.addEventListener("change", (event) => {
    const bloque = event.target.value;
    updateParteField(bloque);
    updateZonaField(bloque);
    updateBloqueBadges();
  });

  updateParteField(bloqueSelect.value);
  updateZonaField(bloqueSelect.value);
}

async function loadOptions() {
  try {
    const response = await fetch("/api/options");
    const data = await response.json();
    setupOptions(data);
  } catch (error) {
    setupOptions(options);
  }
}

// ===== ENVÍO DEL FORMULARIO =====
function normalizeFormData(formEl) {
  const formData = new FormData(formEl);
  const data = Object.fromEntries(formData.entries());
  return data;
}

async function submitForm(event) {
  event.preventDefault();
  statusEl.textContent = "💾 Guardando...";
  statusEl.classList.remove("error", "success");

  const payload = normalizeFormData(form);

  try {
    const response = await fetch("/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) {
      statusEl.textContent = "❌ " + (data.error || "Error al guardar");
      statusEl.classList.add("error");
      return;
    }

    statusEl.textContent = "✅ Registro guardado exitosamente";
    statusEl.classList.add("success");
    
    // Reset del formulario
    form.reset();
    updateParteField("");
    updateZonaField("");
    setDefaultDateAndWeek();
    
    // Volver al paso 1
    goToStep(1);
    
    // Actualizar gráficos
    await loadAvailableWeeks();
    await refreshCharts();
    
    setTimeout(() => {
      statusEl.textContent = "";
      statusEl.classList.remove("success");
    }, 4000);
    
  } catch (error) {
    statusEl.textContent = "❌ Error de conexión";
    statusEl.classList.add("error");
  }
}

// ===== GRÁFICOS =====
let lastThreeWeeks = [];

async function loadAvailableWeeks() {
  const fSemana = document.querySelector("select[name='f-semana']");
  const selected = fSemana.value;

  try {
    const response = await fetch("/api/records");
    const payload = await response.json();
    const records = payload.records || [];

    const weeks = [...new Set(records.map((r) => String(r.semana || "")).filter(Boolean))]
      .sort((a, b) => Number(b) - Number(a)); // Ordenar descendente (más recientes primero)

    // Guardar las últimas 3 semanas para filtrado por defecto
    lastThreeWeeks = weeks.slice(0, 3);

    // Crear opciones: "Últimas 3 semanas" + semanas individuales
    fSemana.innerHTML = "";
    
    const optDefault = document.createElement("option");
    optDefault.value = "__last3__";
    optDefault.textContent = "Últimas 3 semanas";
    fSemana.appendChild(optDefault);
    
    const optAll = document.createElement("option");
    optAll.value = "";
    optAll.textContent = "(Todas)";
    fSemana.appendChild(optAll);
    
    // Semanas ordenadas de más reciente a más antigua
    weeks.forEach(week => {
      const opt = document.createElement("option");
      opt.value = week;
      opt.textContent = `Semana ${week}`;
      fSemana.appendChild(opt);
    });

    // Por defecto seleccionar últimas 3 semanas
    if (!selected) {
      fSemana.value = "__last3__";
    } else if (selected === "__last3__" || weeks.includes(selected)) {
      fSemana.value = selected;
    }
  } catch (error) {
    fillSelect(fSemana, [], "(Todas)");
  }
}

// Paleta de colores para gráficos
const chartColors = [
  "#38bdf8", // cyan
  "#4ade80", // green
  "#a78bfa", // purple
  "#fb923c", // orange
  "#f472b6", // pink
  "#facc15", // yellow
  "#22d3ee", // teal
  "#f87171", // red
  "#818cf8", // indigo
  "#2dd4bf", // emerald
];

function buildDatasets(records, groupKey) {
  const grouped = {};
  records.forEach((record) => {
    const key = record[groupKey] || "Sin dato";
    if (!grouped[key]) {
      grouped[key] = [];
    }
    grouped[key].push(record);
  });

  return Object.entries(grouped).map(([label, items], index) => ({
    label,
    data: items
      .sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
      .map((item) => ({
        x: item.fecha,
        y: Number(item.ec ?? ((Number(item.ec_inicial || 0) + Number(item.ec_final || 0)) / 2)),
      })),
    borderColor: chartColors[index % chartColors.length],
    backgroundColor: chartColors[index % chartColors.length] + "33",
    borderWidth: 2,
    tension: 0.2,
    pointRadius: 5,
    pointHoverRadius: 7,
    fill: false,
  }));
}

function renderChart(canvasId, datasets) {
  const ctx = document.getElementById(canvasId);
  
  // Si no hay datos, mostrar mensaje
  if (!datasets || datasets.length === 0 || datasets.every(d => d.data.length === 0)) {
    console.log(`No hay datos para ${canvasId}`);
  }
  
  return new Chart(ctx, {
    type: "line",
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          labels: {
            color: "#94a3b8",
            usePointStyle: true,
          },
        },
        tooltip: {
          mode: 'index',
          intersect: false,
        },
      },
      scales: {
        x: {
          type: "time",
          time: {
            unit: "day",
            displayFormats: {
              day: 'dd/MM'
            }
          },
          title: {
            display: true,
            text: "Fecha",
            color: "#94a3b8",
          },
          ticks: {
            color: "#64748b",
          },
          grid: {
            color: "rgba(255, 255, 255, 0.05)",
          },
        },
        y: {
          title: {
            display: true,
            text: "EC (mS/cm)",
            color: "#94a3b8",
          },
          ticks: {
            color: "#64748b",
          },
          grid: {
            color: "rgba(255, 255, 255, 0.08)",
          },
          beginAtZero: false,
        },
      },
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false
      },
    },
  });
}

async function refreshCharts() {
  const semanaValue = document.querySelector("select[name='f-semana']").value;
  const zona = document.querySelector("select[name='f-zona']").value;
  const bloque = document.querySelector("select[name='f-bloque']").value;
  const cultivo = document.querySelector("select[name='f-cultivo']").value;

  // Obtener todos los registros primero
  const response = await fetch("/api/records");
  const payload = await response.json();
  let records = payload.records || [];

  // Filtrar por últimas 3 semanas si está seleccionada esa opción
  if (semanaValue === "__last3__" && lastThreeWeeks.length > 0) {
    records = records.filter(r => lastThreeWeeks.includes(String(r.semana || "")));
  } else if (semanaValue && semanaValue !== "__last3__") {
    records = records.filter(r => String(r.semana) === semanaValue);
  }

  // Aplicar otros filtros
  if (zona) {
    records = records.filter(r => r.zona === zona);
  }
  if (bloque) {
    records = records.filter(r => r.bloque === bloque);
  }
  if (cultivo) {
    records = records.filter(r => r.cultivo === cultivo);
  }

  const dataBloque = buildDatasets(records, "bloque");
  const dataCultivo = buildDatasets(records, "cultivo");

  if (chartBloque) chartBloque.destroy();
  if (chartCultivo) chartCultivo.destroy();

  chartBloque = renderChart("chart-bloque", dataBloque);
  chartCultivo = renderChart("chart-cultivo", dataCultivo);
}

// ===== EVENT LISTENERS =====
function setupStepperNavigation() {
  // Botones "Continuar"
  document.querySelectorAll(".btn-next").forEach(btn => {
    btn.addEventListener("click", () => {
      const nextStep = parseInt(btn.dataset.next);
      goToStep(nextStep);
    });
  });
  
  // Botones "Volver"
  document.querySelectorAll(".btn-back").forEach(btn => {
    btn.addEventListener("click", () => {
      const prevStep = parseInt(btn.dataset.prev);
      goToStep(prevStep);
    });
  });
  
  // Clic en indicador de paso (solo para pasos completados)
  document.querySelectorAll(".step").forEach(stepEl => {
    stepEl.addEventListener("click", () => {
      const stepNum = parseInt(stepEl.dataset.step);
      if (stepNum < currentStep) {
        goToStep(stepNum);
      }
    });
    stepEl.style.cursor = "pointer";
  });
}

// ===== PESTAÑAS PRINCIPALES =====
function setupMainTabs() {
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabContents = document.querySelectorAll(".tab-content");
  
  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const targetTab = btn.dataset.tab;
      
      // Desactivar todos
      tabBtns.forEach(b => b.classList.remove("active"));
      tabContents.forEach(c => c.classList.remove("active"));
      
      // Activar seleccionado
      btn.classList.add("active");
      document.querySelector(`[data-tab-content="${targetTab}"]`).classList.add("active");
      
      // Cargar gráficos y tabla al cambiar a esa pestaña
      if (targetTab === "graficos") {
        loadRecordsTable();
        refreshCharts();
      }
    });
  });
}

// ===== TABLA DE REGISTROS =====
let allRecordsWithIds = [];

async function loadRecordsTable() {
  const tbody = document.getElementById("records-tbody");
  tbody.innerHTML = '<tr><td colspan="14" class="no-data">Cargando registros...</td></tr>';

  try {
    const response = await fetch("/api/records-with-ids");
    const payload = await response.json();
    allRecordsWithIds = payload.records || [];

    // Aplicar filtros actuales
    let filtered = filterRecords(allRecordsWithIds);

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="14" class="no-data">No hay registros con los filtros seleccionados</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(r => `
      <tr data-id="${r._id}">
        <td>${r.fecha || "-"}</td>
        <td>${r.semana || "-"}</td>
        <td><strong>${r.bloque || "-"}</strong>${r.parte ? ` (${r.parte})` : ""}</td>
        <td>${r.zona || "-"}</td>
        <td>${r.cultivo || "-"}</td>
        <td class="val-ini">${r.ph_inicial ?? r.ph ?? "-"}</td>
        <td class="val-fin">${r.ph_final ?? "-"}</td>
        <td class="val-ini">${r.ec_inicial ?? r.ec ?? "-"}</td>
        <td class="val-fin">${r.ec_final ?? "-"}</td>
        <td class="val-ini">${r.aforo_inicial ?? "-"}</td>
        <td class="val-fin">${r.aforo_final ?? "-"}</td>
        <td class="val-ini">${r.presion_inicial ?? "-"}</td>
        <td class="val-fin">${r.presion_final ?? "-"}</td>
        <td>
          <button type="button" class="btn-edit" onclick="openEditModal('${r._id}')">✏️</button>
          <button type="button" class="btn-delete" onclick="deleteRecord('${r._id}')">🗑️</button>
        </td>
      </tr>
    `).join("");

  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="14" class="no-data">Error al cargar registros</td></tr>';
  }
}

function filterRecords(records) {
  const semanaValue = document.querySelector("select[name='f-semana']").value;
  const zona = document.querySelector("select[name='f-zona']").value;
  const bloque = document.querySelector("select[name='f-bloque']").value;
  const cultivo = document.querySelector("select[name='f-cultivo']").value;

  let filtered = [...records];

  // Filtrar por últimas 3 semanas si está seleccionada esa opción
  if (semanaValue === "__last3__" && lastThreeWeeks.length > 0) {
    filtered = filtered.filter(r => lastThreeWeeks.includes(String(r.semana || "")));
  } else if (semanaValue && semanaValue !== "__last3__") {
    filtered = filtered.filter(r => String(r.semana) === semanaValue);
  }

  if (zona) {
    filtered = filtered.filter(r => r.zona === zona);
  }
  if (bloque) {
    filtered = filtered.filter(r => r.bloque === bloque);
  }
  if (cultivo) {
    filtered = filtered.filter(r => r.cultivo === cultivo);
  }

  return filtered;
}

// ===== MODAL DE EDICIÓN =====
const editModal = document.getElementById("edit-modal");
const editForm = document.getElementById("edit-form");
const editStatus = document.getElementById("edit-status");

function openEditModal(recordId) {
  const record = allRecordsWithIds.find(r => r._id === recordId);
  if (!record) return;

  // Llenar el formulario
  editForm.querySelector("[name='edit-id']").value = recordId;
  editForm.querySelector("[name='edit-fecha']").value = record.fecha || "";
  editForm.querySelector("[name='edit-semana']").value = record.semana || "";
  editForm.querySelector("[name='edit-bloque']").value = record.bloque || "";
  editForm.querySelector("[name='edit-zona']").value = record.zona || "";
  editForm.querySelector("[name='edit-tiempo_riego']").value = record.tiempo_riego || "7";

  // Llenar select de cultivo
  const cultivoSelect = editForm.querySelector("[name='edit-cultivo']");
  cultivoSelect.innerHTML = "";
  (options.cultivos || []).forEach(c => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    opt.selected = c === record.cultivo;
    cultivoSelect.appendChild(opt);
  });

  // Mediciones iniciales
  editForm.querySelector("[name='edit-ph_inicial']").value = record.ph_inicial ?? record.ph ?? "";
  editForm.querySelector("[name='edit-ec_inicial']").value = record.ec_inicial ?? record.ec ?? "";
  editForm.querySelector("[name='edit-aforo_inicial']").value = record.aforo_inicial ?? "";
  editForm.querySelector("[name='edit-presion_inicial']").value = record.presion_inicial ?? "";

  // Mediciones finales
  editForm.querySelector("[name='edit-ph_final']").value = record.ph_final ?? record.ph ?? "";
  editForm.querySelector("[name='edit-ec_final']").value = record.ec_final ?? record.ec ?? "";
  editForm.querySelector("[name='edit-aforo_final']").value = record.aforo_final ?? "";
  editForm.querySelector("[name='edit-presion_final']").value = record.presion_final ?? "";

  editStatus.textContent = "";
  editModal.classList.remove("hidden");
}

function closeEditModal() {
  editModal.classList.add("hidden");
  editStatus.textContent = "";
}

async function submitEditForm(event) {
  event.preventDefault();
  editStatus.textContent = "💾 Guardando...";
  editStatus.classList.remove("error", "success");

  const recordId = editForm.querySelector("[name='edit-id']").value;

  const payload = {
    fecha: editForm.querySelector("[name='edit-fecha']").value,
    semana: editForm.querySelector("[name='edit-semana']").value,
    bloque: editForm.querySelector("[name='edit-bloque']").value,
    zona: editForm.querySelector("[name='edit-zona']").value,
    cultivo: editForm.querySelector("[name='edit-cultivo']").value,
    tiempo_riego: editForm.querySelector("[name='edit-tiempo_riego']").value,
    ph_inicial: editForm.querySelector("[name='edit-ph_inicial']").value,
    ec_inicial: editForm.querySelector("[name='edit-ec_inicial']").value,
    aforo_inicial: editForm.querySelector("[name='edit-aforo_inicial']").value,
    presion_inicial: editForm.querySelector("[name='edit-presion_inicial']").value,
    ph_final: editForm.querySelector("[name='edit-ph_final']").value,
    ec_final: editForm.querySelector("[name='edit-ec_final']").value,
    aforo_final: editForm.querySelector("[name='edit-aforo_final']").value,
    presion_final: editForm.querySelector("[name='edit-presion_final']").value,
  };

  try {
    const response = await fetch(`/api/records/${recordId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) {
      editStatus.textContent = "❌ " + (data.error || "Error al guardar");
      editStatus.classList.add("error");
      return;
    }

    editStatus.textContent = "✅ Registro actualizado";
    editStatus.classList.add("success");

    setTimeout(() => {
      closeEditModal();
      loadRecordsTable();
      refreshCharts();
    }, 1000);

  } catch (error) {
    editStatus.textContent = "❌ Error de conexión";
    editStatus.classList.add("error");
  }
}

async function deleteRecord(recordId) {
  if (!confirm("¿Estás seguro de eliminar este registro?")) return;

  try {
    const response = await fetch(`/api/records/${recordId}`, {
      method: "DELETE",
    });

    if (response.ok) {
      loadRecordsTable();
      refreshCharts();
    } else {
      alert("Error al eliminar el registro");
    }
  } catch (error) {
    alert("Error de conexión");
  }
}

// Setup modal events
document.getElementById("modal-close").addEventListener("click", closeEditModal);
document.getElementById("modal-cancel").addEventListener("click", closeEditModal);
document.querySelector(".modal-backdrop")?.addEventListener("click", closeEditModal);
editForm.addEventListener("submit", submitEditForm);

// ===== INICIALIZACIÓN =====
form.addEventListener("submit", submitForm);
refreshBtn.addEventListener("click", () => {
  loadRecordsTable();
  refreshCharts();
});

setupMainTabs();
setupStepperNavigation();
setDefaultDateAndWeek();
loadOptions()
  .then(loadAvailableWeeks);
