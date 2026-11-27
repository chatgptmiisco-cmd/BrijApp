/**
 * The non-trivial ledger queries, shared by the repository and by tests that run them against a real
 * SQLite engine, so the tested SQL is exactly the shipped SQL.
 */

/** Daily net totals for a goal in a local-date range. Params: ownerId, goalId, from, to. */
export const SQL_DAILY_TOTALS = `SELECT local_date, SUM(delta) AS s FROM sankalp_events
       WHERE owner_id = ? AND goal_id = ? AND local_date BETWEEN ? AND ?
       GROUP BY local_date`;

/**
 * Latest positive entry of a day that has not already been corrected: the target of "Undo".
 * Params: ownerId, goalId, localDate.
 */
export const SQL_LAST_UNDOABLE = `SELECT e.id, e.delta FROM sankalp_events e
       WHERE e.owner_id = ? AND e.goal_id = ? AND e.local_date = ? AND e.delta > 0
         AND NOT EXISTS (SELECT 1 FROM sankalp_events c WHERE c.correction_of = e.id)
       ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1`;

/**
 * Edit a goal's title and target. Kind, cadence, unit and start date are deliberately NOT editable:
 * changing them would rewrite what past entries meant. The version counter moves so sync can see it.
 */
export const SQL_UPDATE_GOAL = `UPDATE sankalp_definitions
   SET title = ?, target = ?, updated_at = ?, version = version + 1
 WHERE owner_id = ? AND id = ? AND status != 'archived'`;
