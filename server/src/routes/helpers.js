import { z } from 'zod';

const paginationSchema = (defaultSize, maxSize) =>
  z.object({
    page: z.coerce.number().int().min(1).catch(1),
    pageSize: z.coerce.number().int().min(1).max(maxSize).catch(defaultSize)
  });

export function pagination(query, { pageSize: defaultSize = 20, maxPageSize = 50 } = {}) {
  const { page, pageSize } = paginationSchema(defaultSize, maxPageSize).parse({
    page: query.page ?? 1,
    pageSize: query.pageSize ?? defaultSize
  });
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export const paginated = (items, total, page, pageSize) => ({
  items,
  total,
  page,
  pageSize,
  totalPages: Math.max(1, Math.ceil(total / pageSize))
});

export const idSchema = z.coerce.number({ invalid_type_error: 'Invalid id' }).int().positive('Invalid id');
