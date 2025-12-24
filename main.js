// API Configuration
const API_BASE = '/api';

// State
let webcams = [];
let currentWebcamId = null;

// DOM Elements
const webcamsGrid = document.getElementById('webcamsGrid');
const addWebcamBtn = document.getElementById('addWebcamBtn');
const addWebcamModal = document.getElementById('addWebcamModal');
const addWebcamForm = document.getElementById('addWebcamForm');
const closeModal = document.getElementById('closeModal');
const cancelBtn = document.getElementById('cancelBtn');
const historyModal = document.getElementById('historyModal');
const closeHistoryModal = document.getElementById('closeHistoryModal');
const totalWebcamsEl = document.getElementById('totalWebcams');
const totalSnapshotsEl = document.getElementById('totalSnapshots');
const lastUpdateEl = document.getElementById('lastUpdate');

// Initialize
async function init() {
  await loadWebcams();
  setupEventListeners();
  startAutoRefresh();
}

// Event Listeners
function setupEventListeners() {
  addWebcamBtn.addEventListener('click', () => openModal(addWebcamModal));
  closeModal.addEventListener('click', () => closeModalFn(addWebcamModal));
  cancelBtn.addEventListener('click', () => closeModalFn(addWebcamModal));
  closeHistoryModal.addEventListener('click', () => closeModalFn(historyModal));
  addWebcamForm.addEventListener('submit', handleAddWebcam);

  // Close modal on overlay click
  addWebcamModal.querySelector('.modal-overlay').addEventListener('click', () => closeModalFn(addWebcamModal));
  historyModal.querySelector('.modal-overlay').addEventListener('click', () => closeModalFn(historyModal));
}

// Modal Functions
function openModal(modal) {
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeModalFn(modal) {
  modal.classList.remove('active');
  document.body.style.overflow = '';
}

// Load Webcams
async function loadWebcams() {
  try {
    const response = await fetch(`${API_BASE}/webcams`);
    webcams = await response.json();
    renderWebcams();
    updateStats();
  } catch (error) {
    console.error('Error loading webcams:', error);
    showError('Error al cargar las webcams');
  }
}

// Render Webcams
function renderWebcams() {
  if (webcams.length === 0) {
    webcamsGrid.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
          <circle cx="12" cy="13" r="4"/>
        </svg>
        <h3>No hay webcams configuradas</h3>
        <p>Añade tu primera webcam para comenzar el monitoreo</p>
      </div>
    `;
    return;
  }

  webcamsGrid.innerHTML = webcams.map(webcam => {
    const latestSnapshot = webcam.snapshots?.[0];
    const imageUrl = latestSnapshot?.s3Url || 'https://via.placeholder.com/400x250?text=No+Image';
    const detectedTime = latestSnapshot?.detectedDatetime || 'Sin detectar';
    const capturedAt = latestSnapshot ? formatDate(new Date(latestSnapshot.capturedAt)) : '--';

    return `
      <div class="webcam-card" data-id="${webcam.id}">
        <div class="webcam-image-container">
          <img src="${imageUrl}" alt="${webcam.name}" class="webcam-image" loading="lazy">
          <div class="webcam-overlay">
            <div class="webcam-datetime">📅 ${detectedTime}</div>
          </div>
        </div>
        <div class="webcam-info">
          <div class="webcam-header">
            <h3 class="webcam-name">${webcam.name}</h3>
            <span class="webcam-status">
              <span class="status-dot"></span>
              Activa
            </span>
          </div>
          <div class="webcam-meta">
            <div class="webcam-meta-item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
              ${Math.floor(webcam.refreshRate / 60)} min
            </div>
            <div class="webcam-meta-item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              ${capturedAt}
            </div>
          </div>
          <div class="webcam-actions">
            <button class="btn btn-secondary btn-small" onclick="captureSnapshot('${webcam.id}')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
              Capturar
            </button>
            <button class="btn btn-primary btn-small" onclick="showHistory('${webcam.id}', '${webcam.name}')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <polyline points="1 4 1 10 7 10"/>
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
              </svg>
              Historial
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Update Stats
function updateStats() {
  totalWebcamsEl.textContent = webcams.length;

  const totalSnaps = webcams.reduce((sum, w) => sum + (w.snapshots?.length || 0), 0);
  totalSnapshotsEl.textContent = totalSnaps;

  const now = new Date();
  lastUpdateEl.textContent = now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

// Add Webcam
async function handleAddWebcam(e) {
  e.preventDefault();

  const name = document.getElementById('webcamName').value;
  const url = document.getElementById('webcamUrl').value;
  const refreshRate = parseInt(document.getElementById('refreshRate').value);

  try {
    const response = await fetch(`${API_BASE}/webcams`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, url, refreshRate }),
    });

    if (response.ok) {
      closeModalFn(addWebcamModal);
      addWebcamForm.reset();
      await loadWebcams();
      showSuccess('Webcam añadida correctamente');
    } else {
      throw new Error('Error al añadir webcam');
    }
  } catch (error) {
    console.error('Error:', error);
    showError('Error al añadir la webcam');
  }
}

// Capture Snapshot
window.captureSnapshot = async function (webcamId) {
  try {
    showLoading(`Capturando imagen...`);

    const response = await fetch(`${API_BASE}/webcams/${webcamId}/capture`, {
      method: 'POST',
    });

    if (response.ok) {
      await loadWebcams();
      showSuccess('Imagen capturada y guardada en S3');
    } else {
      throw new Error('Error al capturar imagen');
    }
  } catch (error) {
    console.error('Error:', error);
    showError('Error al capturar la imagen');
  }
};

// Show History
window.showHistory = async function (webcamId, webcamName) {
  currentWebcamId = webcamId;
  document.getElementById('historyTitle').textContent = `Historial - ${webcamName}`;

  try {
    const response = await fetch(`${API_BASE}/webcams/${webcamId}/history?limit=20`);
    const data = await response.json();

    renderHistory(data.snapshots);
    openModal(historyModal);
  } catch (error) {
    console.error('Error:', error);
    showError('Error al cargar el historial');
  }
};

// Render History
function renderHistory(snapshots) {
  const timeline = document.getElementById('historyTimeline');

  if (snapshots.length === 0) {
    timeline.innerHTML = `
      <div class="empty-state">
        <p>No hay capturas en el historial</p>
      </div>
    `;
    return;
  }

  timeline.innerHTML = snapshots.map(snapshot => `
    <div class="history-item" onclick="window.open('${snapshot.s3Url}', '_blank')">
      <img src="${snapshot.s3Url}" alt="Snapshot" class="history-thumbnail">
      <div class="history-details">
        <div class="history-time">
          📅 ${formatDate(new Date(snapshot.capturedAt))}
        </div>
        ${snapshot.detectedDatetime ? `
          <div class="history-detected">
            🤖 Detectado: ${snapshot.detectedDatetime}
          </div>
        ` : ''}
        <div class="history-meta">
          ${snapshot.width}x${snapshot.height} · ${formatBytes(snapshot.fileSize)}
        </div>
      </div>
    </div>
  `).join('');
}

// Auto Refresh
function startAutoRefresh() {
  // Refresh every 5 minutes
  setInterval(() => {
    loadWebcams();
  }, 5 * 60 * 1000);
}

// Utility Functions
function formatDate(date) {
  return date.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function showSuccess(message) {
  // Simple console log for now, can be replaced with toast notification
  console.log('✅', message);
  alert(message);
}

function showError(message) {
  console.error('❌', message);
  alert(message);
}

function showLoading(message) {
  console.log('⏳', message);
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  // DOM is already loaded
  init();
}
