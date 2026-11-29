-- Suscripciones a notificaciones push (una por dispositivo)
CREATE TABLE push_subs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_push_user ON push_subs(user_id);
-- Claves de idempotencia: un cobro o una carrera enviados dos veces sin cobertura solo se guardan una vez
ALTER TABLE payments ADD COLUMN client_key TEXT;
CREATE UNIQUE INDEX idx_payments_key ON payments(client_key) WHERE client_key IS NOT NULL;
ALTER TABLE trips ADD COLUMN client_key TEXT;
CREATE UNIQUE INDEX idx_trips_key ON trips(client_key) WHERE client_key IS NOT NULL;
