INSERT INTO app_2528_departments (name) VALUES
  ('Engineering'),
  ('Product'),
  ('Design'),
  ('Marketing'),
  ('Sales'),
  ('Customer Support'),
  ('HR'),
  ('Finance');

-- Note: Profile seeding requires actual auth.users entries, so this is illustrative
-- In practice, profiles are created via trigger on auth.users insert
-- Example:
-- INSERT INTO app_2528_profiles (id, full_name, role, department_id) VALUES
--   ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Alice Johnson', 'employee', (SELECT id FROM app_2528_departments WHERE name = 'Engineering')),
--   ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12', 'Bob Smith', 'manager', (SELECT id FROM app_2528_departments WHERE name = 'Engineering'));