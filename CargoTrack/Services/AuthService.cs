using CargoTrack.Common;
using CargoTrack.Dtos;
using CargoTrack.Entities;
using CargoTrack.Repositories;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace CargoTrack.Services
{
    public class AuthService : IAuthService
    {
        private readonly IGenericRepository<User> _userRepository;
        private readonly IGenericRepository<Role> _roleRepository;
        private readonly ITokenService _tokenService;
        private readonly IValidator<RegisterRequestDto> _registerValidator;
        private readonly IValidator<LoginRequestDto> _loginValidator;

        public AuthService(
            IGenericRepository<User> userRepository,
            IGenericRepository<Role> roleRepository,
            ITokenService tokenService,
            IValidator<RegisterRequestDto> registerValidator,
            IValidator<LoginRequestDto> loginValidator)
        {
            _userRepository = userRepository;
            _roleRepository = roleRepository;
            _tokenService = tokenService;
            _registerValidator = registerValidator;
            _loginValidator = loginValidator;
        }

        public async Task<AuthResponseDto> RegisterAsync(RegisterRequestDto dto)
        {
            await _registerValidator.ValidateAndThrowAsync(dto);

            var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

            var emailExists = await _userRepository.Query()
                .AnyAsync(u => u.Email.ToLower() == normalizedEmail);

            if (emailExists)
                throw new BusinessException("Bu e-posta adresi ile kayıtlı bir kullanıcı zaten mevcut.");

            var role = await _roleRepository.Query()
                .FirstOrDefaultAsync(r => r.Name == dto.Role);

            if (role == null)
                throw new BusinessException($"'{dto.Role}' rolü sistemde tanımlı değil.");

            var user = new User
            {
                FullName = dto.FullName.Trim(),
                Email = normalizedEmail,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
                RoleId = role.Id,
                IsActive = true
            };

            await _userRepository.AddAsync(user);

            var (token, expiresAt) = _tokenService.GenerateToken(user, role.Name);

            return new AuthResponseDto
            {
                Token = token,
                ExpiresAt = expiresAt,
                UserId = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Role = role.Name
            };
        }

        public async Task<AuthResponseDto> LoginAsync(LoginRequestDto dto)
        {
            await _loginValidator.ValidateAndThrowAsync(dto);

            var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

            var user = await _userRepository.Query()
                .Include(u => u.Role)
                .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail);

            if (user == null || !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
                throw new UnauthorizedAccessException("E-posta veya şifre hatalı.");

            if (!user.IsActive)
                throw new ForbiddenException("Hesabınız pasif durumdadır.");

            var roleName = user.Role.Name;
            var (token, expiresAt) = _tokenService.GenerateToken(user, roleName);

            return new AuthResponseDto
            {
                Token = token,
                ExpiresAt = expiresAt,
                UserId = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                Role = roleName
            };
        }
    }
}