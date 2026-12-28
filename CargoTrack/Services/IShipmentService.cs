using CargoTrack.Common;
using CargoTrack.Dtos;
using CargoTrack.Enums;

namespace CargoTrack.Services
{
    public interface IShipmentService
    {
        Task<ShipmentDetailDto> CreateAsync(CreateShipmentDto dto, int senderId);
        Task<PagedResult<ShipmentSummaryDto>> GetPagedAsync(
            int userId,
            string userRole,
            int pageNumber,
            int pageSize,
            ShipmentStatus? status,
            string? search);
        Task<ShipmentDetailDto> GetByIdAsync(int id, int userId, string userRole);
        Task<ShipmentDetailDto> GetByTrackingCodeAsync(string trackingCode);
        Task<TrackingEventDto> AddTrackingEventAsync(int shipmentId, CreateTrackingEventDto dto, int courierId);
    }
}