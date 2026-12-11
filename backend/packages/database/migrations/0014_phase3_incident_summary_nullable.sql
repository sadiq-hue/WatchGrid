BEGIN;
ALTER TABLE intelligence.incidents ALTER COLUMN summary DROP NOT NULL;
COMMIT;
