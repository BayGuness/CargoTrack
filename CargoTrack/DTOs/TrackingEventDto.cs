namespace CargoTrack.Dtos
{
    public class TrackingEventDto
    {
        public int Id { get; set; }
        public string Location { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string EventStatus { get; set; } = string.Empty;
        public string RecordedByUserName { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }
}