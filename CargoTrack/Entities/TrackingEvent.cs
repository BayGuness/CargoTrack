using CargoTrack.Enums;

namespace CargoTrack.Entities
{
    public class TrackingEvent : BaseEntity
    {
        public string Location { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public ShipmentStatus EventStatus { get; set; }

        public int ShipmentId { get; set; }
        public Shipment? Shipment { get; set; }

        public int RecordedByUserId { get; set; }
        public User? RecordedByUser { get; set; }
    }
}
