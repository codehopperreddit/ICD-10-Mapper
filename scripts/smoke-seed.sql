-- Just enough data for scripts/smoke.mjs to run against an empty database.
INSERT INTO icd10_codes (code, description, category, chapter) VALUES
  ('E11.40', 'Type 2 diabetes mellitus with diabetic neuropathy, unspecified', 'E11', 'Ch 4: Endocrine, nutritional and metabolic diseases'),
  ('E11.9', 'Type 2 diabetes mellitus without complications', 'E11', 'Ch 4: Endocrine, nutritional and metabolic diseases'),
  ('I10', 'Essential (primary) hypertension', 'I10', 'Ch 9: Diseases of the circulatory system');
INSERT INTO icd10_hcc_mappings (icd10_code_id, hcc_v24, hcc_v28)
  SELECT id, 18, 37 FROM icd10_codes WHERE code = 'E11.40';
