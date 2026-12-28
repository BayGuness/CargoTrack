using CargoTrack.Data;
using CargoTrack.Entities;
using Microsoft.EntityFrameworkCore;

namespace CargoTrack.Repositories
{
    public class EfGenericRepositories<T> : IGenericRepository<T> where T : BaseEntity
    {
        protected readonly CargoTrackDbContext dbContext;
        protected readonly DbSet<T> dbSet;

        public EfGenericRepositories(CargoTrackDbContext _dbContext)
        {
            dbContext = _dbContext;
            dbSet = _dbContext.Set<T>();
        }

        public IQueryable<T> Query()
        {
            return dbSet.AsQueryable();
        }

        public async Task<T> AddAsync(T entity)
        {
            await dbSet.AddAsync(entity);
            await dbContext.SaveChangesAsync();
            return entity;
        }

        public async Task DeleteAsync(int id)
        {
            var entity = await GetByIdAsync(id);
            if (entity != null)
            {
                dbSet.Remove(entity);
                await dbContext.SaveChangesAsync();
            }
        }

        public async Task<IReadOnlyList<T>> GetAllAsync()
        {
            return await dbSet.AsNoTracking().ToListAsync();
        }

        public async Task<T?> GetByIdAsync(int id)
        {
            return await dbSet.FindAsync(id);
        }

        public async Task UpdateAsync(T entity)
        {
            dbContext.Entry(entity).State = EntityState.Modified;
            await dbContext.SaveChangesAsync();
        }


    }
}
