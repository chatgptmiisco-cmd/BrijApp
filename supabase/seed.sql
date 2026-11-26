-- SYNTHETIC local/staging seed. Contains NO surveyed geography and NO spiritual content.
insert into public.feature_flags (key, enabled, note) values
  ('module.yatra', true, 'Yatra recording'),
  ('module.sankalp', true, 'Sankalp goals'),
  ('module.shravan', false, 'Braj Shravan (not built)'),
  ('module.passport', false, 'Passport (not built)'),
  ('module.parivar', false, 'Parivar (not built)'),
  ('module.seva', false, 'Seva (not built)'),
  ('cloud_backup', false, 'Server kill switch for cloud backup')
on conflict (key) do nothing;
