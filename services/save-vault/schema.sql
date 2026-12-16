CREATE TABLE IF NOT EXISTS snapshots(
 game TEXT NOT NULL, player TEXT NOT NULL, seq INTEGER NOT NULL, received INTEGER NOT NULL,
 kind TEXT NOT NULL, summary TEXT NOT NULL, sealed TEXT NOT NULL,
 PRIMARY KEY(game,player,seq)
);
CREATE INDEX IF NOT EXISTS age ON snapshots(received);
CREATE TABLE IF NOT EXISTS audit(game TEXT,player TEXT,action TEXT,at INTEGER);
CREATE TABLE IF NOT EXISTS devices(game TEXT,player TEXT,PRIMARY KEY(game,player));
