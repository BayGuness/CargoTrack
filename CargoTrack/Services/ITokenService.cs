using CargoTrack.Entities;

namespace CargoTrack.Services
{
    public interface ITokenService
    {
        (string Token, DateTime ExpiresAt) GenerateToken(User user, string roleName);
    }
}