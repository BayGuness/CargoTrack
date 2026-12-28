namespace CargoTrack.Dtos
{
    public class CreateShipmentDto
    {
        public string ReceiverName { get; set; } = string.Empty;
        public string ReceiverPhone { get; set; } = string.Empty;
        public string OriginCity { get; set; } = string.Empty;
        public string DestinationCity { get; set; } = string.Empty;
        public decimal WeightKg { get; set; }
    }
}