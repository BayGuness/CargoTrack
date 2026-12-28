using CargoTrack.Enums;

namespace CargoTrack.Entities
{
    public class Shipment : BaseEntity
    {
        public string TrackingCode { get; set; } = string.Empty;
        public string ReceiverName { get; set; } = string.Empty;
        public string ReceiverPhone { get; set; } = string.Empty;
        public string OriginCity { get; set; } = string.Empty;
        public string DestinationCity { get; set; } = string.Empty;
        public decimal WeightKg { get; set; }
        public ShipmentStatus Status { get; set; } = ShipmentStatus.Created;

        public int SenderId { get; set; }
        public User? Sender { get; set; }

        public ICollection<TrackingEvent> TrackingEvents { get; set; } = new List<TrackingEvent>();
    }
}
