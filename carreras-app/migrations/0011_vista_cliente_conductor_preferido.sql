-- El administrador puede ver la app como un cliente (sesión con vista de cliente)
ALTER TABLE sessions ADD COLUMN view_as TEXT;
-- El cliente puede elegir conductor al pedir una carrera (NULL = cualquiera)
ALTER TABLE trip_requests ADD COLUMN pref_driver_id TEXT;
