# CargoTrack

AYZ201 Web Servisleri ve API dönem projesi için yaptığım kargo takip ve gönderi yönetim uygulaması. Backend tarafında .NET 10 Web API, veritabanında PostgreSQL, gerçek zamanlı bildirimler için SignalR ve arayüzde React + Vite kullandım. Tüm sistem Docker Compose ile tek komutla ayağa kalkıyor.

## Tasarım Notları

### 1. Entity (Varlıklar ve İlişki)
Sistemin merkezinde kargo (`Shipment`) ve o kargonun hareketleri (`TrackingEvent`) arasında 1-N ilişki var:

- **Shipment (1):** `Id`, `TrackingCode` (benzersiz takip kodu, örn. `CT-2026-123456`), `ReceiverName`, `ReceiverPhone`, `OriginCity`, `DestinationCity`, `WeightKg`, `Status`, `SenderId`, `CreatedAt`.
- **TrackingEvent (N):** `Id`, `ShipmentId`, `Location`, `Description`, `EventStatus`, `RecordedByUserId`, `CreatedAt`.
- **User / Role:** Kullanıcıların şifreleri `BCrypt` ile hashlenip tutuluyor ve her kullanıcı bir rolle (`Sender` veya `Courier`) eşleşiyor.

### 2. Role (Roller ve Sahiplik)
Sistemde iki kullanıcı rolü ve giriş gerektirmeyen takip erişimi var:

- **Anonim Ziyaretçi:** Takip kodunu girerek giriş yapmadan kargonun güncel durumunu ve hareket geçmişini görebiliyor.
- **Sender (Gönderici):** Yeni kargo kaydı açabiliyor. Listeleme ve detay ekranlarında `ClaimTypes.NameIdentifier` üzerinden kontrol yapıldığı için yalnızca kendi oluşturduğu kargoları görebiliyor, hareket ekleyemiyor.
- **Courier (Kurye):** Sistemdeki bütün kargoları listeleyip detayını açabiliyor ve kargolara yeni hareket kaydı ekleyebiliyor.

### 3. State (Durum Akışı)
Bir kargonun yaşam döngüsü şu durumlardan geçiyor:

`Created` -> `InTransit` -> `OutForDelivery` -> `Delivered` (gerekirse `Cancelled`)

- `Delivered` (teslim edildi) veya `Cancelled` (iptal edildi) durumuna geçen kargoya artık yeni hareket eklenemiyor.
- Hareket eklenirken kargonun durumu tekrar `Created` olarak geri alınamıyor.

### 4. Validation ve Business Rules
Girdi kontrolleri `FluentValidation` ile, iş kuralları ise servis katmanında (`ShipmentService`) yapılıyor:

- Kargo oluştururken alıcı adı, telefon, çıkış ve varış şehri boş bırakılamıyor ve ağırlık pozitif aralıkta girilmek zorunda.
- Kayıt olurken geçerli e-posta, en az 6 karakterlik şifre ve izin verilen rol değeri (`Sender` / `Courier`) aranıyor.
- Hareket eklerken konum, açıklama ve geçerli durum bilgisi zorunlu.
- İş kuralı olarak; kapanmış (`Delivered` veya `Cancelled`) kargoya yeni hareket eklemeye çalışıldığında ya da durum tekrar `Created` yapılmak istendiğinde işlem durduruluyor ve `400 BadRequest` dönüyor. Ayrıca bir göndericinin başka bir göndericinin kargosuna erişmesine izin verilmiyor.

### 5. Event (Canlı Bildirimler)
Gerçek zamanlı güncellemeler için SignalR kullandım (`TrackingHub`, adres: `/hubs/tracking`). İki ayrı oda mantığı var:

- **Kargo takip odası:** Kullanıcı takip sayfasını veya kargo detayını açtığında takip koduna göre açılan odaya katılıyor (`JoinTrackingGroup`), sayfadan çıkınca ayrılıyor (`LeaveTrackingGroup`). Kurye yeni hareket eklediğinde o odaya `TrackingUpdated` bildirimi gidiyor ve açık ekranlar yenilemeden güncelleniyor.
- **Kurye odası:** Kurye paneli açıldığında `couriers` grubuna katılıyor (`JoinCouriersGroup`). Bir gönderici yeni kargo açtığında `ShipmentCreated` sinyali gidiyor ve kuryenin panel listesi kendi kendine yenileniyor.

## Kullanılan Teknolojiler

- **Backend (`CargoTrack/`):** .NET 10 Web API, Controller -> Service -> Generic Repository -> Data katmanlı yapı, DTO kullanımı, PostgreSQL 16 + EF Core (`Npgsql`), `FluentValidation`, `Serilog` (konsol + günlük `Logs/` dosyası), `BCrypt`, JWT authentication, SignalR, Scalar (`/scalar`).
- **Middleware:** İstek süresini ölçen `RequestTimingMiddleware` ve hataları tek tip JSON formatına çeviren `GlobalExceptionMiddleware`.
- **Frontend (`cargotrack-web/`):** React + Vite, React Router, her isteğe token ekleyen Axios interceptor, `@microsoft/signalr`, Nginx (`nginx:alpine`).
- **Sayfalama:** Liste ucunda `pageNumber` ve `pageSize` parametreleriyle `PagedResult<T>` yapısı kullanılıyor; arama ve durum filtresi destekleniyor.

## Çalıştırma (Docker Compose)

Bilgisayarda **Docker Desktop**'ın açık olması yeterli. Ayrıca `.NET`, `PostgreSQL` veya `Node.js` kurmak gerekmiyor. `5432`, `5146` ve `3000` portlarının boş olduğundan emin olun.

```bash
git clone [https://github.com/BayGuness/CargoTrack.git](https://github.com/BayGuness/CargoTrack.git)
cd CargoTrack
docker compose up --build -d
```

İlk çalıştırmada imajlar ineceği için biraz sürebilir. Servislerin ayakta olup olmadığını kontrol etmek için:

```bash
docker compose ps
```

Üç konteyner (`cargotrack-db`, `cargotrack-api`, `cargotrack-web`) çalıştıktan sonra:

- **Web arayüzü:** http://localhost:3000
- **API test arayüzü (Scalar):** http://localhost:5146/scalar
- **PostgreSQL:** `localhost:5432` (`cargotrack_db`)

Veritabanı boş açılsa bile API ilk kalkarken migration ve `DbSeeder` çalıştırıp tabloları ve başlangıç kayıtlarını otomatik oluşturuyor. Durdurmak için:

```bash
docker compose down
```

## Başlıca API Uçları

- `POST /api/Auth/register` - Yeni kullanıcı kaydı (`Sender` veya `Courier`)
- `POST /api/Auth/login` - Giriş ve JWT token alma
- `GET /api/Shipments/track/{trackingCode}` - Giriş gerektirmeyen takip sorgusu
- `GET /api/Shipments?pageNumber=1&pageSize=10` - Role ve sahipliğe göre sayfalı liste
- `GET /api/Shipments/{id}` - Kargo detayı ve hareket geçmişi
- `POST /api/Shipments` - Yeni kargo oluşturma (`Sender`)
- `POST /api/Shipments/{id}/events` - Hareket ekleme ve canlı bildirim yayını (`Courier`)

## Test Hesapları

`DbSeeder` ile gelen örnek hesaplar:

- **Gönderici (`Sender`):** `sender@cargotrack.com` / `123456`
- **Kurye (`Courier`):** `courier@cargotrack.com` / `123456`
