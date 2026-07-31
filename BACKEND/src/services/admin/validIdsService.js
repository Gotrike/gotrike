const pool = require('../../config/db');

const listValidIds = async () => {
  const result = await pool.query(`
    SELECT
      v.id,
      v.name,
      v.description,
      v.is_active,
      v.created_at,
      (
        (SELECT COUNT(*)::int FROM passenger_profiles WHERE valid_id_id = v.id)
        + (SELECT COUNT(*)::int FROM driver_profiles WHERE valid_id_id = v.id)
      ) AS usage_count
    FROM valid_ids v
    ORDER BY v.name ASC
  `);
  return result.rows;
};

const createValidId = async ({ name, description, isActive = true }) => {
  const result = await pool.query(
    `INSERT INTO valid_ids (name, description, is_active)
     VALUES ($1, $2, $3)
     RETURNING id, name, description, is_active, created_at`,
    [name.trim(), description?.trim() || null, isActive !== false]
  );
  const row = result.rows[0];
  return { ...row, usage_count: 0 };
};

const updateValidId = async (id, { name, description, isActive }) => {
  const result = await pool.query(
    `UPDATE valid_ids
     SET
       name = COALESCE($2, name),
       description = COALESCE($3, description),
       is_active = COALESCE($4, is_active)
     WHERE id = $1
     RETURNING id, name, description, is_active, created_at`,
    [
      id,
      name !== undefined ? name.trim() : null,
      description !== undefined ? (description?.trim() || null) : null,
      isActive !== undefined ? isActive : null,
    ]
  );

  if (result.rows.length === 0) return null;

  const usage = await pool.query(
    `SELECT (
       (SELECT COUNT(*)::int FROM passenger_profiles WHERE valid_id_id = $1)
       + (SELECT COUNT(*)::int FROM driver_profiles WHERE valid_id_id = $1)
     ) AS usage_count`,
    [id]
  );

  return { ...result.rows[0], usage_count: usage.rows[0].usage_count };
};

const deleteValidId = async (id) => {
  const usage = await pool.query(
    `SELECT (
       (SELECT COUNT(*)::int FROM passenger_profiles WHERE valid_id_id = $1)
       + (SELECT COUNT(*)::int FROM driver_profiles WHERE valid_id_id = $1)
     ) AS usage_count`,
    [id]
  );

  if (usage.rows[0].usage_count > 0) {
    const error = new Error('Cannot delete an ID type that is assigned to user profiles');
    error.status = 400;
    throw error;
  }

  const result = await pool.query(
    'DELETE FROM valid_ids WHERE id = $1 RETURNING id',
    [id]
  );
  return result.rows[0] || null;
};

module.exports = {
  listValidIds,
  createValidId,
  updateValidId,
  deleteValidId,
};
