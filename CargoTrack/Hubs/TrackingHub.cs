using Microsoft.AspNetCore.SignalR;

namespace CargoTrack.Hubs
{
    public class TrackingHub : Hub
    {
        public async Task JoinTrackingGroup(string trackingCode)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, trackingCode.Trim().ToUpperInvariant());

        }

        public async Task LeaveTrackingGroup(string trackingCode)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, trackingCode.Trim().ToUpperInvariant());
        }

        public Task JoinCouriersGroup()
            => Groups.AddToGroupAsync(Context.ConnectionId, "couriers");

        public Task LeaveCouriersGroup()
            => Groups.RemoveFromGroupAsync(Context.ConnectionId, "couriers");

    }
}