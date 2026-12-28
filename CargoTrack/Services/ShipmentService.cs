using CargoTrack.Common;
using CargoTrack.Dtos;
using CargoTrack.Entities;
using CargoTrack.Enums;
using CargoTrack.Hubs;
using CargoTrack.Repositories;
using FluentValidation;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace CargoTrack.Services
{
    public class ShipmentService : IShipmentService
    {
        private readonly IGenericRepository<Shipment> _shipmentRepository;
        private readonly IGenericRepository<TrackingEvent> _trackingEventRepository;
        private readonly IGenericRepository<User> _userRepository;
        private readonly IValidator<CreateShipmentDto> _createShipmentValidator;
        private readonly IValidator<CreateTrackingEventDto> _createEventValidator;
        private readonly IHubContext<TrackingHub> _hubContext;

        public ShipmentService(
            IGenericRepository<Shipment> shipmentRepository,
            IGenericRepository<TrackingEvent> trackingEventRepository,
            IGenericRepository<User> userRepository,
            IValidator<CreateShipmentDto> createShipmentValidator,
            IValidator<CreateTrackingEventDto> createEventValidator,
            IHubContext<TrackingHub> hubContext)
        {
            _shipmentRepository = shipmentRepository;
            _trackingEventRepository = trackingEventRepository;
            _userRepository = userRepository;
            _createShipmentValidator = createShipmentValidator;
            _createEventValidator = createEventValidator;
            _hubContext = hubContext;
        }

        public async Task<ShipmentDetailDto> CreateAsync(CreateShipmentDto dto, int senderId)
        {
            await _createShipmentValidator.ValidateAndThrowAsync(dto);

            var sender = await _userRepository.GetByIdAsync(senderId)
                ?? throw new NotFoundException("Gönderici kullanıcı bulunamadı.");

            var trackingCode = await GenerateUniqueTrackingCodeAsync();

            var shipment = new Shipment
            {
                TrackingCode = trackingCode,
                ReceiverName = dto.ReceiverName.Trim(),
                ReceiverPhone = dto.ReceiverPhone.Trim(),
                OriginCity = dto.OriginCity.Trim(),
                DestinationCity = dto.DestinationCity.Trim(),
                WeightKg = dto.WeightKg,
                Status = ShipmentStatus.Created,
                SenderId = sender.Id,
                TrackingEvents = new List<TrackingEvent>
                {
                    new TrackingEvent
                    {
                        Location = $"{dto.OriginCity.Trim()} Şubesi",
                        Description = "Gönderi kaydı oluşturuldu.",
                        EventStatus = ShipmentStatus.Created,
                        RecordedByUserId = sender.Id
                    }
                }
            };

            await _shipmentRepository.AddAsync(shipment);
            await _hubContext.Clients.Group("couriers").SendAsync(
            "ShipmentCreated",
            new { id = shipment.Id, trackingCode = shipment.TrackingCode }
            );
            return await GetByIdAsync(shipment.Id, senderId, RoleNames.Sender);
        }

        public async Task<PagedResult<ShipmentSummaryDto>> GetPagedAsync(
            int userId,
            string userRole,
            int pageNumber,
            int pageSize,
            ShipmentStatus? status,
            string? search)
        {
            pageNumber = pageNumber < 1 ? 1 : pageNumber;
            pageSize = pageSize is < 1 or > 50 ? 10 : pageSize;

            var query = _shipmentRepository.Query()
                .Include(s => s.Sender)
                .AsQueryable();

            // Sahiplik kuralı: Sender yalnızca kendi kargolarını görebilir
            if (userRole == RoleNames.Sender)
            {
                query = query.Where(s => s.SenderId == userId);
            }

            if (status.HasValue)
            {
                query = query.Where(s => s.Status == status.Value);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLower();
                query = query.Where(s =>
                    s.TrackingCode.ToLower().Contains(term) ||
                    s.ReceiverName.ToLower().Contains(term) ||
                    s.DestinationCity.ToLower().Contains(term));
            }

            var totalCount = await query.CountAsync();

            var items = await query
                .OrderByDescending(s => s.CreatedAt)
                .Skip((pageNumber - 1) * pageSize)
                .Take(pageSize)
                .Select(s => new ShipmentSummaryDto
                {
                    Id = s.Id,
                    TrackingCode = s.TrackingCode,
                    ReceiverName = s.ReceiverName,
                    OriginCity = s.OriginCity,
                    DestinationCity = s.DestinationCity,
                    WeightKg = s.WeightKg,
                    Status = s.Status.ToString(),
                    SenderName = s.Sender.FullName,
                    CreatedAt = s.CreatedAt
                })
                .ToListAsync();

            return new PagedResult<ShipmentSummaryDto>
            {
                Items = items,
                PageNumber = pageNumber,
                PageSize = pageSize,
                TotalCount = totalCount
            };
        }

        public async Task<ShipmentDetailDto> GetByIdAsync(int id, int userId, string userRole)
        {
            var shipment = await _shipmentRepository.Query()
                .Include(s => s.Sender)
                .Include(s => s.TrackingEvents)
                    .ThenInclude(e => e.RecordedByUser)
                .FirstOrDefaultAsync(s => s.Id == id);

            if (shipment == null)
                throw new NotFoundException($"ID'si {id} olan kargo bulunamadı.");

            if (userRole == RoleNames.Sender && shipment.SenderId != userId)
                throw new ForbiddenException("Başka bir kullanıcıya ait kargoyu görüntüleyemezsiniz.");

            return MapToDetailDto(shipment);
        }

        public async Task<ShipmentDetailDto> GetByTrackingCodeAsync(string trackingCode)
        {
            var normalized = trackingCode.Trim().ToUpperInvariant();

            var shipment = await _shipmentRepository.Query()
                .Include(s => s.Sender)
                .Include(s => s.TrackingEvents)
                    .ThenInclude(e => e.RecordedByUser)
                .FirstOrDefaultAsync(s => s.TrackingCode.ToUpper() == normalized);

            if (shipment == null)
                throw new NotFoundException($"'{trackingCode}' takip numaralı kargo bulunamadı.");

            return MapToDetailDto(shipment);
        }

        public async Task<TrackingEventDto> AddTrackingEventAsync(int shipmentId, CreateTrackingEventDto dto, int courierId)
        {
            await _createEventValidator.ValidateAndThrowAsync(dto);

            var shipment = await _shipmentRepository.Query()
                .FirstOrDefaultAsync(s => s.Id == shipmentId);

            if (shipment == null)
                throw new NotFoundException($"ID'si {shipmentId} olan kargo bulunamadı.");

            // İş kuralı: Teslim edilmiş veya iptal edilmiş kargoya yeni hareket eklenemez
            if (shipment.Status == ShipmentStatus.Delivered || shipment.Status == ShipmentStatus.Cancelled)
                throw new BusinessException($"'{shipment.Status}' durumundaki kargoya yeni hareket eklenemez.");

            if (dto.EventStatus == ShipmentStatus.Created)
                throw new BusinessException("Kargo durumu tekrar 'Created' olarak güncellenemez.");

            var courier = await _userRepository.GetByIdAsync(courierId)
                ?? throw new NotFoundException("Kurye kullanıcı bulunamadı.");

            var trackingEvent = new TrackingEvent
            {
                ShipmentId = shipment.Id,
                Location = dto.Location.Trim(),
                Description = dto.Description.Trim(),
                EventStatus = dto.EventStatus,
                RecordedByUserId = courier.Id
            };

            await _trackingEventRepository.AddAsync(trackingEvent);

            shipment.Status = dto.EventStatus;
            await _shipmentRepository.UpdateAsync(shipment);

            var eventDto = new TrackingEventDto
            {
                Id = trackingEvent.Id,
                Location = trackingEvent.Location,
                Description = trackingEvent.Description,
                EventStatus = trackingEvent.EventStatus.ToString(),
                RecordedByUserName = courier.FullName,
                CreatedAt = trackingEvent.CreatedAt
            };

            // SignalR ile o kargo kodunu dinleyen istemcilere anlık bildirim gönder
            await _hubContext.Clients
                .Group(shipment.TrackingCode.ToUpperInvariant())
                .SendAsync("TrackingUpdated", new
                {
                    shipment.TrackingCode,
                    Status = shipment.Status.ToString(),
                    LatestEvent = eventDto
                });

            return eventDto;
        }

        private async Task<string> GenerateUniqueTrackingCodeAsync()
        {
            string code;
            do
            {
                var randomPart = Random.Shared.Next(100000, 999999);
                code = $"CT-{DateTime.UtcNow.Year}-{randomPart}";
            }
            while (await _shipmentRepository.Query().AnyAsync(s => s.TrackingCode == code));

            return code;
        }

        private static ShipmentDetailDto MapToDetailDto(Shipment shipment)
        {
            return new ShipmentDetailDto
            {
                Id = shipment.Id,
                TrackingCode = shipment.TrackingCode,
                ReceiverName = shipment.ReceiverName,
                ReceiverPhone = shipment.ReceiverPhone,
                OriginCity = shipment.OriginCity,
                DestinationCity = shipment.DestinationCity,
                WeightKg = shipment.WeightKg,
                Status = shipment.Status.ToString(),
                SenderId = shipment.SenderId,
                SenderName = shipment.Sender.FullName,
                CreatedAt = shipment.CreatedAt,
                TrackingEvents = shipment.TrackingEvents
                    .OrderByDescending(e => e.CreatedAt)
                    .Select(e => new TrackingEventDto
                    {
                        Id = e.Id,
                        Location = e.Location,
                        Description = e.Description,
                        EventStatus = e.EventStatus.ToString(),
                        RecordedByUserName = e.RecordedByUser?.FullName ?? "Sistem",
                        CreatedAt = e.CreatedAt
                    })
                    .ToList()
            };
        }
    }
}