using CargoTrack.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Internal;


namespace CargoTrack.Data
{
    public class CargoTrackDbContext : DbContext
    {
        public CargoTrackDbContext(DbContextOptions<CargoTrackDbContext> options) : base(options)
        {
        }

        public DbSet<Role> Roles => Set<Role>();
        public DbSet<User> Users => Set<User>();
        public DbSet<Shipment> Shipments => Set<Shipment>();
        public DbSet<TrackingEvent> TrackingEvents => Set<TrackingEvent>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<Role>(entity =>
            {
                entity.Property(m => m.Name).IsRequired().HasMaxLength(50);
                entity.Property(m => m.Description).HasMaxLength(200);
                entity.HasIndex(m => m.Name).IsUnique();
            });

            modelBuilder.Entity<User>(entity =>
            {
                entity.Property(m => m.FullName).IsRequired().HasMaxLength(100);
                entity.Property(m => m.Email).IsRequired().HasMaxLength(150);
                entity.HasIndex(m => m.Email).IsUnique();

                entity.HasOne(m => m.Role)
                      .WithMany()
                      .HasForeignKey(m => m.RoleId)
                      .OnDelete(DeleteBehavior.Restrict);
            });

            modelBuilder.Entity<Shipment>(entity =>
            {
                entity.Property(m => m.TrackingCode).IsRequired().HasMaxLength(30);
                entity.HasIndex(m => m.TrackingCode).IsUnique();

                entity.Property(m => m.ReceiverName).IsRequired().HasMaxLength(100);
                entity.Property(m => m.ReceiverPhone).IsRequired().HasMaxLength(20);
                entity.Property(m => m.OriginCity).IsRequired().HasMaxLength(50);
                entity.Property(m => m.DestinationCity).IsRequired().HasMaxLength(50);
                entity.Property(m => m.WeightKg).IsRequired().HasPrecision(15, 2);

                entity.HasOne(m => m.Sender)
                      .WithMany(s => s.Shipments)
                      .HasForeignKey(s => s.SenderId)
                      .OnDelete(DeleteBehavior.Restrict);
            });

            modelBuilder.Entity<TrackingEvent>(entity =>
            {
                entity.Property(m => m.Location).IsRequired().HasMaxLength(100);
                entity.Property(m => m.Description).HasMaxLength(200);

                entity.HasOne(m => m.Shipment)
                      .WithMany(s => s.TrackingEvents)
                      .HasForeignKey(s => s.ShipmentId)
                      .OnDelete(DeleteBehavior.Cascade);
                
                entity.HasOne(m => m.RecordedByUser)
                      .WithMany()
                      .HasForeignKey(s => s.RecordedByUserId)
                      .OnDelete(DeleteBehavior.Restrict);
            });
        }
    }
}
