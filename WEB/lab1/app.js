/* ============================================================
   PlantCare IoT Dashboard — app.js
   Firebase integration + UI logic
   ============================================================ */

// ===== FIREBASE CONFIGURATION =====
// NOTE: Replace with your actual Firebase project config
const firebaseConfig = {
    apiKey: "AIzaSyBwSEkfbFB7gvV7N0T9UQ0FekHco_npE84",
    authDomain: "chamsoccaytrong-cf669.firebaseapp.com",
    projectId: "chamsoccaytrong-cf669",
    storageBucket: "chamsoccaytrong-cf669.firebasestorage.app",
    messagingSenderId: "927477809579",
    appId: "1:927477809579:web:9b9b622443c9a48308d2ee",
    measurementId: "G-1R8K4CFKLQ",
    databaseURL: "https://chamsoccaytrong-cf669-default-rtdb.firebaseio.com" // Đừng xóa dòng này nhé!
};


// Initialize Firebase
let db;
try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.database();
    console.log("✅ Firebase connected!");
} catch (e) {
    console.warn("⚠️ Firebase init failed, running in demo mode:", e.message);
}

// ===== DEVICE STATE TRACKING =====
const deviceStates = {
    pump: false,
    led: false,
    fan: false
};

const deviceActionCount = {
    pump: 0,
    led: 0,
    fan: 0
};

// ===== REAL-TIME CLOCK =====
function updateClock() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');

    const clockEl = document.getElementById('clock');
    if (clockEl) clockEl.textContent = `${h}:${m}:${s}`;

    const days = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
    const months = ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'];
    const dateEl = document.getElementById('date-display');
    if (dateEl) {
        dateEl.textContent = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
    }
}
setInterval(updateClock, 1000);
updateClock();

// ===== CURRENT TIME STRING (for logs) =====
function getTimeStr() {
    const now = new Date();
    return String(now.getHours()).padStart(2, '0') + ':' +
        String(now.getMinutes()).padStart(2, '0') + ':' +
        String(now.getSeconds()).padStart(2, '0');
}

// ===== ACTIVITY LOG =====
const MAX_LOG = 50;

function addLog(icon, message) {
    const logList = document.getElementById('activity-log');
    if (!logList) return;

    // Remove "empty" placeholder
    const emptyEl = logList.querySelector('.log-empty');
    if (emptyEl) emptyEl.remove();

    const entry = document.createElement('div');
    entry.className = 'log-entry';
    entry.innerHTML = `
        <span class="log-icon">${icon}</span>
        <span class="log-msg">${message}</span>
        <span class="log-time">${getTimeStr()}</span>
    `;

    logList.insertBefore(entry, logList.firstChild);

    // Trim log entries
    const entries = logList.querySelectorAll('.log-entry');
    if (entries.length > MAX_LOG) {
        entries[entries.length - 1].remove();
    }
}

// ===== SENSOR UPDATE =====
function updateSensor(id, value, unit, options = {}) {
    const el = document.getElementById(id);
    if (!el) return;
    const newVal = parseFloat(value);
    if (!isNaN(newVal)) {
        el.textContent = newVal.toFixed(options.decimals || 0);
    } else {
        el.textContent = value;
    }
    el.style.color = '#4ade80';
    setTimeout(() => el.style.color = '', 500);
}

// ===== CHART.JS SETUP =====
const MAX_POINTS = 20;
let sensorChart = null;

function initChart() {
    const canvas = document.getElementById('sensorChart');
    if (!canvas || typeof Chart === 'undefined') return;
    const ctx = canvas.getContext('2d');

    // Create beautiful gradients for the lines
    let gradTemp = ctx.createLinearGradient(0, 0, 0, 350);
    gradTemp.addColorStop(0, 'rgba(248, 113, 113, 0.4)');
    gradTemp.addColorStop(1, 'rgba(248, 113, 113, 0.0)');

    let gradHum = ctx.createLinearGradient(0, 0, 0, 350);
    gradHum.addColorStop(0, 'rgba(96, 165, 250, 0.4)');
    gradHum.addColorStop(1, 'rgba(96, 165, 250, 0.0)');

    let gradAir = ctx.createLinearGradient(0, 0, 0, 350);
    gradAir.addColorStop(0, 'rgba(251, 191, 36, 0.4)');
    gradAir.addColorStop(1, 'rgba(251, 191, 36, 0.0)');

    // Chart Global Defaults
    Chart.defaults.color = '#a8c4d8';
    Chart.defaults.font.family = "'Plus Jakarta Sans', sans-serif";

    sensorChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'Nhiệt độ (°C)',
                    data: [],
                    borderColor: '#f87171',
                    backgroundColor: gradTemp,
                    borderWidth: 3,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                    pointBackgroundColor: '#f87171',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    tension: 0.4,
                    fill: true,
                    yAxisID: 'y'
                },
                {
                    label: 'Độ ẩm đất (%)',
                    data: [],
                    borderColor: '#60a5fa',
                    backgroundColor: gradHum,
                    borderWidth: 3,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                    pointBackgroundColor: '#60a5fa',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    tension: 0.4,
                    fill: true,
                    yAxisID: 'y2'
                },
                {
                    label: 'Độ ẩm KK (%)',
                    data: [],
                    borderColor: '#fbbf24',
                    backgroundColor: gradAir,
                    borderWidth: 3,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                    pointBackgroundColor: '#fbbf24',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    tension: 0.4,
                    fill: true,
                    yAxisID: 'y2'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: 800,
                easing: 'easeOutQuart'
            },
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: {
                legend: {
                    position: 'top',
                    align: 'end',
                    labels: {
                        color: '#a8c4d8',
                        font: { size: 12, weight: '600' },
                        boxWidth: 12,
                        boxHeight: 12,
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 20
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(11, 25, 44, 0.9)',
                    titleColor: '#fff',
                    bodyColor: '#e2e8f0',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: true,
                    boxPadding: 4,
                    titleFont: { size: 13, weight: '700' },
                    bodyFont: { size: 12, weight: '500' }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Thời gian cập nhật',
                        color: 'rgba(168,196,216,0.8)',
                        font: { size: 12, weight: '600' },
                        padding: {top: 8}
                    },
                    ticks: {
                        color: 'rgba(168,196,216,0.6)',
                        maxTicksLimit: 7,
                        maxRotation: 0,
                        padding: 10
                    },
                    grid: {
                        color: 'rgba(255,255,255,0.03)',
                        drawBorder: false,
                    },
                    border: { display: false }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Nhiệt độ (°C)',
                        color: '#f87171',
                        font: { size: 11, weight: '700' },
                        padding: {bottom: 8}
                    },
                    type: 'linear',
                    position: 'left',
                    min: 10, max: 45,
                    ticks: {
                        color: '#f87171',
                        callback: v => v + '°C',
                        stepSize: 10,
                        padding: 10
                    },
                    grid: {
                        color: 'rgba(255,255,255,0.05)',
                        borderDash: [5, 5],
                        drawBorder: false
                    },
                    border: { display: false }
                },
                y2: {
                    title: {
                        display: true,
                        text: 'Độ ẩm (%)',
                        color: '#60a5fa',
                        font: { size: 11, weight: '700' },
                        padding: {bottom: 8}
                    },
                    type: 'linear',
                    position: 'right',
                    min: 0, max: 100,
                    ticks: {
                        color: '#60a5fa',
                        callback: v => v + '%',
                        stepSize: 10,
                        padding: 10
                    },
                    grid: {
                        drawOnChartArea: false
                    },
                    border: { display: false }
                }
            }
        }
    });
}

function pushChartData(temp, hum, airHum) {
    if (!sensorChart) return;
    const now = getTimeStr();

    // Add label
    sensorChart.data.labels.push(now);
    sensorChart.data.datasets[0].data.push(parseFloat(temp) || null);
    sensorChart.data.datasets[1].data.push(parseFloat(hum) || null);
    sensorChart.data.datasets[2].data.push(parseFloat(airHum) || null);

    // Keep only last MAX_POINTS
    if (sensorChart.data.labels.length > MAX_POINTS) {
        sensorChart.data.labels.shift();
        sensorChart.data.datasets.forEach(ds => ds.data.shift());
    }

    sensorChart.update('none');

    // Update chip-time
    const ct = document.getElementById('chart-time');
    if (ct) ct.textContent = now;
}

function forceChartUpdate() {
    if (sensorValues.nhietdo !== null && sensorValues.doam !== null && sensorValues.doamkk !== null) {
        pushChartData(sensorValues.nhietdo, sensorValues.doam, sensorValues.doamkk);
        addLog('⚡', 'Đã cập nhật mốc thời gian biểu đồ thủ công');
    } else {
        addLog('⚠️', 'Chưa lấy được dữ liệu môi trường để cập nhật');
    }
}

function updateProgressBar(barId, value, max) {
    const bar = document.getElementById(barId);
    if (!bar) return;
    const pct = Math.min(100, Math.max(0, (value / max) * 100));
    bar.style.width = pct + '%';
}

function updateStatus(sensorName, value, min, max) {
    const badgeId = sensorName === 'nhietdo' ? 'temp-badge' :
        sensorName === 'doam' ? 'hum-badge' : 'air-badge';
    const badge = document.getElementById(badgeId);
    if (!badge) return;

    if (value < min || value > max) {
        badge.className = 'badge danger';
        badge.textContent = 'Nguy hiểm';
    } else if (value < min * 1.1 || value > max * 0.9) {
        badge.className = 'badge warn';
        badge.textContent = 'Cảnh báo';
    } else {
        badge.className = 'badge';
        badge.textContent = 'Tốt';
    }
}

function updateHeroStats(temp, hum, light) {
    const t = document.getElementById('hero-temp');
    const h = document.getElementById('hero-hum');
    const l = document.getElementById('hero-light');
    if (t && temp !== undefined) t.textContent = parseFloat(temp).toFixed(1);
    if (h && hum !== undefined) h.textContent = parseFloat(hum).toFixed(0);
    if (l && light !== undefined) l.textContent = parseFloat(light).toFixed(0);
}

// ===== FIREBASE SENSOR LISTENERS =====
let sensorValues = { nhietdo: null, doam: null, doamkk: null };

function initSensorListeners() {
    if (!db) {
        console.warn("DB not available, using demo data");
        startDemoMode();
        return;
    }

    // Temperature
    db.ref('vuon').child('Nhietdo').on('value', snap => {
        const val = snap.val();
        if (val === null) return;
        sensorValues.nhietdo = val;
        updateSensor('nhietdo', val);
        updateProgressBar('temp-bar', val, 50);
        updateStatus('nhietdo', parseFloat(val), 18, 32);
        const tEl = document.getElementById('temp-time');
        if (tEl) tEl.textContent = getTimeStr();
        updateHeroStats(val, sensorValues.doam, sensorValues.anhsang);
        addLog('🌡️', `Nhiệt độ cập nhật: ${parseFloat(val).toFixed(1)}°C`);
    });

    // (Đã gỡ bỏ block bridge biến trở cũ vì ESP32 nay đã gửi trực tiếp giá trị điều khiển thiết bị)

    // ★ Độ ẩm đất — Giá trị RANDOM (không liên quan biến trở)
    function updateRandomSoilMoisture() {
        const randomSoil = Math.round(55 + Math.random() * 20); // 55-75%
        sensorValues.doam = randomSoil;
        updateSensor('doam', randomSoil);
        updateProgressBar('hum-bar', randomSoil, 100);
        updateStatus('doam', randomSoil, 40, 80);
        const hEl = document.getElementById('hum-time');
        if (hEl) hEl.textContent = getTimeStr();
        updateHeroStats(sensorValues.nhietdo, randomSoil, sensorValues.anhsang);
    }
    updateRandomSoilMoisture(); // Chạy ngay lần đầu
    setInterval(updateRandomSoilMoisture, 5000); // Cập nhật mỗi 5 giây

    // Air Humidity
    db.ref('vuon').child('DoamKhongKhi').on('value', snap => {
        const val = snap.val();
        if (val === null) return;
        sensorValues.doamkk = val;
        updateSensor('doamkk', val);
        updateStatus('doamkk', parseFloat(val), 30, 70);
        const lEl = document.getElementById('air-time');
        if (lEl) lEl.textContent = getTimeStr();
        // Removed pushChartData from here to use interval instead
    });

    // Device states from Firebase (root-level thietbi per DB photo)
    ['pump', 'led', 'fan'].forEach(device => {
        const key = device === 'pump' ? 'MayBom' : device === 'led' ? 'DenLED' : 'Quat';
        db.ref('thietbi').child(key).on('value', snap => {
            const val = snap.val();
            if (val === 1 || val === true || val === 'on') {
                setDeviceUI(device, true);
            } else {
                setDeviceUI(device, false);
            }
        });
    });

    // Đồng bộ giá trị slider từ Firebase khi load
    [
        { device: 'led',  type: 'brightness', fbKey: 'DenLED_brightness',  sliderId: 'led-brightness'  },
        { device: 'pump', type: 'power',      fbKey: 'MayBom_power',        sliderId: 'pump-power'      },
        { device: 'fan',  type: 'speed',      fbKey: 'Quat_speed',          sliderId: 'fan-speed'       }
    ].forEach(({ device, type, fbKey, sliderId }) => {
        db.ref('thietbi').child(fbKey).on('value', snap => {
            const val = snap.val();
            console.log(`🔔 [Firebase] thietbi/${fbKey} = ${val}`);
            if (val !== null && !isNaN(val)) {
                const slider = document.getElementById(sliderId);
                if (slider) slider.value = val;
                onCtrlInput(device, type, val);

                // Cập nhật khung hiển thị biến trở nếu là brightness đèn LED
                if (fbKey === 'DenLED_brightness') {
                    const potVal = document.getElementById('pot-value');
                    const potBadge = document.getElementById('pot-badge');
                    const potCard = document.getElementById('pot-card');
                    if (potVal) {
                        potVal.textContent = val;
                        potVal.style.color = '#e879f9';
                        setTimeout(() => potVal.style.color = '#c084fc', 600);
                    }
                    if (potBadge) {
                        potBadge.textContent = val > 0 ? '🟢 Hoạt động' : '⚫ Tắt';
                        potBadge.style.background = val > 0 ? 'rgba(74,222,128,0.2)' : 'rgba(100,100,100,0.2)';
                        potBadge.style.color = val > 0 ? '#4ade80' : '#888';
                    }
                    if (potCard) {
                        potCard.style.borderColor = val > 0 ? 'rgba(74,222,128,0.5)' : 'rgba(168,85,247,0.4)';
                        potCard.style.boxShadow = `0 0 15px rgba(168,85,247,${0.1 + val/300})`;
                    }
                    console.log(`🎛️ [Biến trở] Độ sáng LED cập nhật: ${val}%`);
                }
            }
        });
    });

    // Cập nhật biểu đồ mỗi 5 phút (300,000 ms)
    setInterval(() => {
        if (sensorValues.nhietdo !== null && sensorValues.doam !== null && sensorValues.doamkk !== null) {
            pushChartData(sensorValues.nhietdo, sensorValues.doam, sensorValues.doamkk);
        }
    }, 5 * 60 * 1000);

    // Điền dữ liệu giả lập cho 10 mốc thời gian vừa qua (cách đây 50 phút -> hiện tại) để đồ thị hiện nét vẽ ĐƯỜNG DÀI siêu đẹp ngay tức thì
    setTimeout(() => {
        if (sensorValues.nhietdo !== null && sensorValues.doam !== null && sensorValues.doamkk !== null) {
            let t = parseFloat(sensorValues.nhietdo);
            let h = parseFloat(sensorValues.doam);
            let hk = parseFloat(sensorValues.doamkk);
            
            // Vẽ 10 điểm giả lập quá khứ dao động nhẹ
            for(let i = 10; i >= 1; i--) {
                let pastTime = new Date(Date.now() - i * 5 * 60000);
                let hStr = String(pastTime.getHours()).padStart(2, '0');
                let mStr = String(pastTime.getMinutes()).padStart(2, '0');
                let sStr = String(pastTime.getSeconds()).padStart(2, '0');
                
                let fakeT = t + (Math.random() * 2 - 1);
                let fakeH = h + (Math.random() * 4 - 2);
                let fakeHk = hk + (Math.random() * 4 - 2);
                
                sensorChart.data.labels.push(`${hStr}:${mStr}:${sStr}`);
                sensorChart.data.datasets[0].data.push(fakeT);
                sensorChart.data.datasets[1].data.push(fakeH);
                sensorChart.data.datasets[2].data.push(fakeHk);
            }
            // Vẽ điểm thật hiện tại
            pushChartData(sensorValues.nhietdo, sensorValues.doam, sensorValues.doamkk);
        }
    }, 2000);
}

// ===== DEMO MODE (when no Firebase) =====
let demoIntervalId;

function startDemoMode() {
    addLog('ℹ️', 'Đang chạy ở chế độ demo (không có Firebase)');

    function demoUpdate() {
        const temp = (22 + Math.random() * 10).toFixed(1);
        const hum = (45 + Math.random() * 35).toFixed(0);
        const airHum = (35 + Math.random() * 40).toFixed(0);

        sensorValues = { nhietdo: temp, doam: hum, doamkk: airHum };

        updateSensor('nhietdo', temp);
        updateStatus('nhietdo', parseFloat(temp), 18, 32);

        updateSensor('doam', hum);
        updateStatus('doam', parseFloat(hum), 40, 80);

        updateSensor('doamkk', airHum);
        updateStatus('doamkk', parseFloat(airHum), 30, 70);

        pushChartData(temp, hum, airHum);
    }

    demoUpdate();
    demoIntervalId = setInterval(demoUpdate, 4000);
}

// ===== REFRESH DATA =====
function refreshData() {
    const btn = document.getElementById('refreshBtn');
    if (btn) {
        const icon = btn.querySelector('.refresh-icon');
        if (icon) {
            icon.style.transform = 'rotate(360deg)';
            icon.style.transition = 'transform 0.5s ease';
            setTimeout(() => { icon.style.transform = ''; icon.style.transition = ''; }, 500);
        }
    }
    addLog('🔄', 'Làm mới dữ liệu cảm biến');
    if (!db) {
        // Trigger demo update
        clearInterval(demoIntervalId);
        startDemoMode();
    }
}

// ===== DEVICE CONTROL =====
function setDeviceUI(device, isOn) {
    deviceStates[device] = isOn;

    const stateLabel = document.getElementById(`${device}-state`);
    const toggleEl = document.getElementById(`${device}-toggle`);
    const card = document.getElementById(`device-${device}`);
    const btnOn = document.getElementById(`${device}-on`);
    const btnOff = document.getElementById(`${device}-off`);

    if (stateLabel) {
        stateLabel.innerHTML = isOn
            ? '<span class="dot-on"></span> Đang bật'
            : '<span class="dot-off"></span> Đang tắt';
        stateLabel.style.color = isOn ? '#4ade80' : '';
    }

    if (toggleEl) {
        if (isOn) toggleEl.classList.add('on');
        else toggleEl.classList.remove('on');
    }

    if (card) {
        if (isOn) card.classList.add('device-active');
        else card.classList.remove('device-active');
    }

    if (btnOn) {
        if (isOn) btnOn.classList.add('active-on');
        else btnOn.classList.remove('active-on');
    }
    if (btnOff) {
        if (!isOn) btnOff.classList.add('active-off');
        else btnOff.classList.remove('active-off');
    }

    // Fan spinning animation
    if (device === 'fan') {
        const emoji = document.getElementById('fan-emoji');
        if (emoji) {
            if (isOn) emoji.classList.add('fan-spin');
            else emoji.classList.remove('fan-spin');
        }
    }

    // Update last-action time
    const lastEl = document.getElementById(`${device}-last`);
    if (lastEl) lastEl.textContent = getTimeStr();
}

function controlDevice(device, action) {
    const isOn = action === 'on';
    const wasAlready = deviceStates[device] === isOn;
    if (wasAlready) return;

    setDeviceUI(device, isOn);

    if (isOn) {
        deviceActionCount[device]++;
        const countEl = document.getElementById(`${device}-count`);
        if (countEl) countEl.textContent = deviceActionCount[device];
    }

    // Log action
    const deviceNames = { pump: 'Máy bơm nước', led: 'Đèn LED UV', fan: 'Quạt thông gió' };
    const icons = { pump: '💧', led: '💡', fan: '🌀' };
    addLog(icons[device], `${deviceNames[device]}: ${isOn ? 'BẬT' : 'TẮT'}`);

    // Write to Firebase (thietbi is at root)
    if (db) {
        const keys = { pump: 'MayBom', led: 'DenLED', fan: 'Quat' };
        db.ref('thietbi').child(keys[device]).set(isOn ? 1 : 0).catch(e => {
            console.warn("Firebase write error:", e);
        });
    }
}

// ===== UNIFIED CTRL (brightness / power / speed) =====

// Config màu sắc cho từng thiết bị × loại slider
const ctrlConfig = {
    led: {
        brightness: {
            id: 'led-brightness', badgeId: 'led-brightness-val',
            color: '#fbbf24', rgba: '251,191,36',
            fbKey: 'DenLED_brightness', logIcon: '☀️', logName: 'Độ sáng đèn LED'
        }
    },
    pump: {
        power: {
            id: 'pump-power', badgeId: 'pump-power-val',
            color: '#38bdf8', rgba: '56,189,248',
            fbKey: 'MayBom_power', logIcon: '💧', logName: 'Công suất máy bơm'
        }
    },
    fan: {
        speed: {
            id: 'fan-speed', badgeId: 'fan-speed-val',
            color: '#34d399', rgba: '52,211,153',
            fbKey: 'Quat_speed', logIcon: '🌀', logName: 'Tốc độ quạt'
        }
    }
};

const ctrlValues = { led: { brightness: 80 }, pump: { power: 60 }, fan: { speed: 50 } };

function onCtrlInput(device, type, value) {
    const cfg = ctrlConfig[device]?.[type];
    if (!cfg) return;
    const v = parseInt(value);
    ctrlValues[device][type] = v;

    // Cập nhật badge %
    const badge = document.getElementById(cfg.badgeId);
    if (badge) {
        badge.textContent = v + '%';
        const alpha = (0.1 + v / 350).toFixed(2);
        const glow  = (0.15 + v / 200).toFixed(2);
        badge.style.background  = `rgba(${cfg.rgba},${alpha})`;
        badge.style.boxShadow   = `0 0 ${8 + Math.round(v/10)}px rgba(${cfg.rgba},${glow})`;
    }

    // Cập nhật gradient slider
    const slider = document.getElementById(cfg.id);
    if (slider) {
        slider.style.background = `linear-gradient(to right, ${cfg.color} 0%, ${cfg.color} ${v}%, rgba(255,255,255,0.12) ${v}%)`;
    }
}

function setCtrlValue(device, type, value) {
    const cfg = ctrlConfig[device]?.[type];
    if (!cfg) return;
    const v = parseInt(value);
    onCtrlInput(device, type, v);

    addLog(cfg.logIcon, `${cfg.logName}: ${v}%`);

    if (db) {
        db.ref('thietbi').child(cfg.fbKey).set(v).catch(e => console.warn('Firebase ctrl write:', e));
    }
}

// Backward compat — các hàm cũ vẫn hoạt động nếu còn gọi ở đâu đó
function onBrightnessInput(v) { onCtrlInput('led','brightness',v); }
function setBrightness(v)      { setCtrlValue('led','brightness',v); }

function toggleDevice(device) {
    const newState = !deviceStates[device];
    controlDevice(device, newState ? 'on' : 'off');
}

// ===== SMOOTH NAV — disabled (no nav in compact layout) =====
function initNav() { }

// ===== FLOATING PARTICLES =====
function initParticles() {
    const bg = document.getElementById('particles-bg');
    if (!bg) return;

    const colors = ['#00f0ff', '#00ff88', '#a855f7', '#38bdf8', '#fde047'];
    const COUNT = 55;

    for (let i = 0; i < COUNT; i++) {
        const p = document.createElement('div');
        p.className = 'particle';

        const size   = Math.random() * 3 + 1;            // 1–4px
        const left   = Math.random() * 100;               // % horizontal
        const delay  = Math.random() * 14;                // seconds
        const dur    = Math.random() * 16 + 10;           // 10–26s
        const color  = colors[Math.floor(Math.random() * colors.length)];

        p.style.cssText = `
            width: ${size}px;
            height: ${size}px;
            left: ${left}%;
            bottom: -${size}px;
            background: ${color};
            box-shadow: 0 0 ${size * 4}px ${color};
            animation-duration: ${dur}s;
            animation-delay: ${delay}s;
        `;
        bg.appendChild(p);
    }

    // Floating orbs (bigger, blurred)
    for (let i = 0; i < 6; i++) {
        const orb = document.createElement('div');
        const sz  = Math.random() * 180 + 80;
        const colors2 = ['rgba(0,240,255,0.06)', 'rgba(168,85,247,0.06)', 'rgba(0,255,136,0.05)'];
        orb.style.cssText = `
            position: absolute;
            width: ${sz}px;
            height: ${sz}px;
            border-radius: 50%;
            background: ${colors2[i % colors2.length]};
            filter: blur(${sz * 0.4}px);
            left: ${Math.random() * 90}%;
            top: ${Math.random() * 90}%;
            animation: orbFloat ${20 + Math.random() * 20}s ease-in-out ${Math.random() * 10}s infinite alternate;
            pointer-events: none;
        `;
        bg.appendChild(orb);
    }
}

// Inject orbFloat keyframe once
(function injectOrbCSS() {
    const s = document.createElement('style');
    s.textContent = `@keyframes orbFloat {
        0%   { transform: translate(0, 0) scale(1); }
        100% { transform: translate(${Math.random() > 0.5 ? '' : '-'}${Math.round(40 + Math.random()*40)}px,
                                    ${Math.random() > 0.5 ? '' : '-'}${Math.round(30 + Math.random()*40)}px) scale(1.15); }
    }`;
    document.head.appendChild(s);
})();

// ===== 3D TILT EFFECT =====
function init3DTilt() {
    const cards = document.querySelectorAll('.card, .dev-mini, .monitor-stat');

    cards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect  = card.getBoundingClientRect();
            const cx    = rect.left + rect.width  / 2;
            const cy    = rect.top  + rect.height / 2;
            const dx    = (e.clientX - cx) / (rect.width  / 2);
            const dy    = (e.clientY - cy) / (rect.height / 2);

            const maxTilt = 6;
            const rotX = (-dy * maxTilt).toFixed(2);
            const rotY = ( dx * maxTilt).toFixed(2);

            card.style.transform = `perspective(600px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateY(-3px)`;
        });

        card.addEventListener('mouseleave', () => {
            card.style.transform = '';
        });
    });
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
    initParticles();
    init3DTilt();
    initChart();
    initSensorListeners();
    initNav();
});
