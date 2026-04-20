/* ============================================================
   sim.js — Wokwi Circuit Simulator (Firebase ↔ Web)
   Giả lập ESP32 đọc cảm biến & phản hồi lệnh từ Firebase
   ============================================================ */

let simAutoInterval = null;
let simLedBright   = 80;
let simPumpPower   = 60;
let simFanSpeed    = 50;
let simLedOn = false, simPumpOn = false, simFanOn = false;

/* ── Serial Monitor log ─────────────────────────────────── */
function simLog(msg) {
  const el = document.getElementById('sim-log-content');
  if (!el) return;
  const now = new Date();
  const ts = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
  const line = document.createElement('div');
  line.className = 'sim-log-line';
  line.innerHTML = `<span class="sim-log-ts">[${ts}]</span> ${msg}`;
  el.insertBefore(line, el.firstChild);
  // Giới hạn 30 dòng
  while (el.children.length > 30) el.removeChild(el.lastChild);
}

/* ── Cập nhật LED wokwi-element + dot trạng thái ────────── */
function updateSimLed(ledId, dotId, labelId, isOn, pct, hexColor) {
  const led = document.getElementById(ledId);
  if (led) led.setAttribute('value', isOn ? (pct / 100).toFixed(2) : '0');

  const dot = document.getElementById(dotId);
  if (dot) dot.style.background = isOn ? hexColor : '#2a2a3a';
  if (dot) dot.style.boxShadow  = isOn ? `0 0 10px ${hexColor}` : 'none';

  const lbl = document.getElementById(labelId);
  if (lbl) lbl.textContent = isOn ? `Bật · ${pct}%` : 'Tắt';
}

/* ── Lắng nghe Firebase → cập nhật LED trên mạch ────────── */
function initSimDeviceListeners() {
  if (typeof db === 'undefined' || !db) {
    simLog('⚠️ Firebase chưa sẵn sàng, thử lại sau...');
    setTimeout(initSimDeviceListeners, 2000);
    return;
  }

  simLog('✅ Firebase kết nối thành công!');
  simLog('[WiFi] Wokwi-GUEST ✅ Kết nối');
  simLog('[Firebase] ✅ Sign-up ẩn danh thành công');

  // LED plant (GPIO 26)
  db.ref('thietbi/DenLED').on('value', snap => {
    simLedOn = snap.val() === 1;
    updateSimLed('sim-led-plant','sdot-led','slabel-led', simLedOn, simLedBright, '#fbbf24');
    simLog(`💡LED=${simLedOn?'ON':'off'}(${simLedBright}%) 💧PUMP=${simPumpOn?'ON':'off'}(${simPumpPower}%) 🌀FAN=${simFanOn?'ON':'off'}(${simFanSpeed}%)`);
  });
  db.ref('thietbi/DenLED_brightness').on('value', snap => {
    simLedBright = snap.val() ?? 80;
    updateSimLed('sim-led-plant','sdot-led','slabel-led', simLedOn, simLedBright, '#fbbf24');
  });

  // Pump (GPIO 27)
  db.ref('thietbi/MayBom').on('value', snap => {
    simPumpOn = snap.val() === 1;
    updateSimLed('sim-led-pump','sdot-pump','slabel-pump', simPumpOn, simPumpPower, '#38bdf8');
    simLog(`💡LED=${simLedOn?'ON':'off'}(${simLedBright}%) 💧PUMP=${simPumpOn?'ON':'off'}(${simPumpPower}%) 🌀FAN=${simFanOn?'ON':'off'}(${simFanSpeed}%)`);
  });
  db.ref('thietbi/MayBom_power').on('value', snap => {
    simPumpPower = snap.val() ?? 60;
    updateSimLed('sim-led-pump','sdot-pump','slabel-pump', simPumpOn, simPumpPower, '#38bdf8');
  });

  // Fan (GPIO 14)
  db.ref('thietbi/Quat').on('value', snap => {
    simFanOn = snap.val() === 1;
    updateSimLed('sim-led-fan','sdot-fan','slabel-fan', simFanOn, simFanSpeed, '#34d399');
    simLog(`💡LED=${simLedOn?'ON':'off'}(${simLedBright}%) 💧PUMP=${simPumpOn?'ON':'off'}(${simPumpPower}%) 🌀FAN=${simFanOn?'ON':'off'}(${simFanSpeed}%)`);
  });
  db.ref('thietbi/Quat_speed').on('value', snap => {
    simFanSpeed = snap.val() ?? 50;
    updateSimLed('sim-led-fan','sdot-fan','slabel-fan', simFanOn, simFanSpeed, '#34d399');
  });

  // Status LED (GPIO 2) — luôn sáng khi kết nối
  const statusLed = document.getElementById('sim-led-status');
  if (statusLed) statusLed.setAttribute('value', '1');
  const statusDot = document.getElementById('sdot-status');
  if (statusDot) { statusDot.style.background = '#4ade80'; statusDot.style.boxShadow = '0 0 10px #4ade80'; }
  const statusLbl = document.getElementById('slabel-status');
  if (statusLbl) statusLbl.textContent = 'Kết nối ✅';
}

/* ── Đọc giá trị slider → cập nhật component + Firebase ─── */
function simPushToFirebase() {
  if (typeof db === 'undefined' || !db) return;

  const tempVal   = parseFloat(document.getElementById('sim-temp')?.value   ?? 28);
  const airVal    = parseFloat(document.getElementById('sim-airHum')?.value  ?? 60);
  const soilVal   = parseFloat(document.getElementById('sim-soil')?.value    ?? 50);

  // Cập nhật element DHT22
  const dht = document.getElementById('sim-dht22');
  if (dht) {
    dht.setAttribute('temperature', tempVal.toFixed(1));
    dht.setAttribute('humidity',    airVal.toFixed(0));
  }

  // Cập nhật Potentiometer
  const pot = document.getElementById('sim-pot');
  if (pot) pot.setAttribute('value', (soilVal / 100).toFixed(2));

  // Ghi lên Firebase
  db.ref('vuon/Nhietdo').set(parseFloat(tempVal.toFixed(1)));
  db.ref('vuon/DoamKhongKhi').set(parseInt(airVal));
  db.ref('vuon/Doam').set(parseInt(soilVal));

  simLog(`[Sensor] Temp=${tempVal.toFixed(1)}°C  Air=${airVal.toFixed(0)}%  Soil=${soilVal.toFixed(0)}%`);
}

/* ── Loop tự động (giả lập chu kỳ 4s của ESP32) ─────────── */
function startSimAuto() {
  if (simAutoInterval) clearInterval(simAutoInterval);
  simAutoInterval = setInterval(() => {
    if (!document.getElementById('sim-auto')?.checked) return;

    // Dao động nhỏ như cảm biến thật
    const tSlider = document.getElementById('sim-temp');
    const hSlider = document.getElementById('sim-airHum');
    if (tSlider) {
      const noise = (Math.random() - 0.5) * 0.6;
      tSlider.value = Math.min(50, Math.max(10, parseFloat(tSlider.value) + noise)).toFixed(1);
      document.getElementById('sim-temp-val').textContent = parseFloat(tSlider.value).toFixed(1) + '°C';
    }
    if (hSlider) {
      const noise = (Math.random() - 0.5) * 1.5;
      hSlider.value = Math.min(100, Math.max(0, parseFloat(hSlider.value) + noise)).toFixed(0);
      document.getElementById('sim-airHum-val').textContent = parseInt(hSlider.value) + '%';
    }

    simPushToFirebase();
  }, 4000);
}

/* ── Kết nối slider UI ───────────────────────────────────── */
function initSimSliders() {
  const sliders = [
    { id: 'sim-temp',   valId: 'sim-temp-val',   unit: '°C', dec: 1, wokwiAttr: 'temperature', wokwiId: 'sim-dht22' },
    { id: 'sim-airHum', valId: 'sim-airHum-val',  unit: '%',  dec: 0, wokwiAttr: 'humidity',    wokwiId: 'sim-dht22' },
    { id: 'sim-soil',   valId: 'sim-soil-val',    unit: '%',  dec: 0, wokwiAttr: null,           wokwiId: 'sim-pot'   },
  ];

  sliders.forEach(({ id, valId, unit, dec, wokwiAttr, wokwiId }) => {
    const slider = document.getElementById(id);
    const valEl  = document.getElementById(valId);
    if (!slider) return;

    slider.addEventListener('input', () => {
      const v = parseFloat(slider.value);
      if (valEl) valEl.textContent = v.toFixed(dec) + unit;

      // Live update wokwi element while dragging
      const el = document.getElementById(wokwiId);
      if (el && wokwiAttr) {
        el.setAttribute(wokwiAttr, v.toFixed(dec));
      } else if (el && id === 'sim-soil') {
        el.setAttribute('value', (v / 100).toFixed(2));
      }
    });

    slider.addEventListener('change', simPushToFirebase);
  });

  document.getElementById('sim-push-btn')?.addEventListener('click', () => {
    simPushToFirebase();
    // Visual feedback
    const btn = document.getElementById('sim-push-btn');
    if (btn) {
      btn.textContent = '✅ Đã gửi!';
      btn.style.background = 'rgba(74,222,128,0.2)';
      setTimeout(() => { btn.textContent = '🔥 Đẩy lên Firebase'; btn.style.background = ''; }, 1200);
    }
  });
}

/* ── Khởi chạy toàn bộ simulator ────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Chờ Firebase init xong (app.js chạy trước)
  setTimeout(() => {
    initSimDeviceListeners();
    initSimSliders();
    startSimAuto();
    simPushToFirebase(); // gửi giá trị ban đầu ngay
  }, 2000);
});
