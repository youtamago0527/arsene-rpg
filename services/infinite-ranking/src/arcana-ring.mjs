const PURCHASE_POINTS = 10_000;
const RESET_POINTS = 10_000;
export const arcanaBalanceSql = `
  (SELECT COALESCE(SUM(points), 0) FROM reward_ledger WHERE player_id = ?1)
  - (SELECT COALESCE(SUM(points), 0) FROM arcana_ring_transactions WHERE player_id = ?1)
`;

export async function getArcanaRing(db, playerId) {
  return db.prepare(`SELECT ${arcanaBalanceSql} AS points,
    ${PURCHASE_POINTS} AS purchasePoints, ${RESET_POINTS} AS resetPoints,
    EXISTS (SELECT 1 FROM arcana_ring_transactions WHERE player_id = ?1 AND kind = 'purchase') AS owned,
    (SELECT COUNT(*) FROM arcana_ring_transactions WHERE player_id = ?1 AND kind = 'reset') AS resetCount`)
    .bind(playerId).first();
}

export async function transactArcanaRing(db, playerId, requestId, kind, now, expectedResetCount) {
  const cost = kind === 'purchase' ? PURCHASE_POINTS : RESET_POINTS;
  // Read balance and insert in one write so simultaneous requests cannot overspend.
  const ownership = kind === 'reset' ? `AND EXISTS (
    SELECT 1 FROM arcana_ring_transactions WHERE player_id = ?1 AND kind = 'purchase')
    AND ?6 = (SELECT COUNT(*) FROM arcana_ring_transactions WHERE player_id = ?1 AND kind = 'reset')` : '';
  const query = db.prepare(`INSERT INTO arcana_ring_transactions (player_id, request_id, kind, points, created_at)
    SELECT ?1, ?2, ?3, ?4, ?5 WHERE (${arcanaBalanceSql}) >= ?4 ${ownership}
    ON CONFLICT DO NOTHING`);
  const params = [playerId, requestId, kind, cost, now];
  if (kind === 'reset') params.push(expectedResetCount);
  await query.bind(...params).run();
  const receipt = await db.prepare('SELECT kind FROM arcana_ring_transactions WHERE player_id = ? AND request_id = ?')
    .bind(playerId, requestId).first();
  const wallet = await getArcanaRing(db, playerId);
  if (receipt?.kind === kind || (kind === 'purchase' && wallet.owned)) return { wallet };
  if (kind === 'reset' && !wallet.owned) return { error: 'ring_not_owned' };
  if (kind === 'reset' && wallet.resetCount !== expectedResetCount) return { error: 'stale_ring' };
  return { error: 'insufficient_arcana_points' };
}
