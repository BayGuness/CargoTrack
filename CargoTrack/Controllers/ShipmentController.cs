using System.Security.Claims;
using CargoTrack.Common;
using CargoTrack.Dtos;
using CargoTrack.Enums;
using CargoTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CargoTrack.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ShipmentsController : ControllerBase
    {
        private readonly IShipmentService _shipmentService;

        public ShipmentsController(IShipmentService shipmentService)
        {
            _shipmentService = shipmentService;
        }

        [Authorize(Roles = RoleNames.Sender)]
        [HttpPost]
        public async Task<ActionResult<ShipmentDetailDto>> Create([FromBody] CreateShipmentDto dto)
        {
            var userId = GetCurrentUserId();
            var created = await _shipmentService.CreateAsync(dto, userId);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [Authorize]
        [HttpGet]
        public async Task<ActionResult<PagedResult<ShipmentSummaryDto>>> GetPaged(
            [FromQuery] int pageNumber = 1,
            [FromQuery] int pageSize = 10,
            [FromQuery] ShipmentStatus? status = null,
            [FromQuery] string? search = null)
        {
            var result = await _shipmentService.GetPagedAsync(
                GetCurrentUserId(),
                GetCurrentUserRole(),
                pageNumber,
                pageSize,
                status,
                search);

            return Ok(result);
        }

        [Authorize]
        [HttpGet("{id:int}")]
        public async Task<ActionResult<ShipmentDetailDto>> GetById(int id)
        {
            var result = await _shipmentService.GetByIdAsync(id, GetCurrentUserId(), GetCurrentUserRole());
            return Ok(result);
        }

        [AllowAnonymous]
        [HttpGet("track/{trackingCode}")]
        public async Task<ActionResult<ShipmentDetailDto>> TrackByCode(string trackingCode)
        {
            var result = await _shipmentService.GetByTrackingCodeAsync(trackingCode);
            return Ok(result);
        }

        [Authorize(Roles = RoleNames.Courier)]
        [HttpPost("{id:int}/events")]
        public async Task<ActionResult<TrackingEventDto>> AddTrackingEvent(
            int id,
            [FromBody] CreateTrackingEventDto dto)
        {
            var result = await _shipmentService.AddTrackingEventAsync(id, dto, GetCurrentUserId());
            return StatusCode(StatusCodes.Status201Created, result);
        }

        private int GetCurrentUserId()
        {
            var idClaim = User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? throw new UnauthorizedAccessException("Kullanıcı kimliği bulunamadı.");
            return int.Parse(idClaim);
        }

        private string GetCurrentUserRole()
        {
            return User.FindFirstValue(ClaimTypes.Role)
                ?? throw new UnauthorizedAccessException("Kullanıcı rolü bulunamadı.");
        }
    }
}