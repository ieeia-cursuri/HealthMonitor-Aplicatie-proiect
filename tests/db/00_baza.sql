-- =====================================================================
-- Testul bazei de date (Anexa A): baza creata automat din sql/01-06
-- are tabelele, datele, view-urile, rutinele si rolurile asteptate.
-- =====================================================================
DO $$
DECLARE n bigint;
BEGIN
    SELECT count(*) INTO n FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      AND table_name IN ('medici', 'pacienti', 'parametri', 'dispozitive', 'dispozitiv_parametri',
                         'masuratori', 'alarme', 'consultatii', 'audit_pacienti');
    ASSERT n = 9, format('trebuie sa existe cele 9 tabele, exista %s', n);

    ASSERT (SELECT count(*) FROM medici) = 4, '4 medici';
    ASSERT (SELECT count(*) FROM pacienti) = 10, '10 pacienti (5 din script, 5 din data/pacienti.csv)';
    ASSERT (SELECT count(*) FROM parametri) = 5, '5 parametri (profilul cardiac)';
    ASSERT (SELECT count(*) FROM dispozitive) = 7, '7 dispozitive';
    ASSERT (SELECT count(*) FROM consultatii) = 5, '5 consultatii';

    SELECT count(*) INTO n FROM masuratori;
    ASSERT n > 10000, format('generatorul trebuie sa produca peste 10 000 de masuratori, are %s', n);
    ASSERT (SELECT max(masurat_la) FROM masuratori) > now() - interval '1 hour',
           'masuratorile trebuie sa ajunga pana in momentul crearii bazei';
    ASSERT (SELECT count(*) FROM alarme) > 0, 'alarmele masuratorilor anormale trebuie sa existe';
    ASSERT NOT EXISTS (SELECT 1 FROM masuratori m JOIN parametri p ON p.id = m.parametru_id
                       WHERE m.valoare NOT BETWEEN p.prag_min AND p.prag_max
                         AND NOT EXISTS (SELECT 1 FROM alarme a WHERE a.masuratoare_id = m.id)),
           'fiecare masuratoare anormala are o alarma';
END $$;

DO $$
BEGIN
    ASSERT to_regclass('v_ultima_masurare') IS NOT NULL, 'view-ul v_ultima_masurare';
    ASSERT to_regclass('v_statistici_zilnice') IS NOT NULL, 'view-ul v_statistici_zilnice';
    ASSERT to_regclass('v_alarme_active') IS NOT NULL, 'view-ul v_alarme_active';
    ASSERT to_regclass('v_fisa_pacient') IS NOT NULL, 'view-ul v_fisa_pacient';
    ASSERT to_regclass('mv_statistici_zilnice') IS NOT NULL, 'view-ul materializat mv_statistici_zilnice';
    ASSERT to_regclass('ix_mas_pac_param_timp') IS NOT NULL, 'indexul ix_mas_pac_param_timp';

    ASSERT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'sp_inregistreaza_masurare' AND prokind = 'p'),
           'procedura sp_inregistreaza_masurare';
    ASSERT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'sp_confirma_alarma' AND prokind = 'p'),
           'procedura sp_confirma_alarma';
    ASSERT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'masuratori_alarma'), 'triggerul de alarma';

    ASSERT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hm_app' AND rolcanlogin), 'rolul hm_app';
    ASSERT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hm_raport' AND rolcanlogin), 'rolul hm_raport';
    ASSERT has_table_privilege('hm_app', 'pacienti', 'SELECT'), 'hm_app citeste pacientii';
    ASSERT NOT has_table_privilege('hm_app', 'masuratori', 'DELETE'), 'hm_app NU sterge masuratori';
END $$;

-- procedura de ingestie functioneaza, iar o valoare anormala creeaza o alarma
BEGIN;
CALL sp_inregistreaza_masurare('HM-CARD-0001', 'HR', 150, now());
DO $$
BEGIN
    ASSERT EXISTS (SELECT 1 FROM v_alarme_active WHERE pacient_id = 1 AND cod = 'HR' AND valoare = 150),
           'pulsul 150 trebuie sa genereze o alarma activa';
END $$;
ROLLBACK;
