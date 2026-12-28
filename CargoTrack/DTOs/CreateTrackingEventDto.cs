using CargoTrack.Enums;

namespace CargoTrack.Dtos
{
    public class CreateTrackingEventDto
    {
        public string Location { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public ShipmentStatus EventStatus { get; set; }
    }
}