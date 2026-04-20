# 🌿 PlantCare IoT — Hướng dẫn Wokwi + Firebase

## Sơ đồ kết nối

```
ESP32 DevKit V1
│
├── GPIO 4   ──→ DHT22 (SDA) — Nhiệt độ + Độ ẩm không khí
├── GPIO 34  ──→ Potentiometer (SIG) — Mô phỏng cảm biến đất
│
├── GPIO 26  ──→ R(220Ω) → LED Vàng  [💡 Đèn cây]
├── GPIO 27  ──→ R(220Ω) → LED Xanh  [💧 Máy bơm]
├── GPIO 14  ──→ R(220Ω) → LED Lá    [🌀 Quạt]
│
├── 3V3 ──→ DHT22 VCC, Pot VCC
└── GND ──→ DHT22 GND, Pot GND, tất cả LED cathode
```

## Firebase Realtime Database

| Path | Chiều | Mô tả |
|------|-------|-------|
| `vuon/Nhietdo` | ⬆️ ESP32 ghi | Nhiệt độ (°C) từ DHT22 |
| `vuon/DoamKhongKhi` | ⬆️ ESP32 ghi | Độ ẩm không khí (%) từ DHT22 |
| `vuon/Doam` | ⬆️ ESP32 ghi | Độ ẩm đất (%) từ Potentiometer |
| `thietbi/DenLED` | ⬇️ Web điều khiển | 0=Tắt, 1=Bật |
| `thietbi/DenLED_brightness` | ⬇️ Web điều khiển | 0-100% |
| `thietbi/MayBom` | ⬇️ Web điều khiển | 0=Tắt, 1=Bật |
| `thietbi/MayBom_power` | ⬇️ Web điều khiển | 0-100% |
| `thietbi/Quat` | ⬇️ Web điều khiển | 0=Tắt, 1=Bật |
| `thietbi/Quat_speed` | ⬇️ Web điều khiển | 0-100% |

## Cách chạy trên Wokwi

### Bước 1: Tải file lên Wokwi
1. Truy cập [wokwi.com](https://wokwi.com)
2. Tạo project mới → **ESP32**
3. Copy nội dung `sketch.ino` vào editor
4. Copy nội dung `diagram.json` vào tab Diagram

### Bước 2: Thêm thư viện
Vào **Library Manager** trong Wokwi và thêm:
- `Firebase Arduino Client Library for ESP8266 and ESP32` (v4.4.14)
- `DHT sensor library` (v1.4.4)
- `Adafruit Unified Sensor` (v1.1.9)

### Bước 3: Chạy Simulation
1. Nhấn ▶️ **Start Simulation**
2. Xem Serial Monitor để theo dõi kết nối

### Bước 4: Kiểm tra trên Web Dashboard
1. Mở `WEB/lab1/index.html` trong trình duyệt
2. Giá trị cảm biến sẽ cập nhật real-time từ ESP32
3. Toggle/Slider thiết bị trên Web → LED tương ứng trên Wokwi sáng/tắt/mờ

## Cách PWM hoạt động

LED trong Wokwi mô phỏng thiết bị thực:
- **LED Vàng** (GPIO 26) → Đèn plant grow light (độ sáng = slider DenLED_brightness)
- **LED Xanh** (GPIO 27) → Máy bơm nước (độ sáng = slider MayBom_power)
- **LED Lá** (GPIO 14) → Quạt thông gió (độ sáng = slider Quat_speed)

Công thức: `PWM = (percent / 100) × 255`

## Debug

Xem Serial Monitor với baud rate **115200**:
```
[WiFi] Kết nối... ✅ 192.168.x.x
[Firebase] ✅ Sign-up ẩn danh thành công
[Sensor] Temp=28.5°C  Air=60%  Soil=45%
  💡LED=ON(80%)  💧PUMP=off(60%)  🌀FAN=ON(50%)
```
