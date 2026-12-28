namespace CargoTrack.Dtos
{
    public class ShipmentDetailDto : ShipmentSummaryDto
    {
        public string ReceiverPhone { get; set; } = string.Empty;
        public int SenderId { get; set; }
        public List<TrackingEventDto> TrackingEvents { get; set; } = new();
    }
}