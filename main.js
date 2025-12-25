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
  addWebcamModal
    .querySelector('.modal-overlay')
    .addEventListener('click', () => closeModalFn(addWebcamModal));
  historyModal
    .querySelector('.modal-overlay')
    .addEventListener('click', () => closeModalFn(historyModal));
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
  // Clear existing content
  webcamsGrid.innerHTML = '';

  if (webcams.length === 0) {
    const emptyState = document.createElement('div');
    emptyState.className = 'empty-state';
    emptyState.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
        <circle cx="12" cy="13" r="4"/>
      </svg>
      <h3>No hay webcams configuradas</h3>
      <p>Añade tu primera webcam para comenzar el monitoreo</p>
    `;
    webcamsGrid.appendChild(emptyState);
    return;
  }

  webcams.forEach((webcam) => {
    const latestSnapshot = webcam.snapshots?.[0];
    const imageUrl = latestSnapshot?.s3Url || 'https://via.placeholder.com/400x250?text=No+Image';
    const detectedTime = latestSnapshot?.detectedDatetime || 'Sin detectar';
    const capturedAt = latestSnapshot ? formatDate(new Date(latestSnapshot.capturedAt)) : '--';

    // Create card element
    const card = document.createElement('div');
    card.className = 'webcam-card';
    card.dataset.id = webcam.id;

    // Create image container
    const imageContainer = document.createElement('div');
    imageContainer.className = 'webcam-image-container';
    imageContainer.style.cursor = 'pointer';
    imageContainer.title = 'Ver imagen en grande';
    imageContainer.onclick = () => openLightbox(webcam.id);

    const img = document.createElement('img');
    img.src = imageUrl;
    img.alt = webcam.name;
    img.className = 'webcam-image';
    img.loading = 'lazy';

    const overlay = document.createElement('div');
    overlay.className = 'webcam-overlay';
    const datetime = document.createElement('div');
    datetime.className = 'webcam-datetime';
    datetime.textContent = `📅 ${detectedTime}`;
    overlay.appendChild(datetime);

    imageContainer.appendChild(img);
    imageContainer.appendChild(overlay);

    // Create info section
    const info = document.createElement('div');
    info.className = 'webcam-info';

    // Header
    const header = document.createElement('div');
    header.className = 'webcam-header';
    const name = document.createElement('h3');
    name.className = 'webcam-name';
    name.textContent = webcam.name;
    const status = document.createElement('span');
    status.className = 'webcam-status';
    status.innerHTML = '<span class="status-dot"></span>Activa';
    header.appendChild(name);
    header.appendChild(status);

    // Meta
    const meta = document.createElement('div');
    meta.className = 'webcam-meta';

    const metaItem1 = document.createElement('div');
    metaItem1.className = 'webcam-meta-item';
    metaItem1.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <circle cx="12" cy="12" r="10"/>
        <polyline points="12 6 12 12 16 14"/>
      </svg>
    `;
    const refreshText = document.createTextNode(`${Math.floor(webcam.refreshRate / 60)} min`);
    metaItem1.appendChild(refreshText);

    const metaItem2 = document.createElement('div');
    metaItem2.className = 'webcam-meta-item';
    metaItem2.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
        <line x1="16" y1="2" x2="16" y2="6"/>
        <line x1="8" y1="2" x2="8" y2="6"/>
        <line x1="3" y1="10" x2="21" y2="10"/>
      </svg>
    `;
    const capturedText = document.createTextNode(capturedAt);
    metaItem2.appendChild(capturedText);

    meta.appendChild(metaItem1);
    meta.appendChild(metaItem2);

    // Actions
    const actions = document.createElement('div');
    actions.className = 'webcam-actions';

    const captureBtn = document.createElement('button');
    captureBtn.className = 'btn btn-secondary btn-small';
    captureBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
        <circle cx="12" cy="13" r="4"/>
      </svg>
      Capturar
    `;
    captureBtn.onclick = () => captureSnapshot(webcam.id);

    const historyBtn = document.createElement('button');
    historyBtn.className = 'btn btn-primary btn-small';
    historyBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <polyline points="1 4 1 10 7 10"/>
        <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
      </svg>
      Historial
    `;
    historyBtn.onclick = () => showHistory(webcam.id, webcam.name);

    actions.appendChild(captureBtn);
    actions.appendChild(historyBtn);

    // Assemble info section
    info.appendChild(header);
    info.appendChild(meta);
    info.appendChild(actions);

    // Assemble card
    card.appendChild(imageContainer);
    card.appendChild(info);

    webcamsGrid.appendChild(card);
  });
}

// Update Stats
function updateStats() {
  totalWebcamsEl.textContent = webcams.length;

  const totalSnaps = webcams.reduce((sum, w) => sum + (w.snapshots?.length || 0), 0);
  totalSnapshotsEl.textContent = totalSnaps;

  const now = new Date();
  lastUpdateEl.textContent = now.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });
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

// Note: showHistory function is defined later in the file (line ~375) with full history viewer implementation

// Auto Refresh with smart polling
let refreshInterval = null;
let lastWebcamsHash = null;

function startAutoRefresh() {
  // Clear existing interval if any
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }

  // Refresh every 5 minutes when tab is active
  refreshInterval = setInterval(
    async () => {
      // Only refresh if tab is visible
      if (document.hidden) {
        return;
      }

      try {
        // Check if there are updates before full reload
        const response = await fetch(`${API_BASE}/webcams`);
        const newWebcams = await response.json();

        // Create a simple hash of webcam states
        const newHash = createWebcamsHash(newWebcams);

        // Only update UI if there are changes
        if (newHash !== lastWebcamsHash) {
          webcams = newWebcams;
          renderWebcams();
          updateStats();
          lastWebcamsHash = newHash;
        }
      } catch (error) {
        console.error('Auto-refresh error:', error);
      }
    },
    5 * 60 * 1000
  );

  // Initialize hash on first load
  lastWebcamsHash = createWebcamsHash(webcams);
}

// Create a simple hash of webcam states to detect changes
function createWebcamsHash(webcamsList) {
  return webcamsList
    .map((w) => {
      const latestSnapshot = w.snapshots?.[0];
      return `${w.id}-${latestSnapshot?.capturedAt || 'none'}`;
    })
    .join('|');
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
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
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

// History Viewer Logic
const historyViewer = document.getElementById('historyViewer');
const hvWebcamName = document.getElementById('hvWebcamName');
const hvDatetime = document.getElementById('hvDatetime');
const hvImage = document.getElementById('hvImage');
const hvTimeline = document.getElementById('hvTimeline');
const hvPrevBtn = document.getElementById('hvPrev');
const hvNextBtn = document.getElementById('hvNext');
const hvCloseBtn = document.getElementById('hvClose');

let currentHistorySnapshots = [];
let currentHistoryIndex = 0;

// Open History Viewer
window.showHistory = async function (webcamId, webcamName) {
  try {
    showLoading(`Cargando historial de ${webcamName}...`);

    // Fetch generic history (adjust limit as needed)
    const response = await fetch(`${API_BASE}/webcams/${webcamId}/history?limit=50`);
    const data = await response.json();

    if (!data.snapshots || data.snapshots.length === 0) {
      showError('No hay historial disponible para esta webcam');
      return;
    }

    currentHistorySnapshots = data.snapshots;
    currentHistoryIndex = 0; // Start with the latest

    // Setup UI
    hvWebcamName.textContent = webcamName;
    updateHistoryView();
    renderTimeline();

    // Show Viewer
    historyViewer.classList.add('active');
    document.body.style.overflow = 'hidden';
  } catch (error) {
    console.error('Error loading history:', error);
    showError('Error al cargar el historial');
  }
};

// Close Viewer
function closeHistoryViewer() {
  historyViewer.classList.remove('active');
  document.body.style.overflow = '';
}

// Update Main View
function updateHistoryView() {
  const snapshot = currentHistorySnapshots[currentHistoryIndex];
  if (!snapshot) return;

  // Image
  // Use a placeholder or low-res if needed, here just switching src
  hvImage.style.opacity = '0.5'; // Visual feedback for loading

  const img = new Image();
  img.src = snapshot.s3Url;
  img.onload = () => {
    hvImage.src = snapshot.s3Url;
    hvImage.style.opacity = '1';
  };

  // Metadata
  const date = new Date(snapshot.capturedAt);
  const timeStr = formatDate(date);
  const detected = snapshot.detectedDatetime ? ` • 🕒 ${snapshot.detectedDatetime}` : '';
  hvDatetime.textContent = `${timeStr}${detected}`;

  // Update Timeline Active State
  updateTimelineActiveState();
}

// Render Timeline
function renderTimeline() {
  hvTimeline.innerHTML = '';

  currentHistorySnapshots.forEach((snap, index) => {
    const date = new Date(snap.capturedAt);
    const timeShort = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

    const point = document.createElement('div');
    point.className = index === 0 ? 'hv-point active' : 'hv-point';
    point.dataset.index = index;
    point.dataset.time = timeShort;
    point.onclick = () => jumpToHistoryIndex(index);

    hvTimeline.appendChild(point);
  });
}

// Update Active Point in Timeline
function updateTimelineActiveState() {
  const points = hvTimeline.querySelectorAll('.hv-point');
  points.forEach((p, i) => {
    if (i === currentHistoryIndex) {
      p.classList.add('active');
      // Auto-scroll timeline to keep active point in view
      p.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    } else {
      p.classList.remove('active');
    }
  });
}

// Jump to specific index
window.jumpToHistoryIndex = function (index) {
  currentHistoryIndex = index;
  updateHistoryView();
};

// Navigation
function navigateHistory(direction) {
  const newIndex = currentHistoryIndex + direction;
  if (newIndex >= 0 && newIndex < currentHistorySnapshots.length) {
    currentHistoryIndex = newIndex;
    updateHistoryView();
  }
}

// Event Listeners for Viewer
if (historyViewer) {
  hvCloseBtn.addEventListener('click', closeHistoryViewer);

  hvPrevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navigateHistory(1); // Older (because index 0 is newest)
  });

  hvNextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navigateHistory(-1); // Newer
  });

  // Keyboard Support
  document.addEventListener('keydown', (e) => {
    if (!historyViewer.classList.contains('active')) return;

    if (e.key === 'ArrowLeft') navigateHistory(1); // Go back in time (older)
    if (e.key === 'ArrowRight') navigateHistory(-1); // Go forward in time (newer)

    // New keys for switching webcams
    if (e.key === 'ArrowUp') switchWebcam(1); // Next Webcam
    if (e.key === 'ArrowDown') switchWebcam(-1); // Prev Webcam

    if (e.key === 'Escape') closeHistoryViewer();
  });

  // Mouse Wheel Support (Debounced)
  let wheelTimeout;
  historyViewer.addEventListener(
    'wheel',
    (e) => {
      // Prevent default scrolling only if we are handling the switch
      // However, historyViewer might have its own scrollable content.
      // Assuming the viewer handles webcam switching as a primary action when not zooming.
      // For this context, standard scroll switches cams.

      if (wheelTimeout) return;

      wheelTimeout = setTimeout(() => {
        wheelTimeout = null;
      }, 500); // 500ms debounce to prevent rapid switching

      if (e.deltaY > 0) {
        // Scroll Down -> Next Webcam
        switchWebcam(1);
      } else if (e.deltaY < 0) {
        // Scroll Up -> Prev Webcam
        switchWebcam(-1);
      }
    },
    { passive: true }
  );

  // Swipe Support (Touch)
  // Swipe Support (Touch)
  let touchStartX = 0;
  let touchStartY = 0;
  let touchEndX = 0;
  let touchEndY = 0;
  const swipeThreshold = 50;

  const imageWrapper = document.getElementById('hvImageWrapper');

  imageWrapper.addEventListener(
    'touchstart',
    (e) => {
      touchStartX = e.changedTouches[0].screenX;
      touchStartY = e.changedTouches[0].screenY;
    },
    { passive: true }
  );

  imageWrapper.addEventListener(
    'touchend',
    (e) => {
      touchEndX = e.changedTouches[0].screenX;
      touchEndY = e.changedTouches[0].screenY;
      handleSwipe();
    },
    { passive: true }
  );

  function handleSwipe() {
    const diffX = touchStartX - touchEndX;
    const diffY = touchStartY - touchEndY;

    // Determine swipe direction logic (Horizontal vs Vertical)
    if (Math.abs(diffX) > Math.abs(diffY)) {
      // Horizontal Swipe -> Timeline Navigation
      if (Math.abs(diffX) > swipeThreshold) {
        if (diffX > 0) {
          // Swiped Left -> Go Newer (Next History)
          navigateHistory(-1);
        } else {
          // Swiped Right -> Go Older (Prev History)
          navigateHistory(1);
        }
      }
    } else {
      // Vertical Swipe -> Switch Webcam
      if (Math.abs(diffY) > swipeThreshold) {
        if (diffY > 0) {
          // Swiped Up -> Next Webcam
          switchWebcam(1);
        } else {
          // Swiped Down -> Prev Webcam
          switchWebcam(-1);
        }
      }
    }
  }

  function switchWebcam(direction) {
    if (!currentWebcamId || webcams.length === 0) return;

    const currentIndex = webcams.findIndex((w) => w.id === currentWebcamId);
    if (currentIndex === -1) return;

    let newIndex = currentIndex + direction;

    // Cyclic navigation
    if (newIndex < 0) {
      newIndex = webcams.length - 1;
    } else if (newIndex >= webcams.length) {
      newIndex = 0;
    }

    const nextWebcam = webcams[newIndex];
    if (nextWebcam) {
      showHistory(nextWebcam.id, nextWebcam.name);
    }
  }
}

// Re-mapping Open Lightbox to just open History for that cam
window.openLightbox = function (webcamId) {
  const webcam = webcams.find((w) => w.id === webcamId);
  if (webcam) {
    showHistory(webcamId, webcam.name);
  }
};

function closeLightbox() {
  // Deprecated
  // lightbox.classList.remove('active');
}

function updateLightbox() {
  // Deprecated
}

function navigateLightbox(direction) {
  // Deprecated
}

// Lightbox Event Listeners

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  // DOM is already loaded
  init();
}
