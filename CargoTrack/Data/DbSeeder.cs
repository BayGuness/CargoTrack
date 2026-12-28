using CargoTrack.Common;
using CargoTrack.Entities;
using CargoTrack.Enums;
using Microsoft.EntityFrameworkCore;

namespace CargoTrack.Data
{
    public static class DbSeeder
    {
        public static async Task SeedAsync(CargoTrackDbContext context)
        {
            // 1. Roller yoksa ekle
            if (!await context.Roles.AnyAsync())
            {
                context.Roles.AddRange(
                    new Role { Name = RoleNames.Sender },
                    new Role { Name = RoleNames.Courier }
                );
                await context.SaveChangesAsync();
            }

            // 2. Kullanıcılar yoksa örnek Sender ve Courier ekle
            if (!await context.Users.AnyAsync())
            {
                var senderRole = await context.Roles.FirstAsync(r => r.Name == RoleNames.Sender);
                var courierRole = await context.Roles.FirstAsync(r => r.Name == RoleNames.Courier);

                context.Users.AddRange(
                    new User
                    {
                        FullName = "Ahmet Yılmaz",
                        Email = "sender@cargotrack.com",
                        PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
                        RoleId = senderRole.Id,
                        IsActive = true
                    },
                    new User
                    {
                        FullName = "Mehmet Kurye",
                        Email = "courier@cargotrack.com",
                        PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
                        RoleId = courierRole.Id,
                        IsActive = true
                    }
                );
                await context.SaveChangesAsync();
            }

            // 3. Kargolar yoksa örnek gönderi ve hareketler ekle
            if (!await context.Shipments.AnyAsync())
            {
                var sender = await context.Users.FirstAsync(u => u.Email == "sender@cargotrack.com");
                var courier = await context.Users.FirstAsync(u => u.Email == "courier@cargotrack.com");

                var shipment1 = new Shipment
                {
                    TrackingCode = "CT-2026-0001",
                    ReceiverName = "Ayşe Demir",
                    ReceiverPhone = "05551112233",
                    OriginCity = "Adana",
                    DestinationCity = "Ankara",
                    WeightKg = 2.50m,
                    Status = ShipmentStatus.InTransit,
                    SenderId = sender.Id,
                    TrackingEvents = new List<TrackingEvent>
                    {
                        new TrackingEvent
                        {
                            Location = "Adana Şubesi",
                            Description = "Kargo teslim alındı ve sisteme işlendi.",
                            EventStatus = ShipmentStatus.Created,
                            RecordedByUserId = sender.Id
                        },
                        new TrackingEvent
                        {
                            Location = "Pozantı Aktarma Merkezi",
                            Description = "Kargo transfer aracına yüklendi, yola çıktı.",
                            EventStatus = ShipmentStatus.InTransit,
                            RecordedByUserId = courier.Id
                        }
                    }
                };

                var shipment2 = new Shipment
                {
                    TrackingCode = "CT-2026-0002",
                    ReceiverName = "Can Kaya",
                    ReceiverPhone = "05324445566",
                    OriginCity = "Adana",
                    DestinationCity = "İzmir",
                    WeightKg = 1.20m,
                    Status = ShipmentStatus.Created,
                    SenderId = sender.Id,
                    TrackingEvents = new List<TrackingEvent>
                    {
                        new TrackingEvent
                        {
                            Location = "Adana Merkez",
                            Description = "Gönderi kaydı oluşturuldu.",
                            EventStatus = ShipmentStatus.Created,
                            RecordedByUserId = sender.Id
                        }
                    }
                };

                context.Shipments.AddRange(shipment1, shipment2);
                await context.SaveChangesAsync();
            }
        }
    }
}