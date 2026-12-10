-- =====================================================================
-- Testul scriptului sql/08_drepturi_api.sql (lucrarea 6): hm_app adauga
-- masuratori numai prin procedura, care ruleaza cu drepturile proprietarului.
-- =====================================================================
DO $$
BEGIN
    ASSERT (SELECT prosecdef FROM pg_proc WHERE proname = 'sp_inregistreaza_masurare'),
           'procedura este SECURITY DEFINER';
    ASSERT (SELECT count(*) FROM pg_proc WHERE proname = 'sp_inregistreaza_masurare') = 1,
           'o singura procedura sp_inregistreaza_masurare (varianta veche este stearsa)';
    ASSERT has_function_privilege('hm_app',
           'sp_inregistreaza_masurare(varchar, varchar, numeric, timestamptz, bigint)', 'EXECUTE'),
           'hm_app poate apela procedura';
    ASSERT NOT has_function_privilege('hm_raport',
           'sp_inregistreaza_masurare(varchar, varchar, numeric, timestamptz, bigint)', 'EXECUTE'),
           'hm_raport NU poate apela procedura (REVOKE ... FROM PUBLIC)';
    ASSERT NOT has_table_privilege('hm_app', 'masuratori', 'INSERT'), 'hm_app NU insereaza direct masuratori';
    ASSERT NOT has_table_privilege('hm_app', 'alarme', 'INSERT'), 'hm_app NU insereaza direct alarme';
    ASSERT has_table_privilege('hm_app', 'masuratori', 'SELECT'), 'hm_app citeste masuratorile';
    ASSERT has_table_privilege('hm_app', 'pacienti', 'DELETE'), 'hm_app sterge pacienti (API-ul)';
END $$;

-- procedura intoarce id-ul masuratorii; apelata ca hm_app, triggerul tot creeaza alarma
BEGIN;
SET LOCAL ROLE hm_app;
DO $$
DECLARE v_id bigint;
BEGIN
    CALL sp_inregistreaza_masurare('HM-CARD-0001', 'HR', 131, now(), v_id);
    ASSERT v_id IS NOT NULL, 'procedura intoarce id-ul in p_id';
    ASSERT EXISTS (SELECT 1 FROM alarme WHERE masuratoare_id = v_id AND tip = 'PESTE_PRAG'),
           'pulsul 131 trebuie sa genereze o alarma';
END $$;
ROLLBACK;
