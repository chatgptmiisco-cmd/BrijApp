-- Rollback for 20261224000000_app_icon_remote_config.sql. Removes only what that migration added; nothing else depends on it.
-- The mobile app treats a missing/failed config call as "do nothing", so it keeps working with its current icon.
drop function if exists public.admin_app_icon_schedule_delete(uuid, text);
drop function if exists public.admin_app_icon_schedule_save(uuid, text, text, timestamp, timestamp, boolean, text);
drop function if exists public.admin_app_icon_set_available(text, boolean, text);
drop function if exists public.admin_app_icon_settings_set(boolean, text, text, text);
drop function if exists public.admin_app_icons();
drop function if exists public.get_app_icon_config();
drop table if exists public.app_icon_schedules;
drop table if exists public.app_icon_settings;
drop table if exists public.app_icon_catalogue;
