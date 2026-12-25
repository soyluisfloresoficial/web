-- Ubicación del conductor (solo se guarda mientras tiene una carrera en servicio)
ALTER TABLE users ADD COLUMN last_lat REAL;
ALTER TABLE users ADD COLUMN last_lng REAL;
ALTER TABLE users ADD COLUMN last_loc_at TEXT;
-- Valoración del cliente
ALTER TABLE trips ADD COLUMN rating INTEGER;
ALTER TABLE trips ADD COLUMN rating_note TEXT;
ALTER TABLE trips ADD COLUMN rated_at TEXT;
-- Recibos numerados
ALTER TABLE payments ADD COLUMN receipt_no INTEGER;
UPDATE payments SET receipt_no = (SELECT COUNT(*) FROM payments p2 WHERE p2.created_at < payments.created_at OR (p2.created_at = payments.created_at AND p2.id <= payments.id));
-- Registro de cambios
CREATE TABLE audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  user_id TEXT,
  user_name TEXT,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  detail TEXT
);
CREATE INDEX idx_audit_at ON audit(at);
-- Cierres de jornada
CREATE TABLE day_closes (
  id TEXT PRIMARY KEY,
  driver_id TEXT NOT NULL,
  day TEXT NOT NULL,
  trips INTEGER NOT NULL,
  charged_cents INTEGER NOT NULL,
  cash_cents INTEGER NOT NULL,
  expenses_cents INTEGER NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_closes_driver ON day_closes(driver_id, day);
