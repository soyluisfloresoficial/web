-- Conductores: usuarios con role='admin' y staff='driver' (permisos limitados en el servidor).
ALTER TABLE users ADD COLUMN staff TEXT;
ALTER TABLE users ADD COLUMN driver_vehicle TEXT;
ALTER TABLE users ADD COLUMN driver_plate TEXT;
ALTER TABLE users ADD COLUMN available INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN commission_pct REAL NOT NULL DEFAULT 0;
-- Estado de servicio de cada carrera (las existentes ya están hechas)
ALTER TABLE trips ADD COLUMN driver_id TEXT;
ALTER TABLE trips ADD COLUMN status TEXT NOT NULL DEFAULT 'completada';
ALTER TABLE trips ADD COLUMN status_at TEXT;
CREATE INDEX idx_trips_driver ON trips(driver_id, trip_date);
-- Caja: quién cobró cada pago y cuándo se liquidó al administrador
ALTER TABLE payments ADD COLUMN received_by TEXT;
ALTER TABLE payments ADD COLUMN settled_at TEXT;
ALTER TABLE trip_requests ADD COLUMN driver_id TEXT;
ALTER TABLE expenses ADD COLUMN driver_id TEXT;
