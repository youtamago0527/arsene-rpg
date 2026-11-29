CREATE TABLE arcana_ring_transactions (
  player_id INTEGER NOT NULL REFERENCES players(id),
  request_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('purchase', 'reset')),
  points INTEGER NOT NULL CHECK(points > 0),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, request_id)
);

CREATE UNIQUE INDEX arcana_ring_one_purchase
  ON arcana_ring_transactions(player_id) WHERE kind = 'purchase';
