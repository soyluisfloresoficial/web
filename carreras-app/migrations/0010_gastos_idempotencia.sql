-- Un gasto reenviado sin cobertura solo se guarda una vez
ALTER TABLE expenses ADD COLUMN client_key TEXT;
CREATE UNIQUE INDEX idx_expenses_key ON expenses(client_key) WHERE client_key IS NOT NULL;
ALTER TABLE day_closes ADD COLUMN client_key TEXT;
CREATE UNIQUE INDEX idx_closes_key ON day_closes(client_key) WHERE client_key IS NOT NULL;
