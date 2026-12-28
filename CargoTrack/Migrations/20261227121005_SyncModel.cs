using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CargoTrack.Migrations
{
    /// <inheritdoc />
    public partial class SyncModel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "RecieverPhone",
                table: "Shipments",
                newName: "ReceiverPhone");

            migrationBuilder.RenameColumn(
                name: "RecieverName",
                table: "Shipments",
                newName: "ReceiverName");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "ReceiverPhone",
                table: "Shipments",
                newName: "RecieverPhone");

            migrationBuilder.RenameColumn(
                name: "ReceiverName",
                table: "Shipments",
                newName: "RecieverName");
        }
    }
}
