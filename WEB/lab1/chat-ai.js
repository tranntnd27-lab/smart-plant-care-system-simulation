/* ============================================================
   PlantCare IoT — AI Chatbox Controller (chat-ai.js)
   Rule-based NLP tiếng Việt — điều khiển thiết bị qua chat
   ============================================================ */

// ───── STATE ─────────────────────────────────────────────────
let chatOpen = false;
let chatHistory = [];

// ───── INIT UI ───────────────────────────────────────────────
function initChatbox() {
    const btn   = document.getElementById('chat-fab');
    const panel = document.getElementById('chat-panel');
    const input = document.getElementById('chat-input');
    const send  = document.getElementById('chat-send');
    const close = document.getElementById('chat-close');

    if (!btn) return;

    btn.addEventListener('click', toggleChat);
    close.addEventListener('click', () => closeChat());
    send.addEventListener('click', () => handleUserInput());
    input.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleUserInput(); }
    });

    // Tin nhắn chào mừng
    setTimeout(() => {
        addBotMessage('Xin chào! 👋 Tôi là **PlantBot** — trợ lý thông minh của hệ thống.\n\nBạn có thể nói với tôi những điều như:\n• _"Bật đèn LED"_\n• _"Tắt quạt"_\n• _"Độ sáng 70%"_\n• _"Nhiệt độ bao nhiêu?"_\n• _"Trạng thái thiết bị"_');
    }, 800);
}

function toggleChat() {
    chatOpen ? closeChat() : openChat();
}

function openChat() {
    chatOpen = true;
    document.getElementById('chat-panel').classList.add('open');
    document.getElementById('chat-fab').classList.add('active');
    document.getElementById('chat-input').focus();
    // Show unread dot
    const dot = document.getElementById('chat-dot');
    if (dot) dot.style.display = 'none';
}

function closeChat() {
    chatOpen = false;
    document.getElementById('chat-panel').classList.remove('open');
    document.getElementById('chat-fab').classList.remove('active');
}

// ───── MESSAGES ──────────────────────────────────────────────
function appendMsg(text, who) {
    const list = document.getElementById('chat-messages');
    if (!list) return;

    const wrap = document.createElement('div');
    wrap.className = `chat-msg chat-msg--${who}`;

    // Convert bold & italic markdown
    const html = text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/_(.*?)_/g,       '<em>$1</em>')
        .replace(/\n/g,            '<br>');

    wrap.innerHTML = `
        ${who === 'bot' ? '<span class="chat-avatar">🌿</span>' : ''}
        <div class="chat-bubble">${html}</div>
    `;
    list.appendChild(wrap);
    list.scrollTop = list.scrollHeight;
}

function addBotMessage(text) { appendMsg(text, 'bot'); }
function addUserMessage(text) { appendMsg(text, 'user'); }

function showTyping() {
    const list = document.getElementById('chat-messages');
    const el = document.createElement('div');
    el.className = 'chat-msg chat-msg--bot chat-typing';
    el.id = 'chat-typing-indicator';
    el.innerHTML = `<span class="chat-avatar">🌿</span><div class="chat-bubble"><span class="dot-t"></span><span class="dot-t"></span><span class="dot-t"></span></div>`;
    list.appendChild(el);
    list.scrollTop = list.scrollHeight;
}

function hideTyping() {
    const el = document.getElementById('chat-typing-indicator');
    if (el) el.remove();
}

// ───── INPUT HANDLER ─────────────────────────────────────────
function handleUserInput() {
    const input = document.getElementById('chat-input');
    const text  = input.value.trim();
    if (!text) return;
    input.value = '';

    addUserMessage(text);

    showTyping();
    setTimeout(() => {
        hideTyping();
        const reply = processNLP(text);
        addBotMessage(reply);
    }, 500 + Math.random() * 400);
}

// ───── QUICK REPLIES ─────────────────────────────────────────
function sendQuick(text) {
    document.getElementById('chat-input').value = text;
    handleUserInput();
}

// ───── NLP ENGINE ────────────────────────────────────────────
function normalizeText(text) {
    return text.toLowerCase()
        .replace(/[àáảãạăắằẳẵặâấầẩẫậ]/g, 'a')
        .replace(/[èéẻẽẹêếềểễệ]/g, 'e')
        .replace(/[ìíỉĩị]/g, 'i')
        .replace(/[òóỏõọôốồổỗộơớờởỡợ]/g, 'o')
        .replace(/[ùúủũụưứừửữự]/g, 'u')
        .replace(/[ỳýỷỹỵ]/g, 'y')
        .replace(/[đ]/g, 'd')
        .replace(/[^a-z0-9\s%]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function extractPercent(text) {
    const m = text.match(/(\d+)\s*%/) || text.match(/(\d+)\s*(phan tram|phần trăm)/);
    if (m) return Math.min(100, Math.max(0, parseInt(m[1])));
    return null;
}

function processNLP(raw) {
    const t = normalizeText(raw);
    const pct = extractPercent(t);

    // ── Trạng thái ──────────────────────────────────────────
    if (/trang thai|trang bi|thiet bi|status/.test(t)) {
        return getStatusReport();
    }

    // ── Cảm biến ────────────────────────────────────────────
    if (/nhiet do|nhiet|temperature|nong/.test(t)) {
        return getSensorInfo('temp');
    }
    if (/do am dat|am dat|soil|dat/.test(t) && !/kk|khong khi|air/.test(t)) {
        return getSensorInfo('soilhum');
    }
    if (/do am kk|khong khi|am kk|air|humidity/.test(t)) {
        return getSensorInfo('airhum');
    }
    if (/do am/.test(t)) {
        return getSensorInfo('hum');
    }
    if (/cam bien|sensor|moi truong/.test(t)) {
        return getSensorReport();
    }

    // ── ĐIỀU KHIỂN THIẾT BỊ ─────────────────────────────────

    // Đèn LED
    const isLED = /den|led|anh sang|bong/.test(t);
    if (isLED) {
        if (/tat|off|dung|ngung/.test(t)) return controlDev('led', 'off');
        if (/bat|on|mo|sang/.test(t))    return controlDev('led', 'on');
        if (pct !== null)                return setSlider('led', 'brightness', pct);
        if (/do sang|sang|brightness|cuong do/.test(t) && pct !== null)
            return setSlider('led', 'brightness', pct);
        return `💡 Đèn LED hiện **${deviceStates['led'] ? 'BẬT' : 'TẮT'}**.\nBạn muốn bật, tắt hay điều chỉnh độ sáng?`;
    }

    // Máy bơm
    const isPump = /may bom|bom|bom nuoc|tuoi|nuoc|pump/.test(t);
    if (isPump) {
        if (/tat|off|dung|ngung/.test(t)) return controlDev('pump', 'off');
        if (/bat|on|mo|chay/.test(t))    return controlDev('pump', 'on');
        if (pct !== null)                return setSlider('pump', 'power', pct);
        return `💧 Máy bơm hiện **${deviceStates['pump'] ? 'BẬT' : 'TẮT'}**.\nBạn muốn bật, tắt hay điều chỉnh công suất?`;
    }

    // Quạt
    const isFan = /quat|fan|gio|thong gio/.test(t);
    if (isFan) {
        if (/tat|off|dung|ngung/.test(t)) return controlDev('fan', 'off');
        if (/bat|on|mo|chay/.test(t))    return controlDev('fan', 'on');
        if (pct !== null)                return setSlider('fan', 'speed', pct);
        return `🌀 Quạt hiện **${deviceStates['fan'] ? 'BẬT' : 'TẮT'}**.\nBạn muốn bật, tắt hay điều chỉnh tốc độ?`;
    }

    // Chỉ có số % — đoán context theo thiết bị đang bật
    if (pct !== null) {
        const active = Object.keys(deviceStates).filter(d => deviceStates[d]);
        if (active.length === 1) {
            const d = active[0];
            const type = d === 'led' ? 'brightness' : d === 'pump' ? 'power' : 'speed';
            return setSlider(d, type, pct);
        }
        return `Bạn muốn điều chỉnh thiết bị nào về **${pct}%**?\n• _"Độ sáng đèn ${pct}%"_\n• _"Tốc độ quạt ${pct}%"_\n• _"Công suất bơm ${pct}%"_`;
    }

    // Tắt/Bật tất cả
    if (/tat het|off all|tat ca|tat toan bo/.test(t)) return turnAllOff();
    if (/bat het|on all/.test(t)) return turnAllOn();

    // Chào hỏi
    if (/xin chao|chao|hello|hi|hey/.test(t)) {
        return 'Chào bạn! 👋 Hãy cho tôi biết bạn cần điều khiển gì nhé?\n\nVí dụ: _"Bật quạt"_, _"Độ sáng LED 80%"_, _"Nhiệt độ bao nhiêu?"_';
    }

    if (/cam on|thanks|cảm ơn|thank/.test(t)) {
        return 'Không có gì! 🌿 Tôi luôn sẵn sàng hỗ trợ bạn chăm sóc cây trồng!';
    }

    // Fallback
    return '🤔 Tôi chưa hiểu lệnh này. Thử nói:\n• _"Bật/Tắt đèn/quạt/máy bơm"_\n• _"Độ sáng 80%"_, _"Tốc độ quạt 50%"_\n• _"Nhiệt độ bao nhiêu?"_, _"Trạng thái thiết bị"_';
}

// ───── ACTIONS ───────────────────────────────────────────────
function controlDev(device, action) {
    const names  = { pump: 'Máy bơm', led: 'Đèn LED', fan: 'Quạt' };
    const icons  = { pump: '💧', led: '💡', fan: '🌀' };
    const isOn   = action === 'on';

    if (typeof controlDevice === 'function') controlDevice(device, action);

    const tip = isOn
        ? (device === 'led' ? '\n_Muốn điều chỉnh độ sáng? Nói "Độ sáng 70%"_'
           : device === 'pump' ? '\n_Muốn điều chỉnh công suất? Nói "Bơm 60%"_'
           : '\n_Muốn điều chỉnh tốc độ? Nói "Quạt 80%"_')
        : '';

    return `${icons[device]} **${names[device]}** đã **${isOn ? 'BẬT' : 'TẮT'}** thành công!${tip}`;
}

function setSlider(device, type, value) {
    const names  = { pump: 'Máy bơm', led: 'Đèn LED', fan: 'Quạt' };
    const icons  = { pump: '💧', led: '💡', fan: '🌀' };
    const labels = { brightness: 'Độ sáng', power: 'Công suất', speed: 'Tốc độ' };

    // Cập nhật slider DOM
    const sliderId = device === 'led' ? 'led-brightness'
                   : device === 'pump' ? 'pump-power'
                   : 'fan-speed';
    const slider = document.getElementById(sliderId);
    if (slider) { slider.value = value; }

    if (typeof onCtrlInput  === 'function') onCtrlInput(device, type, value);
    if (typeof setCtrlValue === 'function') setCtrlValue(device, type, value);

    const level = value >= 80 ? '🔆 Cao' : value >= 40 ? '🔅 Vừa' : '🌑 Thấp';
    return `${icons[device]} **${labels[type]} ${names[device]}** đã đặt về **${value}%** ${level}`;
}

function turnAllOff() {
    ['pump','led','fan'].forEach(d => { if (typeof controlDevice === 'function') controlDevice(d,'off'); });
    return '🔴 Đã **TẮT** toàn bộ thiết bị!\n_(Máy bơm, Đèn LED, Quạt)_';
}

function turnAllOn() {
    ['pump','led','fan'].forEach(d => { if (typeof controlDevice === 'function') controlDevice(d,'on'); });
    return '🟢 Đã **BẬT** toàn bộ thiết bị!\n_(Máy bơm, Đèn LED, Quạt)_';
}

// ───── INFO REPORT ───────────────────────────────────────────
function getStatusReport() {
    const s = (dev) => (typeof deviceStates !== 'undefined' && deviceStates[dev])
        ? '🟢 **BẬT**' : '🔴 Tắt';
    return `📊 **Trạng thái thiết bị:**\n💧 Máy bơm: ${s('pump')}\n💡 Đèn LED: ${s('led')}\n🌀 Quạt: ${s('fan')}`;
}

function getSensorInfo(type) {
    const sv = (typeof sensorValues !== 'undefined') ? sensorValues : {};
    if (type === 'temp') {
        const v = sv.nhietdo !== null ? `**${parseFloat(sv.nhietdo).toFixed(1)}°C**` : '_(chưa có dữ liệu)_';
        const hint = sv.nhietdo >= 32 ? '⚠️ Nhiệt độ cao, nên bật quạt!' : sv.nhietdo <= 18 ? '❄️ Nhiệt độ thấp.' : '✅ Nhiệt độ bình thường.';
        return `🌡️ Nhiệt độ hiện tại: ${v}\n${hint}`;
    }
    if (type === 'soilhum') {
        const v = sv.doam !== null ? `**${parseFloat(sv.doam).toFixed(0)}%**` : '_(chưa có dữ liệu)_';
        const hint = sv.doam < 40 ? '⚠️ Đất khô, nên tưới nước!' : sv.doam > 80 ? '💦 Đất ẩm quá, không cần tưới.' : '✅ Độ ẩm đất bình thường.';
        return `💧 Độ ẩm đất: ${v}\n${hint}`;
    }
    if (type === 'airhum') {
        const v = sv.doamkk !== null ? `**${parseFloat(sv.doamkk).toFixed(0)}%**` : '_(chưa có dữ liệu)_';
        return `🌬️ Độ ẩm không khí: ${v}`;
    }
    if (type === 'hum') {
        const soil = sv.doam !== null ? `${parseFloat(sv.doam).toFixed(0)}%` : '--';
        const air  = sv.doamkk !== null ? `${parseFloat(sv.doamkk).toFixed(0)}%` : '--';
        return `💧 Độ ẩm đất: **${soil}**\n🌬️ Độ ẩm không khí: **${air}**`;
    }
    return '🤷 Không tìm thấy loại cảm biến này.';
}

function getSensorReport() {
    const sv = (typeof sensorValues !== 'undefined') ? sensorValues : {};
    const temp = sv.nhietdo !== null ? `${parseFloat(sv.nhietdo).toFixed(1)}°C` : '--';
    const soil = sv.doam !== null ? `${parseFloat(sv.doam).toFixed(0)}%` : '--';
    const air  = sv.doamkk !== null ? `${parseFloat(sv.doamkk).toFixed(0)}%` : '--';
    return `🌿 **Môi trường hiện tại:**\n🌡️ Nhiệt độ: **${temp}**\n💧 Độ ẩm đất: **${soil}**\n🌬️ Độ ẩm KK: **${air}**`;
}

// ───── AUTO START ────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', initChatbox);
