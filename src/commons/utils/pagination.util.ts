export interface PaginationMeta {
  totalItems: number;
  itemCount: number;
  itemsPerPage: number;
  totalPages: number;
  currentPage: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: PaginationMeta;
}

/**
 * Computes the skip and take values for pagination.
 *
 * @param page - Current page number (default is 1)
 * @param limit - Number of data per page (default is 20)
 * @returns Object with skip and take for the database query.
 */
export function getPaginationOptions(
  page: number = 1,
  limit: number = 20,
): { skip: number; take: number } {
  const safePage = page > 0 ? page : 1;
  const safeLimit = limit > 0 ? limit : 20;
  const skip = (safePage - 1) * safeLimit;
  return { skip, take: safeLimit };
}

/**
 * Wraps the results and metadata into a paginated response.
 *
 * @param data - Array of data from the query
 * @param totalItems - Total number of data in the database
 * @param page - Current page number
 * @param limit - Number of data per page
 * @returns A paginated result containing data and meta information.
 */
export function paginate<T>(
  data: T[],
  totalItems: number,
  page: number = 1,
  limit: number = 20,
): PaginatedResult<T> {
  const totalPages = Math.ceil(totalItems / limit);
  return {
    data,
    meta: {
      totalItems,
      itemCount: data.length,
      itemsPerPage: limit,
      totalPages,
      currentPage: page,
    },
  };
}
