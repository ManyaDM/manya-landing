-- Agenda round 6: public slots are 30 minutes, matching the "30 min" availability blocks.
-- Run AFTER supabase/agenda_003.sql. Idempotent: safe to run more than once in the Supabase SQL editor.
--
-- Before this change the global default was 20 minutes, so a "30 min" block produced a 20-min meeting and a
-- 2h block 6 slots. The default is now 30 minutes with a 30-minute step: a 30-min block is exactly one slot
-- and a 2h block is four. Only the old default (20) is migrated; a value set from the admin panel is kept,
-- and per-person overrides on agenda_staff are left untouched.

update public.agenda_settings
   set value = jsonb_set(value, '{meeting_minutes}', '30'::jsonb),
       updated_at = now()
 where key = 'defaults'
   and (value->>'meeting_minutes') = '20';
