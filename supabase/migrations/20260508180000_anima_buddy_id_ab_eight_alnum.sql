-- AnimaBuddy ID: "AB-" + tam 8 büyük harf veya rakam (ör. AB-XK7QP9M2); benzersiz.

CREATE OR REPLACE FUNCTION public._generate_anima_buddy_id ()
  RETURNS text
  LANGUAGE plpgsql
  AS $$
DECLARE
  chars constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  candidate text;
  suffix text;
  n int;
  i int;
  pos int;
BEGIN
  LOOP
    suffix := '';
    FOR i IN 1..8 LOOP
      pos := 1 + floor(random() * 36)::int;
      suffix := suffix || substr(chars, pos, 1);
    END LOOP;
    candidate := 'AB-' || suffix;
    SELECT COUNT(*) INTO n FROM public.profiles WHERE anima_buddy_id = candidate;
    EXIT WHEN n = 0;
  END LOOP;
  RETURN candidate;
END;
$$;

ALTER TABLE public.profiles DISABLE TRIGGER trg_profiles_before_update_anima_buddy;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_anima_buddy_id_format;

DO $$
DECLARE
  r record;
  old_ab text;
  new_ab text;
BEGIN
  FOR r IN
  SELECT
    id,
    anima_buddy_id
  FROM
    public.profiles
  LOOP
    IF r.anima_buddy_id ~ '^AB-[A-Z0-9]{8}$'
    AND char_length(r.anima_buddy_id) = 11 THEN
      CONTINUE;
    END IF;
    old_ab := r.anima_buddy_id;
    new_ab := public._generate_anima_buddy_id();
    UPDATE public.vet_owner_invites
    SET target_owner_anima_buddy_id = new_ab
    WHERE
      target_owner_anima_buddy_id IS NOT DISTINCT FROM old_ab;
    UPDATE public.profiles
    SET anima_buddy_id = new_ab
    WHERE
      id = r.id;
  END LOOP;
END
$$;

ALTER TABLE public.profiles ADD CONSTRAINT profiles_anima_buddy_id_format CHECK (
  anima_buddy_id ~ '^AB-[A-Z0-9]{8}$'
);

ALTER TABLE public.profiles ENABLE TRIGGER trg_profiles_before_update_anima_buddy;
