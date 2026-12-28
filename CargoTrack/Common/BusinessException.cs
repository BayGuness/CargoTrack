namespace CargoTrack.Common
{
    public class BusinessException: Exception
    {
        public BusinessException(string message) : base(message) { }
    }
}
