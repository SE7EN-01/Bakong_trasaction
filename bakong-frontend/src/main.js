import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import axios from 'axios';
import QRCode from 'qrcode';
import Swal from 'sweetalert2';

// Build the App Layout
const app = document.getElementById('app');

// 1. Navigation Bar
const navbarHtml = `
  <nav class="navbar navbar-expand-lg navbar-dark bg-primary">
    <div class="container">
      <a class="navbar-brand" href="/" data-link>Bakong Integration</a>
      <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav">
        <span class="navbar-toggler-icon"></span>
      </button>
      <div class="collapse navbar-collapse" id="navbarNav">
        <ul class="navbar-nav">
          <li class="nav-item">
            <a class="nav-link" href="/set-payment" data-link>Set Payment</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/qrcode" data-link>View QR Code</a>
          </li>
        </ul>
      </div>
    </div>
  </nav>
  <div class="container mt-4" id="view-container"></div>
`;

app.innerHTML = navbarHtml;
const viewContainer = document.getElementById('view-container');

// 2. Views (Pages)
const HomeView = `
  <div class="p-5 mb-4 bg-light rounded-3 shadow-sm border">
    <div class="container-fluid py-5">
      <h1 class="display-5 fw-bold">Bakong KHQR Integration</h1>
      <p class="col-md-8 fs-4">
        Welcome to the demo frontend for Bakong KHQR. This application interacts with the backend to configure checkout amounts and generate KHQR codes for payments.
      </p>
      <div class="d-flex gap-3 mt-4">
        <a href="/set-payment" class="btn btn-primary btn-lg" data-link>Set Payment</a>
        <a href="/qrcode" class="btn btn-outline-secondary btn-lg" data-link>View QR Code</a>
      </div>
    </div>
  </div>
`;

const SetPaymentView = `
  <div class="row justify-content-center">
    <div class="col-md-6">
      <div class="card shadow-sm">
        <div class="card-header bg-primary text-white">
          <h4 class="card-title mb-0">Set Payment Info</h4>
        </div>
        <div class="card-body">
          <div id="message" style="display: none;" class="alert" role="alert"></div>
          
          <form id="paymentForm">
            <div class="mb-3">
              <label class="form-label">Amount</label>
              <input type="number" step="0.01" class="form-control form-control-lg" id="priceInput" required placeholder="" />
            </div>
            <div class="mb-3">
              <label class="form-label">Currency</label>
              <select class="form-select form-select-lg" id="currencyInput">
                <option value="USD">USD</option>
                <option value="KHR">KHR</option>
              </select>
            </div>
            <div class="d-grid mt-4">
              <button type="submit" class="btn btn-primary btn-lg" id="submitBtn">
                Save & Generate QR
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
`;

const QRCodeView = `
  <div class="row justify-content-center text-center">
    <div class="col-md-6 col-lg-5">
      <div class="card shadow border-0">
        <div class="card-header bg-danger text-white py-3">
          <h4 class="card-title mb-0">KHQR Payment</h4>
        </div>
        <div class="card-body p-5">
          <div id="loadingBox" class="my-5">
            <div class="spinner-border text-danger" role="status" style="width: 3rem; height: 3rem;">
              <span class="visually-hidden">Loading...</span>
            </div>
            <p class="mt-3 fs-5">Generating KHQR...</p>
          </div>
          
          <div id="errorBox" class="alert alert-danger" role="alert" style="display: none;"></div>

          <div id="contentBox" style="display: none;">
            <div class="mb-4">
              <h2 class="display-4 fw-bold text-danger mb-0" id="amountDisplay"></h2>
            </div>
            
            <div class="bg-white p-3 d-inline-block rounded border shadow-sm mb-4">
              <canvas id="qrCanvas"></canvas>
            </div>
            
            <p class="text-muted small mb-2">Scan this QR Code with any supported banking app</p>
            <code class="d-block bg-light p-2 rounded text-truncate border mb-4" id="md5Display"></code>

            <div class="d-grid gap-2">
              <button id="refreshBtn" class="btn btn-outline-secondary">
                Refresh QR Code
              </button>
              <button id="simulateBtn" class="btn btn-success mt-2">
                Simulate Payment (Telegram)
              </button>
              <a href="/set-payment" class="btn btn-link mt-2 text-decoration-none" data-link>
                Change Amount
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
`;

// 3. Logic Binder functions
function mountSetPayment() {
  const priceInput = document.getElementById('priceInput');
  const currencyInput = document.getElementById('currencyInput');
  const paymentForm = document.getElementById('paymentForm');
  const submitBtn = document.getElementById('submitBtn');
  const messageBox = document.getElementById('message');

  axios.get('/api/config').then(res => {
    if (res.data) {
      if (res.data.price) priceInput.value = res.data.price;
      if (res.data.currency) currencyInput.value = res.data.currency;
    }
  }).catch(console.error);

  function showMessage(type, text) {
    messageBox.style.display = 'block';
    messageBox.className = `alert alert-${type}`;
    messageBox.innerText = text;
  }

  paymentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    submitBtn.innerText = 'Saving...';
    messageBox.style.display = 'none';

    try {
      await axios.post('/api/config', {
        price: priceInput.value,
        currency: currencyInput.value
      });
      showMessage('success', 'Payment configured successfully!');
      setTimeout(() => {
        navigateTo('/qrcode');
      }, 0);
    } catch (error) {
      showMessage('danger', 'Error setting payment config.');
      submitBtn.disabled = false;
      submitBtn.innerText = 'Save & Generate QR';
    }
  });
}

function mountQRCode() {
  const loadingBox = document.getElementById('loadingBox');
  const errorBox = document.getElementById('errorBox');
  const contentBox = document.getElementById('contentBox');

  const amountDisplay = document.getElementById('amountDisplay');
  const qrCanvas = document.getElementById('qrCanvas');
  const md5Display = document.getElementById('md5Display');

  let currentQrData = null;
  let checkInterval = null;

  function stopChecking() {
    if (checkInterval) {
      clearInterval(checkInterval);
      checkInterval = null;
    }
  }

  async function fetchQRCodeData() {
    loadingBox.style.display = 'block';
    errorBox.style.display = 'none';
    contentBox.style.display = 'none';

    try {
      const res = await axios.get('/api/generate-khqr');
      const data = res.data;
      currentQrData = data;

      amountDisplay.innerText = `${Number(data.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })} ${data.currency}`;
      md5Display.innerText = `MD5: ${data.md5}`;

      await QRCode.toCanvas(qrCanvas, data.qrData, {
        width: 280,
        margin: 1,
        errorCorrectionLevel: 'H'
      });

      loadingBox.style.display = 'none';
      contentBox.style.display = 'block';

      // Start checking for payment
      stopChecking();
      checkInterval = setInterval(() => checkPaymentStatus(data), 3000);

    } catch (err) {
      console.error("Error fetching QR Code", err);
      loadingBox.style.display = 'none';
      errorBox.style.display = 'block';
      errorBox.innerText = "Failed to generate QR code. Ensure the backend is running properly.";
    }
  }

  async function checkPaymentStatus(data) {
    try {
      const res = await axios.post('/api/check-payment', { md5: data.md5 });
      if (res.data.status === 'PAID') {
        stopChecking();

        // Show Success Alert
        Swal.fire({
          icon: 'success',
          title: 'Payment Received!',
          text: `Successfully received ${data.amount} ${data.currency}`,
          confirmButtonText: 'OK',
          allowOutsideClick: false
        }).then(() => {
          // Navigate back to home or set payment
          navigateTo('/');
        });
      }
    } catch (err) {
      console.error('Error checking payment:', err);
    }
  }

  document.getElementById('refreshBtn').addEventListener('click', fetchQRCodeData);

  document.getElementById('simulateBtn').addEventListener('click', async () => {
    if (!currentQrData) return;
    try {
      const currentDate = new Date();
      const formattedDate = currentDate.toLocaleDateString('en-GB'); // DD/MM/YYYY
      const formattedTime = currentDate.toLocaleTimeString('en-US'); // HH:MM:SS AM/PM

      const detailMsg = `💰 <b>SIMULATED MOCK PAYMENT</b> 💰\n\n` +
        `👤 <b>Name:</b> Mock Tester\n` +
        `🏦 <b>Account:</b> mock_user@bank\n` +
        `💵 <b>Amount:</b> ${currentQrData.amount} ${currentQrData.currency}\n` +
        `🔖 <b>MD5:</b> <code>${currentQrData.md5}</code>\n` +
        `📅 <b>Date:</b> ${formattedDate}\n` +
        `⏰ <b>Time:</b> ${formattedTime}\n\n` +
        `🎉 <i>Simulation created by user click.</i>`;

      await axios.post('/api/notify-telegram', {
        message: detailMsg
      });
      Swal.fire('Success', 'Mock payment notification sent to Telegram!', 'success');
    } catch (err) {
      Swal.fire('Error', 'Failed to send telegram notification.', 'error');
    }
  });

  fetchQRCodeData();

  // cleanup interval when leaving
  return stopChecking;
}

// 4. Simple Router
const routes = {
  '/': { html: HomeView, mount: () => { } },
  '/set-payment': { html: SetPaymentView, mount: mountSetPayment },
  '/qrcode': { html: QRCodeView, mount: mountQRCode }
};

let currentCleanup = null;

function router() {
  let path = window.location.pathname;
  if (!routes[path]) {
    path = '/';
    window.history.replaceState(null, '', path);
  }

  // Call cleanup from previous route if exists
  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }

  viewContainer.innerHTML = routes[path].html;

  // mount can return a cleanup function
  currentCleanup = routes[path].mount();
}

function navigateTo(url) {
  window.history.pushState(null, null, url);
  router();
}

// Map link clicks to router
document.body.addEventListener("click", e => {
  if (e.target.matches("[data-link]")) {
    e.preventDefault();
    navigateTo(e.target.getAttribute('href'));
  }
});

// Map browser back/forward buttons
window.addEventListener("popstate", router);

// Init
router();
