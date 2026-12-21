import { checkDbConnection } from '../config/db.js';

/**
 * Executes a lightweight SELECT 1 query to verify MySQL connectivity.
 */
export async function pingDatabase() {
  return checkDbConnection();
}
