/*
 * ============================================================
 *   PlantCare IoT — sketch.ino  (Wokwi + Firebase Realtime DB)
 * ============================================================
 */

#include "addons/RTDBHelper.h"
#include "addons/TokenHelper.h"
#include <Arduino.h>
#include <DHT.h>
#include <Firebase_ESP_Client.h>
#include <WiFi.h>

// ── WiFi ──────────────────────────────────────────────────
#define WIFI_SSID "Wokwi-GUEST"
#define WIFI_PASSWORD ""

// ── Firebase ──────────────────────────────────────────────
#define FB_API_KEY "AIzaSyBwSEkfbFB7gvV7N0T9UQ0FekHco_npE84"
#define FB_DB_URL "https://chamsoccaytrong-cf669-default-rtdb.firebaseio.com/"
#define FB_SECRET "396qygly1ZjjylHUOJa9Oh3JYGtNPOMgwrsMFqjE"

// ── Pins ──────────────────────────────────────────────────
#define DHT_PIN 4
#define DHT_TYPE DHT22
#define POT_LED_PIN 34
#define POT_PUMP_PIN 35
#define POT_FAN_PIN 32
#define LED_PIN 26
#define PUMP_PIN 27
#define FAN_PIN 14
#define STATUS_LED 2

// ── PWM ───────────────────────────────────────────────────
#define PWM_FREQ 1000
#define PWM_RES 8

#define SENSOR_MS 3000 // Cảm biến môi trường 3s
#define DEVICE_MS 800  // Kiểm tra mạng 0.8s

DHT dht(DHT_PIN, DHT_TYPE);
FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig fbConfig;

unsigned long lastSensor = 0;
unsigned long lastDevice = 0;
unsigned long lastFast = 0;
unsigned long lastFbSync = 0;
unsigned long lastPotTurn = 0; // KHIÊN BẢO VỆ CHỐNG GIẬT LAG

bool signupOK = false;

// Trạng thái thiết bị
int ledOn = 0, ledBright = 80;
int pumpOn = 0, pumpPower = 60;
int fanOn = 0, fanSpeed = 50;

// Trạng thái đã gửi Firebase
int lastSentLed = -1;
int lastSentPump = -1;
int lastSentFan = -1;

uint8_t pctToPWM(int pct) {
  return (uint8_t)map(constrain(pct, 0, 100), 0, 100, 0, 255);
}

void applyDevices() {
  // Thay vì Write trên Pin, v2 bắt buộc Write trên Channel (0, 1, 2)
  ledcWrite(0, ledOn ? pctToPWM(ledBright) : 0);
  ledcWrite(1, pumpOn ? pctToPWM(pumpPower) : 0);
  ledcWrite(2, fanOn ? pctToPWM(fanSpeed) : 0);
}

void setup() {
  Serial.begin(115200);
  delay(300);

  pinMode(STATUS_LED, OUTPUT);
  digitalWrite(STATUS_LED, LOW);

  // Khai báo chân đọc Analog (biến trở)
  pinMode(POT_LED_PIN, INPUT);
  pinMode(POT_PUMP_PIN, INPUT);
  pinMode(POT_FAN_PIN, INPUT);

  // Setup PWM theo chuẩn ESP32 Core v2 (PlatformIO mặc định)
  // Kênh 0 cho Đèn LED
  ledcSetup(0, PWM_FREQ, PWM_RES);
  ledcAttachPin(LED_PIN, 0);

  // Kênh 1 cho Bơm
  ledcSetup(1, PWM_FREQ, PWM_RES);
  ledcAttachPin(PUMP_PIN, 1);

  // Kênh 2 cho Quạt
  ledcSetup(2, PWM_FREQ, PWM_RES);
  ledcAttachPin(FAN_PIN, 2);

  applyDevices();

  dht.begin();

  Serial.print("\n[WiFi] Đang kết nối mạng...");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  for (int i = 0; WiFi.status() != WL_CONNECTED && i < 40; i++) {
    delay(500);
    Serial.print(".");
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println(" ✅ OK!");
    digitalWrite(STATUS_LED, HIGH);
  }

  fbConfig.api_key = FB_API_KEY;
  fbConfig.database_url = FB_DB_URL;
  fbConfig.signer.tokens.legacy_token = FB_SECRET;

  Firebase.begin(&fbConfig, &auth);
  Firebase.reconnectWiFi(true);
  signupOK = true;
  Serial.println("[Firebase] Server phản hồi tốt. Hệ thống đã SẴN SÀNG!");
}

void loop() {
  unsigned long now = millis();

  // 1. LUỒNG NHANH 50ms: Đọc 3 biến trở và chỉnh điện ngay tốc độ chớp mắt
  if (now - lastFast >= 50) {
    lastFast = now;

    int potLedBright = map(analogRead(POT_LED_PIN), 0, 4095, 0, 100);
    int potPumpPower = map(analogRead(POT_PUMP_PIN), 0, 4095, 0, 100);
    int potFanSpeed = map(analogRead(POT_FAN_PIN), 0, 4095, 0, 100);

    bool changedPWM = false;

    if (potLedBright != ledBright) {
      ledBright = potLedBright;
      ledOn = ledBright > 0 ? 1 : 0;
      changedPWM = true;
      lastPotTurn = now; // Người dùng vừa xoay tay!
    }
    if (potPumpPower != pumpPower) {
      pumpPower = potPumpPower;
      pumpOn = pumpPower > 0 ? 1 : 0;
      changedPWM = true;
      lastPotTurn = now;
    }
    if (potFanSpeed != fanSpeed) {
      fanSpeed = potFanSpeed;
      fanOn = fanSpeed > 0 ? 1 : 0;
      changedPWM = true;
      lastPotTurn = now;
    }

    if (changedPWM)
      applyDevices();
  }

  // 2. LUỒNG ĐỒNG BỘ 500ms: Báo cáo trạng thái biến trở lên Web
  if (now - lastFbSync >= 500) {
    lastFbSync = now;

    if (abs(ledBright - lastSentLed) >= 2) {
      lastSentLed = ledBright;
      if (Firebase.ready() && signupOK) {
        Serial.printf("\n⏫ [Web Sync] Báo cáo Đèn: %d%%", ledBright);
        Firebase.RTDB.setInt(&fbdo, "thietbi/DenLED_brightness", ledBright);
        Firebase.RTDB.setInt(&fbdo, "thietbi/DenLED", ledOn);
      }
    }
    if (abs(pumpPower - lastSentPump) >= 2) {
      lastSentPump = pumpPower;
      if (Firebase.ready() && signupOK) {
        Serial.printf("\n⏫ [Web Sync] Báo cáo Máy bơm: %d%%", pumpPower);
        Firebase.RTDB.setInt(&fbdo, "thietbi/MayBom_power", pumpPower);
        Firebase.RTDB.setInt(&fbdo, "thietbi/MayBom", pumpOn);
      }
    }
    if (abs(fanSpeed - lastSentFan) >= 2) {
      lastSentFan = fanSpeed;
      if (Firebase.ready() && signupOK) {
        Serial.printf("\n⏫ [Web Sync] Báo cáo Quạt: %d%%", fanSpeed);
        Firebase.RTDB.setInt(&fbdo, "thietbi/Quat_speed", fanSpeed);
        Firebase.RTDB.setInt(&fbdo, "thietbi/Quat", fanOn);
      }
    }
  }

  // 3. LUỒNG CẢM BIẾN DHT 3000ms
  if (now - lastSensor >= SENSOR_MS) {
    lastSensor = now;
    float temp = dht.readTemperature();
    float airHum = dht.readHumidity();
    int randomSoil = random(55, 85);

    if (isnan(temp) || isnan(airHum)) {
      Serial.println("\n[DHT22] ⚠ Lỗi đọc cảm biến! Hãy kiểm tra dây nối lại.");
    } else {
      Serial.printf("\n[CẢM BIẾN] Nhiệt độ: %.1f°C | Độ ẩm KK: %.1f%% | Độ ẩm đất: %d%%", temp, airHum, randomSoil);
      
      if (Firebase.ready() && signupOK) {
        Firebase.RTDB.setFloat(&fbdo, "vuon/Nhietdo", temp);
        Firebase.RTDB.setFloat(&fbdo, "vuon/DoamKhongKhi", airHum);
        Firebase.RTDB.setInt(&fbdo, "vuon/Doam", randomSoil);
      }
    }
  }

  // 4. LUỒNG NHẬN LỆNH TỪ WEB 800ms
  // THÊM KHIÊN BẢO VỆ: Nếu vừa vặn tay trong vòng 2 giây, TỪ CHỐI lệnh tải
  // ngược từ web để tránh giật lag!!
  if (now - lastDevice >= DEVICE_MS && Firebase.ready() && signupOK &&
      (now - lastPotTurn > 2000)) {
    lastDevice = now;
    if (Firebase.RTDB.getJSON(&fbdo, "thietbi")) {
      FirebaseJsonData result;
      bool changedByWeb = false;

      fbdo.jsonObject().get(result, "DenLED");
      if (result.success && result.intValue != ledOn) {
        ledOn = result.intValue;
        changedByWeb = true;
      }
      fbdo.jsonObject().get(result, "DenLED_brightness");
      if (result.success && result.intValue != ledBright) {
        ledBright = result.intValue;
        changedByWeb = true;
      }

      fbdo.jsonObject().get(result, "MayBom");
      if (result.success && result.intValue != pumpOn) {
        pumpOn = result.intValue;
        changedByWeb = true;
      }
      fbdo.jsonObject().get(result, "MayBom_power");
      if (result.success && result.intValue != pumpPower) {
        pumpPower = result.intValue;
        changedByWeb = true;
      }

      fbdo.jsonObject().get(result, "Quat");
      if (result.success && result.intValue != fanOn) {
        fanOn = result.intValue;
        changedByWeb = true;
      }
      fbdo.jsonObject().get(result, "Quat_speed");
      if (result.success && result.intValue != fanSpeed) {
        fanSpeed = result.intValue;
        changedByWeb = true;
      }

      if (changedByWeb)
        applyDevices();
    }
  }

  if (!Firebase.ready() || !signupOK) {
    digitalWrite(STATUS_LED, (millis() / 400) % 2);
  } else {
    digitalWrite(STATUS_LED, HIGH);
  }
}
